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
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, HashSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandResultConcat extends CFWQueryCommand {

	static COMMAND_NAME = "resultconcat";
	static TAGS = ["coding"];

	parts = null;

	static logger = CFWLog.getLogger(CFWQueryCommandResultConcat.name);

	source = null;
	resultnames = new ArrayList();

	encounters = new HashSet();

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
