/**************************************************************************************************************
 * The command filter: only keeps the records that fulfill a condition.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartGroup } from "../parse/QueryPartGroup.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";

export class CFWQueryCommandFilter extends CFWQueryCommand {

	static COMMAND_NAME = "filter";
	static TAGS = ["filter"];

	static logger = CFWLog.getLogger(CFWQueryCommandFilter.name);

	evaluationGroup = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandFilter.COMMAND_NAME, "grep"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Filters the record based on field values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandFilter.COMMAND_NAME+" <fieldname><operator><value> [<fieldname><operator><value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return _CFWQueryCommon.getFilterOperatorDescipriontHTML();

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		if(this.evaluationGroup == null) {
			this.evaluationGroup = new QueryPartGroup(this.parent.getContext());
		}

		_CFWQueryCommon.createFilterEvaluatiooGroup(parser, parts, CFWQueryCommandFilter.COMMAND_NAME, this.evaluationGroup);;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			if(this.evaluationGroup == null || this.evaluationGroup.size() === 0) {
				this.outQueue.add(record);
			}else {

				const evalResult = this.evaluationGroup.determineValue(record);

//				if(!printed) {
//					System.out.println(CFW.JSON.toJSONPrettyDebugOnly(evaluationGroup.createDebugObject(record)));
//					printed = true;
//				}

				if(evalResult.isBoolOrBoolString()) {
					if(evalResult.getAsBoolean()) {
						this.outQueue.add(record);
					}
				}
			}
		}

		this.setDoneIfPreviousDone();

	}
}
