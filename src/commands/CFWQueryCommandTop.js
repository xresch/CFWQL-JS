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
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandTop extends CFWQueryCommand {

	static COMMAND_NAME = "top";
	static TAGS = ["filter"];

	static logger = CFWLog.getLogger(CFWQueryCommandTop.name);

	numberOfRecords = 100;

	recordCounter = 0;
	parts = null;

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
		return CFWQueryCommandTop.COMMAND_NAME+" [<number>]";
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
					throw new ParseException(CFWQueryCommandTop.COMMAND_NAME+": parameter must be an integer value.", part.position());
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
