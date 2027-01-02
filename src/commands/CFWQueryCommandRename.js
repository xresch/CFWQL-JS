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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandRename extends CFWQueryCommand {

	static COMMAND_NAME = "rename";

	static logger = CFWLog.getLogger(CFWQueryCommandRename.name);

	parts = null;

	isRenamed = false;

	// key:oldname / value: newname
	fieldnameMap = new JsonObject();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandRename.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_FORMAT);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Renames the specified fields.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandRename.COMMAND_NAME+" <fieldname>=<newname> [, <fieldname>=<newname> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>fieldname:&nbsp;</b>The current name of the field.</p>"
			  +"<p><b>newname:&nbsp;</b>The new name of the field.</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandRename.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		//------------------------------------------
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

		for(const currentPart of this.parts) {

			if(currentPart instanceof QueryPartAssignment) {
				const assignment = currentPart;

				const oldName = assignment.getLeftSideAsString(null);
				const newNamePart = assignment.getRightSide().determineValue(null);
				if(newNamePart.isString()) {
					const newName = newNamePart.getAsString();

					if(newName == null) {
						throw new ParseException(CFWQueryCommandRename.COMMAND_NAME+": New name cannot be null.", assignment.position());
					}
					if(CFW.Security.containsSequence(newName, "<", ">", "\"", "&")) {
						throw new ParseException(CFWQueryCommandRename.COMMAND_NAME+": New name cannot contain the following characters: < > \" &", assignment.position());
					}
					this.fieldnameMap.addProperty(oldName, newName);
				}

			}else {
				throw new ParseException(CFWQueryCommandRename.COMMAND_NAME+": Only key value pairs are allowed.", -1);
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
					this.fieldnameRename(entry.getKey(), entry.getValue().getAsString());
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
					record.add( this.fieldnameMap.get(oldName).getAsString(), record.remove(oldName) );
				}
			}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}

}
