import { CFWQueryCommand } from "../core/CFWQueryCommand.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2023
 * @license MIT-License
 ************************************************************************************************************/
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
