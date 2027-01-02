/**************************************************************************************************************
 * The command top: only keeps the first records.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandTop extends CFWQueryCommand {

	static NAME = "top";
	static TAGS = ["filter"];
	static SUMMARY = "Takes the first N records and ignores the rest.";
	static SYNTAX = this.NAME+" [<number>]";
	static SYNTAX_DETAILS = "<p><b>number:&nbsp;</b>The number of records to pass to the next command.(Optional, default is 100) </p>";

	numberOfRecords = 100;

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
					throw new ParseException(CFWQueryCommandTop.NAME+": parameter must be an integer value.", part.position());
				}
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {


		while(this.keepPolling()) {

			this.recordCounter++;

			this.outQueue.add(this.inQueue.poll());

			if(this.recordCounter >= this.numberOfRecords) {
				this.setDone();
				this.interruptAllPrevious();
				break;
			}
		}


		this.setDoneIfPreviousDone();


	}
}
