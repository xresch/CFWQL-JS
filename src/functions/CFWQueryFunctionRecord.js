/**************************************************************************************************************
 * The function record(): returns the current record as an object.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionRecord extends CFWQueryFunction {

	static NAME = "record";
	static TAGS = ["objects"];
	static SUMMARY = "Returns the current record as an object.";
	static SYNTAX = this.NAME+"()";
	static SYNTAX_DETAILS = "&nbsp;";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {


		return QueryPartValue.newJson(object.getWrappedObject().deepCopy());
	}
}
