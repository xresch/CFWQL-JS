/**************************************************************************************************************
 * The function value(): returns the value of a field by its name.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionValue extends CFWQueryFunction {


	static FUNCTION_NAME = "value";
	static TAGS = ["general"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionValue.FUNCTION_NAME+"(fieldname)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the value for the specified fieldname. Useful in the rare cases where you cannot use fieldnames.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			"<ul>"
				+"<li><b>fieldname:&nbsp;</b>The name of the field the value should be returned for.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}

		return parameters.get(0);

	}
}
