/**************************************************************************************************************
 * The command paramdefaults: sets the default values of parameters.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandParamDefaults extends CFWQueryCommand {

	static COMMAND_NAME = "paramdefaults";
	static TAGS = ["coding"];
	static COMMAND_NAME_ALIAS = "defaultparams";

	static logger = CFWLog.getLogger(CFWQueryCommandParamDefaults.name);

	assignmentParts = new ArrayList();


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
		this.isManipulativeCommand(false);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandParamDefaults.COMMAND_NAME, CFWQueryCommandParamDefaults.COMMAND_NAME_ALIAS];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Sets default values for parameters, which are shared globally.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandParamDefaults.COMMAND_NAME+" <name>=<value> [, <name>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>name:&nbsp;</b>The name of the parameter.</p>"
			  +"<p><b>value:&nbsp;</b>The value of the parameter.</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				this.assignmentParts.add(currentPart);

			}else {
				// this is a must for CFWStoredQuery.updateQueryParams()
				parser.throwParseException(CFWQueryCommandParamDefaults.COMMAND_NAME+": Only parameters(name=value) are allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		//--------------------------------------
		// Do this here to make the command removable for command 'mimic'
		const parametersObject = this.getParent().getContext().getParameters();

		for(const assignment of this.assignmentParts) {

			const propertyName = assignment.getLeftSideAsString(null);
			const valuePart = assignment.getRightSide().determineValue(null);
			if(!parametersObject.has(propertyName)) {
				valuePart.addToJsonObject(propertyName, parametersObject);
			}

		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		// Do nothing, inQueue is the same as outQueue
		this.setDoneIfPreviousDone();

	}
}
