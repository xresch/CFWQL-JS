/**************************************************************************************************************
 * The command end: ends a block that was started with a command like if.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { _CFWQueryCommandFlowControl } from "./_CFWQueryCommandFlowControl.js";

export class CFWQueryCommandEnd extends _CFWQueryCommandFlowControl {

	static NAME = "end";
	static TAGS = ["coding"];
	static SUMMARY = "Ends a flow control section, e.g. for if-statements.";
	static SYNTAX = this.NAME;
	static SYNTAX_DETAILS = "";

	lastRecordReceived = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {
		// ignore all commands
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {
		// none
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	putIntoFlowControlQueue(object) {
		if(object != null) {
			// end command puts all incoming records to the next command
			this.outQueue.put(object);
		}else {
			this.lastRecordReceived = true;
		}
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		while(this.keepPolling()) {
			this.outQueue.add(this.inQueue.poll());
		}

		if(this.inQueue.isEmpty()
		&& this.isPreviousDone()
		&& this.lastRecordReceived) {
			this.setDone();
		}


	}
}
