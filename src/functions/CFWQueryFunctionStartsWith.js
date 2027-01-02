/**************************************************************************************************************
 * The function startsWith(): checks if a text starts with another text.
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

export class CFWQueryFunctionStartsWith extends CFWQueryFunction {


	static FUNCTION_NAME = "startsWith";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionStartsWith.FUNCTION_NAME;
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
		return CFWQueryFunctionStartsWith.FUNCTION_NAME+"(stringOrFieldname, prefix)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Checks if a string starts with a specific prefix.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname that should start with the specified prefix.</li>"
				  +"<li><b>prefix:&nbsp;</b>The prefix the string should start with.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionStartsWith.FUNCTION_NAME+".html");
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
			const initialString = initialValue.getAsString();

			if(initialValue.isNull()) { return QueryPartValue.newBoolean(false); }

			//----------------------------------
			// Get prefixString
			let prefixString;

			if(parameters.get(1).isNull()) {
				 return QueryPartValue.newBoolean(false);
			}

			prefixString = parameters.get(1).getAsString();

			//----------------------------------
			// Do The Split
			const matchResult = initialString.startsWith(prefixString);

			return QueryPartValue.newBoolean(matchResult);
		}

		// return empty in other cases
		return QueryPartValue.newFromJsonElement( new JsonArray() );
	}

}
