/**************************************************************************************************************
 * The command resultconcat: combines the results of previous queries into one, and removes the original results.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandMetadata } from "./CFWQueryCommandMetadata.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQueryResultList } from "../core/CFWQueryResultList.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, HashSet, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandResultConcat extends CFWQueryCommand {

	static COMMAND_NAME = "resultconcat";

	parts = null;

	static logger = CFWLog.getLogger(CFWQueryCommandResultConcat.name);

	source = null;
	resultnames = new ArrayList();

	encounters = new HashSet();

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
		return [CFWQueryCommandResultConcat.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Concatenates completed result of previous queries into one. Removes the original results.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandResultConcat.COMMAND_NAME+" <resultname> [, <resultname>, <resultname>...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>resultname:&nbsp;</b>(Optional) Names of the results  to be concatenated. Names are set with metadata command. If none is given, all are merged.</p>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandResultConcat.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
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
		//------------------------------------------
		// Get Fieldnames
		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {
				// unsupported
			}else if(part instanceof QueryPartArray) {
				const array = part;

				for(const element of array.getAsJsonArray(null, true)) {

					if(!element.isJsonNull() && element.isJsonPrimitive()) {
						this.resultnames.add(element.getAsString());
					}
				}
			}else {
				const value = part.determineValue(null);
				if(!value.isNull()) {
					this.resultnames.add(value.getAsString());
				}
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------
		// Read Records of current Query
		while(this.keepPolling()) {
			this.outQueue.add(this.inQueue.poll());

		}

		//------------------------------
		// Read Records of current Query

		if(this.isPreviousDone() && this.inQueue.isEmpty()) {
			let resultsToCopy;

			//------------------------------
			// Get Results To Copy
			if(this.resultnames.isEmpty()) {
				resultsToCopy = this.getQueryContext().getResultList();
			}else {
				resultsToCopy = new CFWQueryResultList();
				for(const name of this.resultnames) {
					resultsToCopy.addResult(
							this.getQueryContext().getResultByName(name)
						);
				}
			}

			//----------------------------
			// Concat Results
			for(let i = 0; i < resultsToCopy.size(); i++) {

				const current = resultsToCopy.get(i);
				if( current.isMetadataValueTrue(CFWQueryCommandMetadata.META_PROPERTY_TEMPLATE) ) {
					continue;
				}

				//----------------------------
				// Handle Detected Fields
				this.fieldnameAddAll(current.getDetectedFields());

				//----------------------------
				// Iterate Results
				current.getRecords().forEach((e) => {
						this.outQueue.add(e);
					});


			}

			//----------------------------
			// Remove Merged Results
			const previousResults = this.getQueryContext().getResultList();

			// use a clone to avoid ConcurrentModificationException
			const clonedList = new ArrayList();
			clonedList.addAll(resultsToCopy.getResultList());

			for(const result of clonedList) {
				 previousResults.removeResult(result);
			}

			this.setDone();
		}

	}

}
