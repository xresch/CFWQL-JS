/**************************************************************************************************************
 * The function fieldsMatching(): returns the names of the fields that match a regular expression.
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
import { HashMap, LinkedHashSet, TreeSet } from "../runtime/java/JavaCollections.js";
import { Pattern } from "../runtime/java/JavaRegex.js";

export class CFWQueryFunctionFieldsMatching extends CFWQueryFunction {


	static FUNCTION_NAME = "fieldsMatching";

	static patternCache = new HashMap();

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionFieldsMatching.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		return tags;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionFieldsMatching.FUNCTION_NAME+"(regex, regex...)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns an arrayof fieldnames from the detected fieldnames that match any of the specified regular expressions.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			"<ul>"
				+"<li><b>regex:&nbsp;</b>The regular expression to match.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionFieldsMatching.FUNCTION_NAME+".html");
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
	receiveStringParamsLiteral() {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		// Make sure to keep the Order
		const matches = new LinkedHashSet();

		const detectedFieldnames = this.context.getFinalFieldnames();
		for(const regex of parameters) {
			const regexString = regex.getAsString();

			//-----------------------
			// Get Pattern
			if( ! CFWQueryFunctionFieldsMatching.patternCache.containsKey(regexString) ) {
				CFWQueryFunctionFieldsMatching.patternCache.put(regexString, Pattern.compile(regexString) );
			}
			const p  = CFWQueryFunctionFieldsMatching.patternCache.get(regexString);

			//-----------------------
			// Find Matches
			for(const fieldname of detectedFieldnames){
				if(p.matcher(fieldname).find()) {

					matches.add(fieldname);
				};
			}
		}

		//-----------------------
		// Return Matches
		const array = new JsonArray();
		for(const fieldname of matches) {
			array.add(fieldname);
		}

		return QueryPartValue.newJson(array);
	}

}
