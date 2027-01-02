/**************************************************************************************************************
 * The command await: waits until all records have been processed, before the next command gets them.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandAwait extends CFWQueryCommand {


	static COMMAND_NAME = "await";
	static TAGS = ["coding"];
	functions = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Awaits the glorious state of having all the records processed up to this command before giving them to the next command. ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandAwait.COMMAND_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p>This command doesn't have any parameters.</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// ignore all parameters

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		if(this.isPreviousDone()) {
			this.outQueue.addAll(this.inQueue);

			this.setDone();
		}

	}
}
