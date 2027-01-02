/**************************************************************************************************************
 * The command comment: adds a comment to the query, or turns off another command.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";

export class CFWQueryCommandComment extends CFWQueryCommand {

	static COMMAND_NAME = "comment";
	static TAGS = ["general"];

	static logger = CFWLog.getLogger(CFWQueryCommandComment.name);

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
		this.isManipulativeCommand(false);
	}

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandComment.COMMAND_NAME, "off"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Used to add a comment to the script or turn off another command.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandComment.COMMAND_NAME+" <your comment>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>your comment:&nbsp;</b>Whatever you have to say or a command you want to turn off.</p>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		// every part is ignored

	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		// Do nothing, inQueue is the same as outQueue
		this.setDoneIfPreviousDone();

	}
}
