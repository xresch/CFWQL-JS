/**************************************************************************************************************
 * The command sort: sorts the records by the specified fields.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandSort extends CFWQueryCommand {

	static COMMAND_NAME = "sort";

	fieldnames = new ArrayList();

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
		return [CFWQueryCommandSort.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Sorts the values based on the specified fields.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandSort.COMMAND_NAME+" <fieldname> [, <fieldname> ...] [reverse=false] [reversenulls=false]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>fieldname:&nbsp;</b> Names of the fields that should be used for sorting.</p>"
		 	  +"<p><b>reverse:&nbsp;</b> Set to true to reverse the sort order.</p>"
			  +"<p><b>reversenulls:&nbsp;</b> Set to true to list null values first.</p>"
			  ;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandSort.COMMAND_NAME+".html");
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
				if(paramName != null) {

					//----------------------------------
					// Parameter Reverse
					if((paramName === "reverse")) {
						const paramValue = parameter.getRightSide().determineValue(null);
						if(paramValue.isBoolOrBoolString()) {
							this.isReverseOrder = paramValue.getAsBoolean();
						}
					}

					//----------------------------------
					// Parameter ReverseNulls
					if((paramName === "reversenulls")) {
						const paramValue = parameter.getRightSide().determineValue(null);
						if(paramValue.isBoolOrBoolString()) {
							this.isReverseNulls = paramValue.getAsBoolean();
						}
					}
				}

			}else if(part instanceof QueryPartArray) {
				const array = part;

				for(const element of array.getAsJsonArray(null, true)) {

					if(!element.isJsonNull() && element.isJsonPrimitive()) {
						this.fieldnames.add(element.getAsString());
					}
				}
			}else {
				const value = part.determineValue(null);
				if(value.isJsonArray()) {
					this.fieldnames.addAll(value.getAsStringArray());
				}else if(!value.isNull()) {
					this.fieldnames.add(value.getAsString());
				}
			}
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
					for(const fieldname of this.fieldnames) {

						compareResult = _CFWQueryCommon.compareByFieldname(o1, o2, fieldname, this.isReverseNulls);

						if(compareResult !== 0) {
							break;
						}
					}
					return compareResult;
				};

			if(this.isReverseOrder) {
				const forward = comparator;
				comparator = (o1, o2) => forward(o2, o1);
			}

			this.objectListToSort.sort(comparator);

			//-------------------------------------
			// Push Sorted List to outQueue
			for(const object of this.objectListToSort) {

				//System.out.println("out: "+object.get(fieldnames.get(0)));
				this.outQueue.add(object);
			}

			this.setDone();
		}

	}

}
