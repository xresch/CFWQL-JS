/**************************************************************************************************************
 * The command execute: executes one or multiple functions exactly once per query.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { QueryPartFunction } from "../parse/QueryPartFunction.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandExecute extends CFWQueryCommand {


	static NAME = "execute";
	static TAGS = ["coding"];
	static SUMMARY = "Executes one or multiple functions exactly once. This command does not have access to any data of any records. ";
	static SYNTAX = this.NAME+" function(params...) [function(params...) ...]";
	static SYNTAX_DETAILS =
		 "<p><b>function:&nbsp;</b>A function call to be executed.</p>"
		+"<p><b>params:&nbsp;</b>Parameters of the function.</p>"
		+"</p>";

	functions = new ArrayList();
	isExecuted = false;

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
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters

		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartFunction) {
				this.functions.add(currentPart);
			}else {
				parser.failAt(CFWQueryCommandExecute.NAME+": Only functions calls are allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {
		//-------------------------------
		//execute functions only once
		if(this.isExecuted) {
			this.setDoneIfPreviousDone();
			return;
		}

		//-------------------------------
		// Executed Functions
		const tempobject = new EnhancedJsonObject();

		for(const func of this.functions) {
			func.determineValue(tempobject);
		}

		this.functions.clear();
		this.isExecuted = true;

	}
}
