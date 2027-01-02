/**************************************************************************************************************
 * The command topN: sorts the records by a value, and only keeps the ones at the top.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandTopN extends CFWQueryCommand {

	static COMMAND_NAME = "topN";

	fieldnames = new ArrayList();

	N = 10;
	valueField = null;
	labelField = null;
	others = true;
	isReverseOrder = false;
	isReverseNulls = false;

	objectListToSort = new ArrayList();
	parts = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandTopN.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_AGGREGATION);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Sorts the records by a specified value and only keeps the top N records.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandTopN.COMMAND_NAME+" <fieldname> [, <fieldname> ...] [reverse=true] ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return `<ul>
	<li><b>n:&nbsp;</b> Number of records to keep.</li>
	<li><b>value:&nbsp;</b> Field to sort by.</li>
	<li><b>label:&nbsp;</b> Name of the field that contains the labels.</li>
	<li><b>others:&nbsp;</b> Toggle if all other values should be summarized in new record "Others".</li>
	<li><b>reverse:&nbsp;</b> Set to true to reverse the sort order.</li>
	<li><b>reversenulls:&nbsp;</b> Set to true to list null values first.</li>
</ul>
`
			  ;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandTopN.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {
		this.parts = parts;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// keep default
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).getAsString();
				const paramValue = parameter.getRightSide().determineValue(null);
				if(paramName != null) {
					switch(paramName.trim().toLowerCase()) {
						case "n": 				this.N = paramValue.getAsInteger(); break;
						case "value": 			this.valueField = paramValue.getAsString(); break;
						case "label": 			this.labelField = paramValue.getAsString(); break;
						case "others":	 		this.others = paramValue.getAsBoolean(); break;
						case "reverse": 		this.isReverseOrder = paramValue.getAsBoolean(); break;
						case "reversenulls": 	this.isReverseNulls = paramValue.getAsBoolean(); break;

					}
				}
			}
		}

		//------------------------------
		// Sanitize
		if(	this.N == null
		|| this.N < 1) {
			this.N = 10;
		}

	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-------------------------------------
		// Create Sorted List
		while(this.keepPolling()) {
			this.objectListToSort.add(this.inQueue.poll());
		}

		if(this.isPreviousDone()) {

			//-------------------------------------
			// Sort the List List

			let comparator = (o1, o2) => {

					//ComparisonChain chain = ComparisonChain.start();

					let compareResult = 0;

					compareResult = _CFWQueryCommon.compareByFieldname(o1, o2, this.valueField, this.isReverseNulls);

					return compareResult;
				};

			// not reversed as default is top-down
			if( ! this.isReverseOrder ) {
				const forward = comparator;
				comparator = (o1, o2) => forward(o2, o1);
			}

			this.objectListToSort.sort(comparator);

			//-------------------------------------
			// Push TopN outQueue

			for(let i = 0 ; i < this.N && i < this.objectListToSort.size(); i++) {
				this.outQueue.add(this.objectListToSort.get(i));
			}

			//-------------------------------------
			// Summarize everything else
			if(this.others
			&& this.objectListToSort.size() > this.N) {

				let sum = CFW.Math.ZERO;
				for(let i = this.N; i < this.objectListToSort.size(); i++) {
					const current = this.objectListToSort.get(i);
					const value = QueryPartValue.newFromJsonElement(current.get(this.valueField));

					if(value.isNumberOrNumberString()) {
						sum = sum.add(value.getAsBigDecimal());
					}
				}

				const others = new EnhancedJsonObject();
				others.addProperty(this.valueField, sum);
				others.addProperty(this.labelField, "Others");
				this.outQueue.add(others);
			}
			this.setDone();
		}

	}

}
