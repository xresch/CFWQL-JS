/**************************************************************************************************************
 * The function arrayLookup(): finds an object in a list of objects by the value of a field, and returns one of its values.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionArrayLookup extends CFWQueryFunction {


	static NAME = "arrayLookup";
	static TAGS = ["coding", "objects"];
	static SUMMARY = "Returns the value associated with the key, or null if not found.";
	static SYNTAX = this.NAME+"(object, keyFieldname, keyValue, lookupFieldname)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>array:&nbsp;</b>The array of objects to lookup the value in.</li>"
		+"<li><b>keyFieldname:&nbsp;</b>The name of the field which should match the keyValue.</li>"
		+"<li><b>keyValue:&nbsp;</b>The key to lookup.</li>"
		+"<li><b>lookupFieldname:&nbsp;</b>The name of the field whose value should be returned.</li>"
		+"</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(parameters.size() >= 4) {

			const arrayPart = parameters.get(0);
			const keyFieldname = parameters.get(1).asString();
			const keyValue = parameters.get(2).asString();
			const lookupFieldname = parameters.get(3).asString();

			if( ! arrayPart.isJsonArray()) { return QueryPartValue.newNull(); }

			const array = arrayPart.asArray();

			for(const element of array) {

				if( ! element.isJsonObject() ) { continue; }

				const record = element.asObject();

				if(record.has(keyFieldname)) {

					const value = QueryPartValue.ofJson( record.get(keyFieldname) ).asString();

					if( ( keyValue == null && value == null )
					||  ( keyValue != null && (keyValue === value) )
					){
						if(record.has(lookupFieldname)) {
							return QueryPartValue.ofJson( record.get(lookupFieldname) );
						} else {
							return QueryPartValue.newNull();
						}
					}
				}
			}

		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
