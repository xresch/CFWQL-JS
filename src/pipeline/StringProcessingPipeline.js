/**************************************************************************************************************
 * A Pipeline that processes a text line by line, for example to remove blank lines or to trim lines.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { Pipeline } from "./Pipeline.js";
import { PipelineAction } from "./PipelineAction.js";

export class StringProcessingPipeline extends Pipeline {
	/*******************************************************************************
	 * Constructor
	 *******************************************************************************/
	constructor() {
		super();

	}

	/*********************************************************************
	 *
	 * @return
	 *********************************************************************/
	trim() {

		this.add(new (class extends PipelineAction {
			execute(context) {

				while(!this.inQueue.isEmpty()) {
					this.outQueue.add(this.inQueue.poll().trim());
				}
				this.setDoneIfPreviousDone();
			}

		})());
		return this;
	}
}
