/**************************************************************************************************************
 * The command resultremove: removes the results of previous queries by name.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQueryResultList } from "../core/CFWQueryResultList.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, HashSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandResultRemove extends CFWQueryCommand {

	static COMMAND_NAME = "resultremove";
	static TAGS = ["coding"];

	parts = null;

	static logger = CFWLog.getLogger(CFWQueryCommandResultRemove.name);

	source = null;
	resultnames = new ArrayList();

	encounters = new HashSet();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Removes completed result of previous queries by name. Useful to cleanup empty or temporary results.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandResultRemove.COMMAND_NAME+" <resultname> [, <resultname>, <resultname>...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>resultname:&nbsp;</b>(Optional) Names of the results  to be removed. Names are set with metadata command. If none is given, all are merged.</p>";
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
			let resultsToRemove;

			//------------------------------
			// Get Results To Remove
			if(this.resultnames.isEmpty()) {
				resultsToRemove = this.getQueryContext().getResultList();
			}else {
				resultsToRemove = new CFWQueryResultList();
				for(const name of this.resultnames) {
					resultsToRemove.addResult(
							this.getQueryContext().getResultByName(name)
						);
				}
			}

			//----------------------------
			// Remove Results
			// Without names, the list to remove is the list of previous results itself: iterate over a copy.
			// (The Java original throws a ConcurrentModificationException here if there are multiple results.)
			const previousResults = this.getQueryContext().getResultList();
			for(const result of resultsToRemove.getResultList().toArray()) {
				 previousResults.removeResult(result);
			}

			this.setDone();
		}

	}
}
