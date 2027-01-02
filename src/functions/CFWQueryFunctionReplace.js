/**************************************************************************************************************
 * The function replace(): replaces a text with another one, every time it is found.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionReplace extends CFWQueryFunction {


	static FUNCTION_NAME = "replace";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionReplace.FUNCTION_NAME+"(stringOrFieldname, searchString, replacement)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a string with every occurence of the search string replaced with the replacement.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>stringOrFieldname:&nbsp;</b>The input value for the replacement.</p>"
			  +"<p><b>searchString:&nbsp;</b>The string to search for.</p>"
			  +"<p><b>replacement:&nbsp;</b>(Optional)The replacement for the findings.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {


		const paramCount = parameters.size();

		//----------------------------------
		// Return null if no params
		if(paramCount === 0) {
			return QueryPartValue.newNull();
		}

		//----------------------------------
		// Return same if value only
		if(parameters.size() === 1 ) {
			return parameters.get(0);
		}
		//----------------------------------
		// Get String
		if(paramCount > 1) {

			//----------------------------------
			// Get String
			const initialValue = parameters.get(0);
			const initialString = initialValue.getAsString();

			if(Strings.isNullOrEmpty(initialString)) { return initialValue; }

			//----------------------------------
			// Get searchString
			let searchString;

			if(parameters.get(1).isNullOrEmptyString()) {
				 return initialValue;
			}

			searchString = parameters.get(1).getAsString();

			//----------------------------------
			// Get Replacement
			let replacement = "";
			if(paramCount > 2 && !parameters.get(2).isNullOrEmptyString()) {
				replacement = parameters.get(2).getAsString();
			}

			//----------------------------------
			// Do Replacement
			const result = initialString.replaceAll(searchString, () => replacement);
			return QueryPartValue.newString(result);
		}


		// return empty in other cases
		return QueryPartValue.newString("");
	}
}
