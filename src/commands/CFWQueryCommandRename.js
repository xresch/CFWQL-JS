/**************************************************************************************************************
 * The command rename: renames the specified fields.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandRename extends CFWQueryCommand {

	static NAME = "rename";
	static TAGS = ["format"];
	static SUMMARY = "Renames the specified fields.";
	static SYNTAX = this.NAME+" <fieldname>=<newname> [, <fieldname>=<newname> ...]";
	static SYNTAX_DETAILS =
		 "<p><b>fieldname:&nbsp;</b>The current name of the field.</p>"
		+"<p><b>newname:&nbsp;</b>The new name of the field.</p>";

	parts = null;

	isRenamed = false;

	// key:oldname / value: newname
	fieldnameMap = new JsonObject();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		for(const currentPart of this.parts) {

			if(currentPart instanceof QueryPartAssignment) {
				const assignment = currentPart;

				const oldName = assignment.getLeftSideAsString(null);
				const newNamePart = assignment.getRightSide().determineValue(null);
				if(newNamePart.isString()) {
					const newName = newNamePart.asString();

					if(newName == null) {
						throw new ParseException(CFWQueryCommandRename.NAME+": New name cannot be null.", assignment.position());
					}
					if(CFW.Security.containsSequence(newName, "<", ">", "\"", "&")) {
						throw new ParseException(CFWQueryCommandRename.NAME+": New name cannot contain the following characters: < > \" &", assignment.position());
					}
					this.fieldnameMap.addProp(oldName, newName);
				}

			}else {
				throw new ParseException(CFWQueryCommandRename.NAME+": Only key value pairs are allowed.", -1);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-----------------------------
		// Do this here to support if/else commands
		if(!this.inQueue.isEmpty()) {
			if(!this.isRenamed) {
				for(const entry of this.fieldnameMap.entrySet()) {
					this.fieldnameRename(entry.getKey(), entry.getValue().asString());
				}
				this.isRenamed = true;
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
