/**************************************************************************************************************
 * The function substring(): returns a part of a text.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JavaString, Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionSubstring extends CFWQueryFunction {

	static TAGS = ["strings"];
	static SUMMARY = "Returns a substring for the given string.";
	static SYNTAX = "substring(stringOrFieldname, beingIndex, endIndex)";
	static SYNTAX_DETAILS =
		 "<p><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname that should be substringed.</p>"
		+"<p><b>beginIndex:&nbsp;</b>The begin index.</p>"
		+"<p><b>endIndex:&nbsp;</b>(Optional)The end index.</p>";


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "substring";
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const initialValue = parameters.get(0);
		const paramCount = parameters.size();

		//----------------------------------
		// Get String
		if(paramCount > 1) {

			//----------------------------------
			// Get String
			const initialString = initialValue.asString();
			if(Strings.isNullOrEmpty(initialString)) { return initialValue; }

			//----------------------------------
			// Get Begin Index
			let beginIndex;
			if(parameters.get(1).isNumeric()) {
				beginIndex = parameters.get(1).asInteger();

				if(beginIndex < 0) {
					beginIndex = 0;
				}else if(beginIndex >= initialString.length) {
					beginIndex = initialString.length;
				}
			}else {
				return initialValue;
			}

			//----------------------------------
			// Get End Index
			let endIndex = null;
			if(paramCount > 2 && parameters.get(2).isNumeric()) {
				endIndex = parameters.get(2).asInteger();

				if(endIndex >= initialString.length) {
					endIndex = initialString.length;
				}else if(endIndex < beginIndex) {
					endIndex = beginIndex;
				}

			}

			//----------------------------------
			// Get Begin Index
			if(endIndex == null) {
				return QueryPartValue.newString(initialString.substring(beginIndex));
			}else {
				return QueryPartValue.newString(JavaString.substring(initialString, beginIndex, endIndex));
			}
		}

		//----------------------------------
		// Return same if no params
		if(parameters.size() === 1) {
			return parameters.get(0);
		}

		// return empty in other cases
		return QueryPartValue.newString("");
	}
}
