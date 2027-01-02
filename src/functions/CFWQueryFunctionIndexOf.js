/**************************************************************************************************************
 * The function indexof(): returns the first position of a value in a text or array.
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
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionIndexOf extends CFWQueryFunction {


	static FUNCTION_NAME = "indexof";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionIndexOf.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_STRINGS);
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionIndexOf.FUNCTION_NAME+"(stringOrFieldname, searchString[, beginIndex])";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the index of the first occurence for for the searched string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname, the value in which a value should be searched.</p>"
			  +"<p><b>searchString:&nbsp;</b>The string to search for.</p>"
			  +"<p><b>beginIndex:&nbsp;</b>(Optional)The index to start the search from. This parameter is ignored if the first parameter value is an array or object.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionIndexOf.FUNCTION_NAME+".html");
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

		const valuetoSearchIn = parameters.get(0);
		const paramCount = parameters.size();

		//----------------------------------
		// Check Param Count
		if(paramCount > 1) {
			//----------------------------------
			// Get value to search
			const searchThisValue = parameters.get(1);

			//===========================================
			// Handle Array
			//===========================================
			if(valuetoSearchIn.isJsonArray()) {
				const arraytoSearchIn = valuetoSearchIn.getAsJsonArray();
				return this.findIndexOfArrayItem(searchThisValue, arraytoSearchIn);
			}

			//===========================================
			// Handle Object
			//===========================================
			if(valuetoSearchIn.isJsonObject()) {
				const objectToSearchIn = valuetoSearchIn.getAsJsonObject();
				return this.findMembernameOfObjectValue(searchThisValue, objectToSearchIn);
			}

			//===========================================
			// Handle everything else as String
			//===========================================
			//----------------------------------
			// Get String
			const initialString = valuetoSearchIn.getAsString();
			if(Strings.isNullOrEmpty(initialString)) { return QueryPartValue.newNumber(-1); }

			//----------------------------------
			// Get Begin Index
			let beginIndex = null;
			if(paramCount > 2 && parameters.get(2).isNumberOrNumberString()) {
				beginIndex = parameters.get(2).getAsInteger();

				if(beginIndex >= initialString.length) {
					beginIndex = initialString.length;
				}
			}

			//----------------------------------
			// Get IndexOf
			let searchString = searchThisValue.getAsString();
			if (searchString == null) { searchString = "null"; };

			if(beginIndex == null) {
				return QueryPartValue.newNumber(initialString.indexOf(searchString));
			}else {
				return QueryPartValue.newNumber(initialString.indexOf(searchString, beginIndex));
			}
		}

		//----------------------------------
		// Return -1 in other cases
		return QueryPartValue.newNumber(-1);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	findIndexOfArrayItem(searchValue, array) {

		// Implemented this way to make it more performant
		// multiple for loops in if statements instead of one for loop with multiple if statements

		//--------------------------
		// Search Strings
		if(searchValue.isString()) {
			const searchString = searchValue.getAsString();
			let i = 0;
			for( ; i < array.size(); i++  ) {
				const e = array.get(i);
				if(e.isJsonPrimitive()) {
					const primitive = e.getAsJsonPrimitive();

					if(primitive.isString()
					&& (searchString === primitive.getAsString())) {
						return QueryPartValue.newNumber(i);
					}
				}else if( e.isJsonObject() || e.isJsonArray() ) {
					// compare array and objets as strings
					if( (searchString === e.toString()) ) {
						return QueryPartValue.newNumber(i);
					}
				}
			}

			return QueryPartValue.newNumber(-1);
		}

		//--------------------------
		// Search number
		if(searchValue.isNumber()) {
			const searchNumber = searchValue.getAsBigDecimal();
			let i = 0;
			for( ; i < array.size(); i++  ) {
				const e = array.get(i);
				if(e.isJsonPrimitive()) {
					const primitive = e.getAsJsonPrimitive();

					if(primitive.isNumber()
					&& searchNumber.compareTo(primitive.getAsBigDecimal()) === 0) {
						return QueryPartValue.newNumber(i);
					}
				}
			}
			return QueryPartValue.newNumber(-1);
		}

		//--------------------------
		// Search Boolean
		if(searchValue.isBoolean()) {
			const searchBoolean = searchValue.getAsBoolean();
			let i = 0;
			for( ; i < array.size(); i++  ) {
				const e = array.get(i);
				if(e.isJsonPrimitive()) {
					const primitive = e.getAsJsonPrimitive();

					if(primitive.isBoolean()
					&& searchBoolean === primitive.getAsBoolean()) {
						return QueryPartValue.newNumber(i);
					}
				}
			}
			return QueryPartValue.newNumber(-1);
		}

		//--------------------------
		// Search Null
		if(searchValue.isNull()) {
			let i = 0;
			for( ; i < array.size(); i++  ) {
				const e = array.get(i);
				if(e.isJsonNull()) {
					return QueryPartValue.newNumber(i);
				}
			}
			return QueryPartValue.newNumber(-1);
		}

		//--------------------------
		// Search Json
		if(searchValue.isJson()) {

			//--------------------------
			// Search Object
			if(searchValue.isJsonObject()) {
				const object = searchValue.getAsJsonObject();
				const searchString = object.toString();
				let i = 0;
				for( ; i < array.size(); i++  ) {
					const e = array.get(i);
					if(e.isJsonObject()) {
						const currentString = e.toString();

						if( (searchString === currentString) ) {
							return QueryPartValue.newNumber(i);
						}
					}else if(e.isJsonPrimitive() && e.getAsJsonPrimitive().isString()) {
						// value in array might be a string representation of an object
						if( (searchString === e.getAsString()) ) {
							return QueryPartValue.newNumber(i);
						}
					}
				}

				return QueryPartValue.newNumber(-1);
			}

			//--------------------------
			// Search Array
			if(searchValue.isJsonArray()) {
				const arrayToSearch = searchValue.getAsJsonArray();
				const searchString = arrayToSearch.toString();
				let i = 0;
				for( ; i < array.size(); i++  ) {
					const e = array.get(i);
					if(e.isJsonArray()) {
						const currentString = e.toString();

						if( (searchString === currentString) ) {
							return QueryPartValue.newNumber(i);
						}
					}else if(e.isJsonPrimitive() && e.getAsJsonPrimitive().isString()) {
						// value in array might be a string representation of an array
						if( (searchString === e.getAsString()) ) {
							return QueryPartValue.newNumber(i);
						}
					}
				}

				return QueryPartValue.newNumber(-1);
			}
		}

		//--------------------------
		// not found
		return QueryPartValue.newNumber(-1);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	findMembernameOfObjectValue(searchValue, object) {

		// Implemented this way to make it more performant
		// multiple for loops in if statements instead of one for loop with multiple if statements
		const entrySet = object.entrySet();

		//--------------------------
		// Search Strings
		if(searchValue.isString()) {
			const searchString = searchValue.getAsString();

			for(const entry of entrySet) {
				const e = entry.getValue();
				if(e.isJsonPrimitive()) {
					const primitive = e.getAsJsonPrimitive();

					if(primitive.isString()
					&& (searchString === primitive.getAsString())) {
						return QueryPartValue.newString(entry.getKey());
					}
				}else if( e.isJsonObject() || e.isJsonArray() ) {
					// compare array and objets as strings
					if( (searchString === e.toString()) ) {
						return QueryPartValue.newString(entry.getKey());
					}
				}
			}

			return QueryPartValue.newNull();
		}

		//--------------------------
		// Search Number
		if(searchValue.isNumber()) {
			const searchNumber = searchValue.getAsBigDecimal();

			for(const entry of entrySet) {
				const e = entry.getValue();
				if(e.isJsonPrimitive()) {
					const primitive = e.getAsJsonPrimitive();

					if(primitive.isNumber()
					&& searchNumber.compareTo(primitive.getAsBigDecimal()) === 0) {
						return QueryPartValue.newString(entry.getKey());
					}
				}
			}

			return QueryPartValue.newNull();
		}

		//--------------------------
		// Search Boolean
		if(searchValue.isBoolean()) {
			const searchBoolean = searchValue.getAsBoolean();

			for(const entry of entrySet) {
				const e = entry.getValue();
				if(e.isJsonPrimitive()) {
					const primitive = e.getAsJsonPrimitive();

					if(primitive.isBoolean()
					&& searchBoolean === primitive.getAsBoolean()) {
						return QueryPartValue.newString(entry.getKey());
					}
				}
			}

			return QueryPartValue.newNull();
		}

		//--------------------------
		// Search Null
		if(searchValue.isNull()) {
			for(const entry of entrySet) {
				const e = entry.getValue();
				if(e.isJsonNull()) {
					return QueryPartValue.newString(entry.getKey());
				}
			}

			return QueryPartValue.newNull();
		}

		//--------------------------
		// Search Json
		if(searchValue.isJson()) {

			//--------------------------
			// Search Object
			if(searchValue.isJsonObject()) {
				const searchObject = searchValue.getAsJsonObject();
				const searchString = searchObject.toString();

				for(const entry of entrySet) {
					const e = entry.getValue();
					if(e.isJsonObject()) {
						const currentString = e.toString();

						if( (searchString === currentString) ) {
							return QueryPartValue.newString(entry.getKey());
						}
					}else if(e.isJsonPrimitive() && e.getAsJsonPrimitive().isString()) {
						// value in array might be a string representation of an object
						if( (searchString === e.getAsString()) ) {
							return QueryPartValue.newString(entry.getKey());
						}
					}
				}

				return QueryPartValue.newNull();
			}

			//--------------------------
			// Search Array
			if(searchValue.isJsonArray()) {
				const arrayToSearch = searchValue.getAsJsonArray();
				const searchString = arrayToSearch.toString();

				for(const entry of entrySet) {
					const e = entry.getValue();
					if(e.isJsonArray()) {
						const currentString = e.toString();

						if( (searchString === currentString) ) {
							return QueryPartValue.newString(entry.getKey());
						}
					}else if(e.isJsonPrimitive() && e.getAsJsonPrimitive().isString()) {
						// value in array might be a string representation of an array
						if( (searchString === e.getAsString()) ) {
							return QueryPartValue.newString(entry.getKey());
						}
					}
				}

				return QueryPartValue.newNull();
			}

		}

		//--------------------------
		// Not Found
		return QueryPartValue.newNumber(-1);
	}

}
