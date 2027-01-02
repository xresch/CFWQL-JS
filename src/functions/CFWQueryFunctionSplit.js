/**************************************************************************************************************
 * The function split(): splits a text with a regular expression.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonArray } from "../runtime/gson/Gson.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionSplit extends CFWQueryFunction {


	static FUNCTION_NAME = "split";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionSplit.FUNCTION_NAME+"(stringOrFieldname, regex)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Splits the string by a regular expression.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname that should be substringed.</li>"
				  +"<li><b>regex:&nbsp;</b>The delimiting regular expression.</li>"
			  +"</ul>"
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
			return parameters.get(0).convertToArray();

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
			// Get regexString
			let regexString;

			if(parameters.get(1).isNullOrEmptyString()) {
				 return initialValue.convertToArray();
			}

			regexString = parameters.get(1).getAsString();

			//----------------------------------
			// Do The Split
			const splitResult = JavaRegex.split(initialString, regexString);

			const array = new JsonArray();
			for(const part of splitResult) {
				array.add(part);
			}

			return QueryPartValue.newFromJsonElement(array);
		}

		// return empty in other cases
		return QueryPartValue.newFromJsonElement( new JsonArray() );
	}
}
