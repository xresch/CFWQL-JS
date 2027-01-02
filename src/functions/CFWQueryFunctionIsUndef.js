/**************************************************************************************************************
 * The function isundef(): checks if a field is missing in the record.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionIsUndef extends CFWQueryFunction {


	static FUNCTION_NAME = "isundef";
	static TAGS = ["coding"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionIsUndef.FUNCTION_NAME+"(fieldname)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Checks if the field with the given name is undefined for the record.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>fieldname:&nbsp;</b>The value or field that should be checked.</li>"
			  +"</ul>"
			;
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

		//----------------------------------
		// Return same value if not second param
		if(object != null
		&& parameters.size() >= 1) {

			const value = parameters.get(0);
			return QueryPartValue.newBoolean( ! object.has(value.toString()) );
		}

		//----------------------------------
		// Return null as it cannot be evaluated
		return QueryPartValue.newNull();

	}
}
