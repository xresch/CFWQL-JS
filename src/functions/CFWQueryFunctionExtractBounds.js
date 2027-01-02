/**************************************************************************************************************
 * The function extractBounds(): extracts the values that are between two other texts.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Joel Läubin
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

export class CFWQueryFunctionExtractBounds extends CFWQueryFunction {


	static FUNCTION_NAME = "extractBounds";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionExtractBounds.FUNCTION_NAME;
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
		return CFWQueryFunctionExtractBounds.FUNCTION_NAME+"(stringOrFieldname, leftBound, rightBound)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Extract one or multiple values from a string between a right and left bound.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
					+"<li><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname, the value in which a string should be searched.</li>"
					+"<li><b>leftBound:&nbsp;</b>The left bound for the extraction.</li>"
					+"<li><b>rightBound:&nbsp;</b>The right bound for the extraction..</li>"
				+"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionExtractBounds.FUNCTION_NAME+".html");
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

		//-------------------------
		// Validate Param Count
		const paramCount = parameters.size();
		if(paramCount < 3) {
			return QueryPartValue.newNull();
		}

		//-------------------------
		// Get value
		const valueToSearch = parameters.get(0);
		if(valueToSearch.isNull()) {
			return QueryPartValue.newNull();
		}

		//-------------------------
		// Get left
		const leftBound = parameters.get(1);
		if(leftBound.isNullOrEmptyString()) {
			return QueryPartValue.newNull();
		}

		//-------------------------
		// Get right
		const rightBound = parameters.get(2);
		if(rightBound.isNullOrEmptyString()) {
			return QueryPartValue.newNull();
		}

		//-------------------------
		// Prepare Variables
		const searchThis = valueToSearch.getAsString();
		const left = leftBound.getAsString();
		const right = rightBound.getAsString();


		const results = CFW.Text.extractBounds(left, right, searchThis);

		if(results.isEmpty()) {
			return QueryPartValue.newNull();
		}else if(results.size() === 1) {
			return QueryPartValue.newString(results.get(0));
		}

		return QueryPartValue.newFromStringArray(results);
	}

}
