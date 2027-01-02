/**************************************************************************************************************
 * The function arraySplit(): splits an array into multiple smaller ones.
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

export class CFWQueryFunctionArraySplit extends CFWQueryFunction {


	static FUNCTION_NAME = "arraySplit";
	static TAGS = ["arrays"];


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionArraySplit.FUNCTION_NAME+"(arrayOrFieldname, chunkSize)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Splits an array into chunks and returns a new array containing the chunked arrays.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The array, value or fieldname that should be concatenated.</li>"
			  +"<li><b>chunkSize:&nbsp;</b>(Optional)The size of the chunk, default 10.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const result = new JsonArray();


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
				// Get Chunk Size
				let chunkSize = 10;
				if(parameters.size() > 1){
					const chunkParam = parameters.get(1);

					if(chunkParam.isNumberOrNumberString()) {
						chunkSize = chunkParam.getAsInteger();

						// the Java original never finishes with such a size
						if(chunkSize < 1) { chunkSize = 10; }
					}
				}

				//----------------------------
				// Chunkify
				const original = firstParam.getAsJsonArray();

				for(let i = 0; i < original.size(); ) {
					const chunk = new JsonArray();

					const chunkEndIndex = Math.min(original.size(), i + chunkSize);
					let k = i;
					for(; k < chunkEndIndex; k++) {
						chunk.add(original.get(k));
					}
					i = k;

					result.add(chunk);
				}
			}


		}

		//----------------------------------
		// Return result
		return QueryPartValue.newFromJsonElement(result);

	}
}
