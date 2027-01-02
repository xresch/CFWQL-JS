/**************************************************************************************************************
 * The command skip: ignores a number of records at the beginning or at the end.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { LinkedBlockingQueue } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandSkip extends CFWQueryCommand {

	static NAME = "skip";
	static TAGS = ["filter"];
	static SUMMARY = "Takes the first N records and ignores the rest.";
	static SYNTAX = this.NAME+" [<recordsToSkip>] [first=<first>]";
	static SYNTAX_DETAILS =
		 "<ul>"
			+"<li><b>recordsToSkip:&nbsp;</b>(Optional) The number of records to skip.(Default: 1) </li>"
			+"<li><b>first:&nbsp;</b>(Optional) Set this to true to skip the first records instead of the last ones.(Default: false) </li>"
		+"<ul>";

	recordsToSkip = 1;
	recordCounter = 1;

	bufferingQueue = new LinkedBlockingQueue();

	isFirst = false;

	parts = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {
		//------------------------------------------
		// Get Fieldnames
		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).asString();

				if((paramName.toLowerCase() === "first")) {
					this.isFirst = parameter.getRightSide().determineValue(null).asBoolean();
				}else {
					throw new ParseException(CFWQueryCommandSkip.NAME+": Unknown parameter '"+paramName+"'.", part.position());
				}

			}else {
				const value = part.determineValue(null);
				if(value.isNumeric()) {
					this.recordsToSkip = value.asInteger();
				}else if(!value.isNull()) {
					throw new ParseException(CFWQueryCommandSkip.NAME+": parameter must be an integer value.", part.position());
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
