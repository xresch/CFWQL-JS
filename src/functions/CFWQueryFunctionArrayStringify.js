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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { StringBuilder } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionArrayStringify extends CFWQueryFunction {


	static FUNCTION_NAME = "arrayStringify";


	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionArrayStringify.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		tags.add(_CFWQueryCommon.TAG_STRINGS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionArrayStringify.FUNCTION_NAME+"(arrayOrFieldname, separator, quoteCharacter)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Converts an array into a string by joining the string values together with a separator.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The array, value or fieldname that should be concatenated.</li>"
			  +"<li><b>separator:&nbsp;</b>(Optional)The separator, default comma.</li>"
			  +"<li><b>quoteCharacter:&nbsp;</b>(Optional)The character used to quote the string, default double quotes.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionArrayStringify.FUNCTION_NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	supportsAggregation() {
		return false;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {
		// not supported
	}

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
					separator = separatorParam.getAsString();

					//----------------------------
					// Get Quote Character
					if(parameters.size() > 2){
						const quoteParam = parameters.get(2);
						quoteCharacter = quoteParam.getAsString();
					}

				}

				//----------------------------
				// Chunkify
				const array = firstParam.getAsJsonArray();

				for(let i = 0; i < array.size(); i++) {

					// Using this to get string values without the quotes you would get from JsonElement.toString()
					const value = QueryPartValue.newFromJsonElement(array.get(i));
					result
						.append(quoteCharacter)
						.append(value.getAsString())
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
