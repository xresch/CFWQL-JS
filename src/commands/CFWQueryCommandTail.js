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
import { EvictingQueue } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandTail extends CFWQueryCommand {

	static NAME = "tail";
	static TAGS = ["filter"];
	static SUMMARY = "Takes the last N records and ignores the rest.";
	static SYNTAX = this.NAME+" [<number>]";
	static SYNTAX_DETAILS = "<p><b>number:&nbsp;</b>The number of records to pass to the next command.(Optional, default is 100) </p>";

	numberOfRecords = 100;

	sizedQueue = null;

	recordCounter = 0;
	parts = null;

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
					this.numberOfRecords = parameter.asInteger();

					// ignore the rest
					break;
				}

			}else {
				const value = part.determineValue(null);
				if(value.isNumeric()) {
					this.numberOfRecords = value.asInteger();
				}else if(!value.isNull()) {
					throw new ParseException(CFWQueryCommandTail.NAME+": parameter must be an integer value.", part.position());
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
