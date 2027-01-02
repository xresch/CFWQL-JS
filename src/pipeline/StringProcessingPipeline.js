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
import { RemoveCommentsAction } from "./RemoveCommentsAction.js";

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
	removeBlankLines() {

		this.add(new (class extends PipelineAction {
			execute(context) {

				while(!this.inQueue.isEmpty()) {
					const line = this.inQueue.poll();
					if(!(line.trim().length === 0)) {
						this.outQueue.add(line);
					}
				}
				this.setDoneIfPreviousDone();
			}

		})());
		return this;
	}

	/*********************************************************************
	 *
	 * @return
	 *********************************************************************/
	grep(searchTerm, inverse) {

		this.add(new (class extends PipelineAction {
			execute(context) {

				while(!this.inQueue.isEmpty()) {
					const line = this.inQueue.poll();
					if( !inverse) {
						if(line.includes(searchTerm)) {
							this.outQueue.add(line);
						}
					}else {
						if(!line.includes(searchTerm)) {
							this.outQueue.add(line);
						}
					}
				}
				this.setDoneIfPreviousDone();
			}

		})());
		return this;
	}

	/*********************************************************************
	 *
	 * @return
	 *********************************************************************/
	countLines() {

		this.add(new (class extends PipelineAction {
			counter = 0;
			execute(context) {

				while(!this.inQueue.isEmpty()) {
					this.inQueue.poll();
					this.counter++;
				}

				if(this.isPreviousDone()) {
					this.outQueue.add(this.counter+"");
					this.setDone();
				}
			}

		})());
		return this;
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

	removeComments() {
		this.add(new RemoveCommentsAction());
		return this;
	}

}
