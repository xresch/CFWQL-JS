/**************************************************************************************************************
 * The function sourcepage(): returns the current page, if the command source reads multiple pages.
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

export class CFWQueryFunctionSourcepage extends CFWQueryFunction {

	static FUNCTION_NAME = "sourcepage";
	static TAGS = ["coding", "general"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionSourcepage.FUNCTION_NAME+"()";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the current page value of the source as a string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p>This function doesn't take any parameters.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(this.parent instanceof CFWQueryCommandSource) {
			const page = (this.parent).getPage();
			return QueryPartValue.newString(page);
		}

		return QueryPartValue.newNull();
	}
}
