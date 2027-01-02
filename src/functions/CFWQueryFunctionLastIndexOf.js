/**************************************************************************************************************
 * The function lastindexof(): returns the last position of a text inside of another text.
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

export class CFWQueryFunctionLastIndexOf extends CFWQueryFunction {

	static TAGS = ["strings"];
	static SUMMARY = "Returns the index of the last occurence for the searched string.";
	static SYNTAX = "lastindexof(stringOrFieldname, searchString[, beginIndex])";
	static SYNTAX_DETAILS =
		 "<p><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname, the value in which a string should be searched.</p>"
		+"<p><b>searchString:&nbsp;</b>The string to search for.</p>"
		+"<p><b>fromIndex:&nbsp;</b>(Optional)The index to start the search from. Search will be executed backwards starting from this index.</p>";


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "lastindexof";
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
			if(Strings.isNullOrEmpty(initialString)) { return QueryPartValue.newNumber(-1); }

			//----------------------------------
			// Get string to search
			const searchThis = parameters.get(1).asString();

			//----------------------------------
			// Get Begin Index
			let fromIndex = null;
			if(paramCount > 2 && parameters.get(2).isNumeric()) {
				fromIndex = parameters.get(2).asInteger();

				if(fromIndex >= initialString.length) {
					fromIndex = initialString.length;
				}
			}

			//----------------------------------
			// Get Begin Index
			if(fromIndex == null) {
				return QueryPartValue.newNumber(initialString.lastIndexOf(searchThis));
			}else {
				return QueryPartValue.newNumber(initialString.lastIndexOf(searchThis, fromIndex));
			}
		}

		//----------------------------------
		// Return -1 in other cases
		return QueryPartValue.newNumber(-1);
	}
}
