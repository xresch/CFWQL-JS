/**************************************************************************************************************
 * The function arrayStringify(): joins the values of an array to a text, with a separator.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { StringBuilder } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionArrayStringify extends CFWQueryFunction {


	static NAME = "arrayStringify";
	static TAGS = ["arrays", "strings"];
	static SUMMARY = "Converts an array into a string by joining the string values together with a separator.";
	static SYNTAX = this.NAME+"(arrayOrFieldname, separator, quoteCharacter)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>valueOrFieldname:&nbsp;</b>The array, value or fieldname that should be concatenated.</li>"
		+"<li><b>separator:&nbsp;</b>(Optional)The separator, default comma.</li>"
		+"<li><b>quoteCharacter:&nbsp;</b>(Optional)The character used to quote the string, default double quotes.</li>"
		+"</ul>";


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const result = new StringBuilder();

		let separator = ",";
		let quoteCharacter = "\"";

		//----------------------------------
		// Concat Arrays
		if(parameters.size() > 0) {

			//----------------------------
			// Get First Param
			const firstParam = parameters.get(0);

			if( ! firstParam.isJsonArray()) {
				return firstParam;
			} else {

				//----------------------------
				// Get Separator
				if(parameters.size() > 1){
					const separatorParam = parameters.get(1);
					separator = separatorParam.asString();

					//----------------------------
					// Get Quote Character
					if(parameters.size() > 2){
						const quoteParam = parameters.get(2);
						quoteCharacter = quoteParam.asString();
					}

				}

				//----------------------------
				// Chunkify
				const array = firstParam.asArray();

				for(let i = 0; i < array.size(); i++) {

					// Using this to get string values without the quotes you would get from JsonElement.toString()
					const value = QueryPartValue.ofJson(array.get(i));
					result
						.append(quoteCharacter)
						.append(value.asString())
						.append(quoteCharacter)
						.append(separator)
						;
				}

				// remove last comma
				result.deleteCharAt(result.length()-1);
			}


		}

		//----------------------------------
		// Return result
		return QueryPartValue.newString(result.toString());

	}
}
