/**************************************************************************************************************
 * Base class of the commands that control which commands are executed for a record: if, else and end.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";

export class _CFWQueryCommandFlowControl extends CFWQueryCommand {


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
		// TODO Auto-generated constructor stub
	}

	/***********************************************************************************************
	 * The input channel for other flow control elements, if they have not yet handled the
	 * record given in the parameter.
	 *
	 * @param object to add to the queue, null to signalize that the last record is reached
	 *
	 ***********************************************************************************************/
	putIntoFlowControlQueue(object) { throw new Error("_CFWQueryCommandFlowControl.putIntoFlowControlQueue() has to be implemented."); }

}
