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
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonArray } from "../runtime/gson/Gson.js";
import { HashMap, LinkedHashSet } from "../runtime/java/JavaCollections.js";
import { Pattern } from "../runtime/java/JavaRegex.js";

export class CFWQueryFunctionFieldsMatching extends CFWQueryFunction {


	static NAME = "fieldsMatching";
	static TAGS = ["general"];
	static SUMMARY = "Returns an arrayof fieldnames from the detected fieldnames that match any of the specified regular expressions.";
	static SYNTAX = this.NAME+"(regex, regex...)";
	static SYNTAX_DETAILS =
		 "<ul>"
			+"<li><b>regex:&nbsp;</b>The regular expression to match.</li>"
		+"</ul>";

	static patternCache = new HashMap();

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
			const regexString = regex.asString();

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
