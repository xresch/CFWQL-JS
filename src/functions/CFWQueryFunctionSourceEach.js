/**************************************************************************************************************
 * The function sourceEach(): returns the current value of the parameter each of the command source.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandSource } from "../commands/CFWQueryCommandSource.js";
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionSourceEach extends CFWQueryFunction {

	static NAME = "sourceEach";
	static TAGS = ["coding", "general"];
	static SUMMARY = "Returns the current each value of the source.";
	static SYNTAX = this.NAME+"()";
	static SYNTAX_DETAILS = "<p>This function doesn't take any parameters.</p>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(this.parent instanceof CFWQueryCommandSource) {
			return (this.parent).getEachValue();
		}

		return QueryPartValue.newNull();
	}
}
