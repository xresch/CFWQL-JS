/**************************************************************************************************************
 * Used to listen and act on certain states a Pipeline action reaches.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
export class PipelineActionListener {

	/*****************************************************
	 * Will be called when the Pipeline action sets its
	 * status to done.
	 *****************************************************/
	onDone() { throw new Error("PipelineActionListener.onDone() has to be implemented."); }

}
