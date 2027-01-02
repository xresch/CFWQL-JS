/**************************************************************************************************************
 * The command renameUseFirst: renames all fields, and uses the values of the first record as names.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { HashMap } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandRenameUseFirst extends CFWQueryCommand {

	static NAME = "renameUseFirst";
	static TAGS = ["format"];
	static SUMMARY = "Renames all the fields by using the first row's values as the names.";
	static SYNTAX = this.NAME+"";
	static SYNTAX_DETAILS = "<p>This command does not take any parameters.</p>";

	parts = null;

	isFirstLineRead = false;

	// key:oldname / value: newname
	fieldnameMap = new JsonObject();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		// nothing todo

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-----------------------------
		// Get Old and New Names
		// Also do this here to support if/else commands
		const occurrenceCounter = new HashMap();

		if(!this.isFirstLineRead && ! this.inQueue.isEmpty() ) {

			this.isFirstLineRead = true;

			const record = this.inQueue.poll();
			for(const entry of record.getWrappedObject().entrySet()) {
				const oldName = entry.getKey();
				const newName = QueryPartValue.ofJson(entry.getValue()).asString();

				if( ! occurrenceCounter.containsKey(newName) ) {
					this.fieldnameMap.addProp(oldName, newName);
					occurrenceCounter.put(newName, 1);
				}else {

					let occurrence = occurrenceCounter.get(newName);

					occurrence++;

					this.fieldnameMap.addProp(oldName, newName+"("+occurrence+")" );
					occurrenceCounter.put(newName, occurrence);
				}
			}

			//------------------------
			// Set New Names
			for(const entry of this.fieldnameMap.entrySet()) {
				this.fieldnameRename(entry.getKey(), entry.getValue().asString());
			}

		}

		//-----------------------------
		// Do renaming
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			for(const oldName of this.fieldnameMap.keySet()) {
				if( record.has(oldName) ) {
					record.add( this.fieldnameMap.get(oldName).asString(), record.remove(oldName) );
				}
			}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
