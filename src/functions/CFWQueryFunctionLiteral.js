/**************************************************************************************************************
 * The function literal(): returns the name of a field as text, instead of the value of the field.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionLiteral extends CFWQueryFunction {


	static FUNCTION_NAME = "literal";
	static TAGS = ["general"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionLiteral.FUNCTION_NAME+"(fieldname)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the given fieldname as a literal string and prevents conversion into the value of the field.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			"<ul>"
				+"<li><b>fieldname:&nbsp;</b>The name of the field that should be returned as a literal.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	receiveStringParamsLiteral() {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}

		// clone it to make sure nothing breaks
		const toBeLiteral = parameters.get(0).getAsClone();

		toBeLiteral.isLiteral(true);

		return toBeLiteral;

	}
}
