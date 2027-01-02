/**************************************************************************************************************
 * The command tail: only keeps the last records.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { EvictingQueue } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandTail extends CFWQueryCommand {

	static COMMAND_NAME = "tail";
	static TAGS = ["filter"];

	static logger = CFWLog.getLogger(CFWQueryCommandTail.name);

	numberOfRecords = 100;

	sizedQueue = null;

	recordCounter = 0;
	parts = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Takes the last N records and ignores the rest.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandTail.COMMAND_NAME+" [<number>]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>number:&nbsp;</b>The number of records to pass to the next command.(Optional, default is 100) </p>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {
		//------------------------------------------
		// Get Fieldnames
		for(const part of this.parts) {

			if(part instanceof QueryPartValue) {

				const parameter = part;

				if(parameter.isInteger()) {
					this.numberOfRecords = parameter.getAsInteger();

					// ignore the rest
					break;
				}

			}else {
				const value = part.determineValue(null);
				if(value.isNumberOrNumberString()) {
					this.numberOfRecords = value.getAsInteger();
				}else if(!value.isNull()) {
					throw new ParseException(CFWQueryCommandTail.COMMAND_NAME+": parameter must be an integer value.", part.position());
				}
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		if(this.sizedQueue == null) {
			this.sizedQueue = EvictingQueue.create(this.numberOfRecords);
		}

		while(this.keepPolling()) {
			this.recordCounter++;
			this.sizedQueue.add(this.inQueue.poll());
		}

		if(this.isPreviousDone() && this.inQueue.isEmpty()) {

			while(!this.sizedQueue.isEmpty()) {
				this.outQueue.add(this.sizedQueue.poll());
			}

			this.setDone();
		}

	}
}
