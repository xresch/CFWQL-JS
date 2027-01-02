/**************************************************************************************************************
 * Action of a Pipeline that removes the lines with comments from a text.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { PipelineAction } from "./PipelineAction.js";

export class RemoveCommentsAction extends PipelineAction {

	isBlockCommentOpen = false;

	execute(context) {
		const isBlockComment = false;
		while(!this.inQueue.isEmpty()) {
			let line = this.getInQueue().poll();

			//=================================================
			// Handle Single Line Comments
			//=================================================
			if(line.trim().startsWith("//")) {
				continue;
			}

			//=================================================
			// Handle Open Block comments
			//=================================================
			if(this.isBlockCommentOpen) {

				while(!this.inQueue.isEmpty() && !line.includes("*/")) {
					line = this.getInQueue().poll();
				}

				if(line.includes("*/")) {
					this.isBlockCommentOpen = false;
					line = line.substring(line.indexOf("*/")+2);
					if((line.trim().length === 0)) {
						continue;
					}
				}
			}

			//=================================================
			// Handle Block comments
			//=================================================
			if(line.includes("/*")) {

				//----------------------------
				//remove all inline block comments
				while(line.includes("*/")) {
					line = line.substring(0, line.indexOf("/*")) + " " + line.substring(line.indexOf("*/")+2);
				}

				if((line.trim().length === 0)) {
					continue;
				}

				//----------------------------
				//remove starting inline block comments
				if(line.includes("/*")) {

					//------------------------
					// Check is in Quotes

					line = line.substring(0, line.indexOf("/*"));
					if(!(line.trim().length === 0)) {
						this.outQueue.add(line);
					}
					this.isBlockCommentOpen = true;
					continue;
				}

			}
			//=================================================
			// Handle lines without comments
			//=================================================
			this.outQueue.add(line);
		}
		this.setDoneIfPreviousDone();

	}

}
