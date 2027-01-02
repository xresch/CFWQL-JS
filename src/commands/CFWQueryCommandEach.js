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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartFunction } from "../parse/QueryPartFunction.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandEach extends CFWQueryCommand {


	static COMMAND_NAME = "each";
	functions = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandEach.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Executes one or multiple functions for every record. ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandEach.COMMAND_NAME+" function(params...) [function(params...) ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>function:&nbsp;</b>A function call to be executed.</p>"
			  +"<p><b>params:&nbsp;</b>Parameters of the function.</p>"
			  +"</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandEach.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandEach.COMMAND_NAME+": Only functions calls are allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// keep default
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
