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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { HashMap, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandRenameUseFirst extends CFWQueryCommand {

	static COMMAND_NAME = "renameUseFirst";

	static logger = CFWLog.getLogger(CFWQueryCommandRenameUseFirst.name);

	parts = null;

	isFirstLineRead = false;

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
		return [CFWQueryCommandRenameUseFirst.COMMAND_NAME];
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
		return "Renames all the fields by using the first row's values as the names.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandRenameUseFirst.COMMAND_NAME+"";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p>This command does not take any parameters.</p>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandRenameUseFirst.COMMAND_NAME+".html");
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
				const newName = QueryPartValue.newFromJsonElement(entry.getValue()).getAsString();

				if( ! occurrenceCounter.containsKey(newName) ) {
					this.fieldnameMap.addProperty(oldName, newName);
					occurrenceCounter.put(newName, 1);
				}else {

					let occurrence = occurrenceCounter.get(newName);

					occurrence++;

					this.fieldnameMap.addProperty(oldName, newName+"("+occurrence+")" );
					occurrenceCounter.put(newName, occurrence);
				}
			}

			//------------------------
			// Set New Names
			for(const entry of this.fieldnameMap.entrySet()) {
				this.fieldnameRename(entry.getKey(), entry.getValue().getAsString());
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
