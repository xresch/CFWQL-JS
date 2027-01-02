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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaString, Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionSubstring extends CFWQueryFunction {


	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "substring";
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_STRINGS);
		return tags;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "substring(stringOrFieldname, beingIndex, endIndex)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a substring for the given string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname that should be substringed.</p>"
			  +"<p><b>beginIndex:&nbsp;</b>The begin index.</p>"
			  +"<p><b>endIndex:&nbsp;</b>(Optional)The end index.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_substring.html");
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

		const initialValue = parameters.get(0);
		const paramCount = parameters.size();

		//----------------------------------
		// Get String
		if(paramCount > 1) {

			//----------------------------------
			// Get String
			const initialString = initialValue.getAsString();
			if(Strings.isNullOrEmpty(initialString)) { return initialValue; }

			//----------------------------------
			// Get Begin Index
			let beginIndex;
			if(parameters.get(1).isNumberOrNumberString()) {
				beginIndex = parameters.get(1).getAsInteger();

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
			if(paramCount > 2 && parameters.get(2).isNumberOrNumberString()) {
				endIndex = parameters.get(2).getAsInteger();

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
