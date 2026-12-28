/**************************************************************************************************************
 * Used to listen and act on certain states a Pipeline action reaches.
 *
 * @author Reto Scheiwiller, (c) Copyright 2022
 * @license MIT-License
 *
 **************************************************************************************************************/
export class PipelineActionListener {

	/*****************************************************
	 * Will be called when the Pipeline action sets its
	 * status to done.
	 *****************************************************/
	onDone() { throw new Error("PipelineActionListener.onDone() has to be implemented."); }

}
