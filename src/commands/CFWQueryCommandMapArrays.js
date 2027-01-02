/**************************************************************************************************************
 * The command maparrays: combines the values of multiple arrays by their index, into an array of objects.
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
import { JsonArray, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandMapArrays extends CFWQueryCommand {

	static COMMAND_NAME = "maparrays";

	fieldnames = new ArrayList();

	newName = null;
	doReplace = false;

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
		return [CFWQueryCommandMapArrays.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Maps the values of multiple arrays by index into a new array of objects.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandMapArrays.COMMAND_NAME+" <fieldname> [, <fieldname> ...] [name=<name>] [replace=<replace>]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "</ul>"
				  +"<li><b>fieldname:&nbsp;</b> Names of the fields containing the arrays that should be mapped by index.</li>"
			 	  +"<li><b>name:&nbsp;</b> (Optional) Name of the target field. (Default: 'maparrays')</li>"
			 	  +"<li><b>replace:&nbsp;</b> (Optional) Toogle if the original fields should be replaced.(Default: false)</li>"
		 	  +"</ul>"
			  ;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandMapArrays.COMMAND_NAME+".html");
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
					// Parameter name
					if((paramName === "name")) {
						const paramValue = parameter.getRightSide().determineValue(null);
						if(paramValue.isString()) {
							this.newName = paramValue.getAsString();
						}
					}
					//----------------------------------
					// Parameter replace
					else if((paramName === "replace")) {
						const paramValue = parameter.getRightSide().determineValue(null);
						if(paramValue.isBoolOrBoolString()) {
							this.doReplace = paramValue.getAsBoolean();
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

		//----------------------------------
		// Sanitize
		if(this.newName == null) {
			this.newName = "maparrays";
		}

		this.fieldnameAdd(this.newName);

	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-------------------------------------
		// Create Sorted List
		while(this.keepPolling()) {
			const record = this.inQueue.poll();
			const newObjectArray = new JsonArray();
			//----------------------------
			// Iterate Fieldnames
			for(const fieldname of this.fieldnames) {
				const potentialArray = record.get(fieldname);
				if(potentialArray != null
				&& record.get(fieldname).isJsonArray()) {
					//----------------------------
					// Iterate Array
					const currentArray = potentialArray.getAsJsonArray();
					for(let k = 0; k < currentArray.size(); k++ ) {
						//----------------------------
						// Get Object at current index
						// or create new one
						let targetObject;
						if(k < newObjectArray.size()) {
							targetObject = newObjectArray.get(k).getAsJsonObject();
						}else {
							targetObject = new JsonObject();
							newObjectArray.add(targetObject);
						}

						targetObject.add(fieldname, currentArray.get(k));
					}
				}

				//----------------------------
				// Replace
				if(this.doReplace) {
					record.remove(fieldname);
					this.fieldnameRemove(fieldname);
				}

			}

			//----------------------------
			// Add Result
			record.add(this.newName, newObjectArray);
			this.outQueue.add(record);

		}

		//-------------------------------------
		// Done
		this.setDoneIfPreviousDone();


	}

}
