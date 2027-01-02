/**************************************************************************************************************
 * The function matches(): checks if a text matches a regular expression.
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
import { JsonArray } from "../runtime/gson/Gson.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionMatches extends CFWQueryFunction {


	static FUNCTION_NAME = "matches";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionMatches.FUNCTION_NAME;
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
		return CFWQueryFunctionMatches.FUNCTION_NAME+"(stringOrFieldname, regex)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Checks if a string matches a regular expression.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname that should match the regex.</li>"
				  +"<li><b>regex:&nbsp;</b>The regular expression.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionMatches.FUNCTION_NAME+".html");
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
			let initialString = initialValue.getAsString();

			if(Strings.isNullOrEmpty(initialString)) { initialString = "" ; }

			//----------------------------------
			// Get regexString
			let regexString;

			if(parameters.get(1).isNull()) {
				 return QueryPartValue.newBoolean(false);
			}

			regexString = parameters.get(1).getAsString();

			//----------------------------------
			// Do The Split
			const matchResult = JavaRegex.matches(initialString, regexString);

			return QueryPartValue.newBoolean(matchResult);
		}

		// return empty in other cases
		return QueryPartValue.newFromJsonElement( new JsonArray() );
	}

}
