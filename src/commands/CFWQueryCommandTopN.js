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
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandTopN extends CFWQueryCommand {

	static NAME = "topN";
	static TAGS = ["aggregation"];
	static SUMMARY = "Sorts the records by a specified value and only keeps the top N records.";
	static SYNTAX = this.NAME+" <fieldname> [, <fieldname> ...] [reverse=true] ";
	static SYNTAX_DETAILS =
		`<ul>
	<li><b>n:&nbsp;</b> Number of records to keep.</li>
	<li><b>value:&nbsp;</b> Field to sort by.</li>
	<li><b>label:&nbsp;</b> Name of the field that contains the labels.</li>
	<li><b>others:&nbsp;</b> Toggle if all other values should be summarized in new record "Others".</li>
	<li><b>reverse:&nbsp;</b> Set to true to reverse the sort order.</li>
	<li><b>reversenulls:&nbsp;</b> Set to true to list null values first.</li>
</ul>
`;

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
	initializeAction() {

		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).asString();
				const paramValue = parameter.getRightSide().determineValue(null);
				if(paramName != null) {
					switch(paramName.trim().toLowerCase()) {
						case "n": 				this.N = paramValue.asInteger(); break;
						case "value": 			this.valueField = paramValue.asString(); break;
						case "label": 			this.labelField = paramValue.asString(); break;
						case "others":	 		this.others = paramValue.asBoolean(); break;
						case "reverse": 		this.isReverseOrder = paramValue.asBoolean(); break;
						case "reversenulls": 	this.isReverseNulls = paramValue.asBoolean(); break;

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
					const value = QueryPartValue.ofJson(current.get(this.valueField));

					if(value.isNumeric()) {
						sum = sum.add(value.asDecimal());
					}
				}

				const others = new EnhancedJsonObject();
				others.addProp(this.valueField, sum);
				others.addProp(this.labelField, "Others");
				this.outQueue.add(others);
			}
			this.setDone();
		}

	}
}
