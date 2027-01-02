/**************************************************************************************************************
 * The command each: executes one or multiple functions for every record.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartFunction } from "../parse/QueryPartFunction.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandEach extends CFWQueryCommand {


	static NAME = "each";
	static TAGS = ["coding"];
	static SUMMARY = "Executes one or multiple functions for every record. ";
	static SYNTAX = this.NAME+" function(params...) [function(params...) ...]";
	static SYNTAX_DETAILS =
		 "<p><b>function:&nbsp;</b>A function call to be executed.</p>"
		+"<p><b>params:&nbsp;</b>Parameters of the function.</p>"
		+"</p>";

	functions = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters

		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartFunction) {
				this.functions.add(currentPart);
			}else {
				parser.failAt(CFWQueryCommandEach.NAME+": Only functions calls are allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		while(this.keepPolling()) {
			//-------------------------------
			// Executed Functions
			const current = this.inQueue.poll();

			for(const func of this.functions) {
				func.determineValue(current);
			}

			this.outQueue.add(current);
		}

		this.setDoneIfPreviousDone();

	}
}
