/**************************************************************************************************************
 * The command move: moves fields before or after another field.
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
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, LinkedBlockingQueue, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandMove extends CFWQueryCommand {

	static COMMAND_NAME = "move";

	static logger = CFWLog.getLogger(CFWQueryCommandMove.name);

	parts = null;

	fieldsToMove = new ArrayList();
	beforeField = null;
	afterField = null;

	queuingQueue = new LinkedBlockingQueue();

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
		return [CFWQueryCommandMove.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_FORMAT);
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Moves the specified fields before or after a defined field.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandMove.COMMAND_NAME+" before=<before> after=<after> <fieldname> [, <fieldname>, <fieldname>...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				+"<li><b>before:&nbsp;</b>The name of the field where the other fields should be placed before.</li>"
				+"<li><b>after:&nbsp;</b>The name of the field where the other fields should be placed after.</li>"
				+"<li><b>fieldname:&nbsp;</b> Names of the fields that should be moved.</li>"
				+"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandMove.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Fieldnames
		if(parts.size() === 0) {
			throw new ParseException(CFWQueryCommandMove.COMMAND_NAME+": please specify at least one fieldname.", -1);
		}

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

		//--------------------------------------
		// Iterate Parts
		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {
				const assignment = part;
				let assignmentName = assignment.getLeftSideAsString(null);
				const assignmentValue = assignment.determineValue(null);

				if(assignmentName != null) {
					assignmentName = assignmentName.trim().toLowerCase();

					switch(assignmentName) {

						case "before": this.beforeField = assignmentValue.getAsString();  break;
						case "after":  this.afterField = assignmentValue.getAsString();  break;

						default: throw new ParseException(CFWQueryCommandMove.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
					}

				}
			}else if(part instanceof QueryPartArray) {
				const array = part;
				for(const element of array.getAsJsonArray(null, true)) {

					if(!element.isJsonNull() && element.isJsonPrimitive()) {
						this.fieldsToMove.add(element.getAsString());
					}
				}
			}else {
				const value = part.determineValue(null);
				if(value.isJsonArray()) {
					this.fieldsToMove.addAll(value.getAsStringArray());
				}else if(!value.isNull()) {
					this.fieldsToMove.add(value.getAsString());
				}
			}
		}

		//--------------------------------------
		// Sanitize

		// ignore after if both are specificed
		if(this.beforeField != null && this.afterField != null) {
			this.afterField = null;
		}

		// remove before after from fields to move
		this.fieldsToMove.remove(this.beforeField);
		this.fieldsToMove.remove(this.afterField);


	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-----------------------------------
		// Read all the records an store them
		// temporarily, making sure all
		// fieldnames have been populated
		while(this.keepPolling()) {
			this.queuingQueue.add(this.inQueue.poll());
		}

		//-----------------------------------
		// After All Previous Done
		if(this.isPreviousDone()) {

			//--------------------------------
			// Move Fields
			if( !this.fieldsToMove.isEmpty()) {
				const fieldnames = this.fieldnameGetAll();
				fieldnames.removeAll(this.fieldsToMove);
				if(this.afterField != null && fieldnames.contains(this.afterField)) {

					this.fieldnameClearAll();

					for(const current of fieldnames) {
						if(!(current === this.afterField)) {
							this.fieldnameAdd(current);
						}else {
							this.fieldnameAdd(this.afterField);
							this.fieldnameAddAll(this.fieldsToMove);
						}
					}

				}else if(this.beforeField != null && fieldnames.contains(this.beforeField)) {

					this.fieldnameClearAll();
					for(const current of fieldnames) {
						if( !(current === this.beforeField) ) {
							this.fieldnameAdd(current);
						}else {
							this.fieldnameAddAll(this.fieldsToMove);
							this.fieldnameAdd(this.beforeField);
						}
					}

				}
			}

			//--------------------------------
			// Send Records to out Queue
			this.outQueue.addAll(this.queuingQueue);

			this.setDone();

		}
	}

}
