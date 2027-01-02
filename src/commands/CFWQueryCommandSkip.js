/**************************************************************************************************************
 * The command skip: ignores a number of records at the beginning or at the end.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandTop } from "./CFWQueryCommandTop.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { LinkedBlockingQueue, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandSkip extends CFWQueryCommand {

	static COMMAND_NAME = "skip";

	static logger = CFWLog.getLogger(CFWQueryCommandTop.name);

	recordsToSkip = 1;
	recordCounter = 1;

	bufferingQueue = new LinkedBlockingQueue();

	isFirst = false;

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
		return [CFWQueryCommandSkip.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_FILTER);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Takes the first N records and ignores the rest.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandSkip.COMMAND_NAME+" [<recordsToSkip>] [first=<first>]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
				"<ul>"
					+"<li><b>recordsToSkip:&nbsp;</b>(Optional) The number of records to skip.(Default: 1) </li>"
					+"<li><b>first:&nbsp;</b>(Optional) Set this to true to skip the first records instead of the last ones.(Default: false) </li>"
				+"<ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandSkip.COMMAND_NAME+".html");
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
		//------------------------------------------
		// Get Fieldnames
		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).getAsString();

				if((paramName.toLowerCase() === "first")) {
					this.isFirst = parameter.getRightSide().determineValue(null).getAsBoolean();
				}else {
					throw new ParseException(CFWQueryCommandSkip.COMMAND_NAME+": Unknown parameter '"+paramName+"'.", part.position());
				}

			}else {
				const value = part.determineValue(null);
				if(value.isNumberOrNumberString()) {
					this.recordsToSkip = value.getAsInteger();
				}else if(!value.isNull()) {
					throw new ParseException(CFWQueryCommandSkip.COMMAND_NAME+": parameter must be an integer value.", part.position());
				}
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//---------------------------------
		// Do the Thing
		if( ! this.isFirst ) {
			while(this.keepPolling()) {
				//-------------------------------
				// Skip the Last N records
				this.bufferingQueue.add(this.inQueue.poll());
				if(this.recordsToSkip < this.bufferingQueue.size()) {
					this.outQueue.add(this.bufferingQueue.poll());
				}
			}
		}else {
			while(this.keepPolling()) {
				//-------------------------------
				// Skip the First N records

				const current = this.inQueue.poll();
				if(this.recordsToSkip < this.recordCounter ) {
					this.outQueue.add(current);
				}
				this.recordCounter++;
			}
		}

		//---------------------------------
		// Set Done
		if(this.isPreviousDone() && this.inQueue.isEmpty()) {
			this.setDone();
		}

	}

}
