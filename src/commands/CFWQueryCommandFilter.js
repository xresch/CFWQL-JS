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

export class CFWQueryCommandFilter extends CFWQueryCommand {

	static NAME = "filter";
	static TAGS = ["filter"];
	static SUMMARY = "Filters the record based on field values.";
	static SYNTAX = this.NAME+" <fieldname><operator><value> [<fieldname><operator><value> ...]";

	evaluationGroup = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandFilter.NAME, "grep"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	syntaxDetails() {
		return _CFWQueryCommon.getFilterOperatorDescipriontHTML();

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		if(this.evaluationGroup == null) {
			this.evaluationGroup = new QueryPartGroup(this.parent.getContext());
		}

		_CFWQueryCommon.createFilterEvaluatiooGroup(parser, parts, CFWQueryCommandFilter.NAME, this.evaluationGroup);;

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

				if(evalResult.isBoolLike()) {
					if(evalResult.asBoolean()) {
						this.outQueue.add(record);
					}
				}
			}
		}

		this.setDoneIfPreviousDone();

	}
}
