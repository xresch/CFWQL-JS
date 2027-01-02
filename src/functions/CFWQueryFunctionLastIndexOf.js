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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionLastIndexOf extends CFWQueryFunction {


	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "lastindexof";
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
		return "lastindexof(stringOrFieldname, searchString[, beginIndex])";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the index of the last occurence for the searched string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname, the value in which a string should be searched.</p>"
			  +"<p><b>searchString:&nbsp;</b>The string to search for.</p>"
			  +"<p><b>fromIndex:&nbsp;</b>(Optional)The index to start the search from. Search will be executed backwards starting from this index.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_lastindexof.html");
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
			if(Strings.isNullOrEmpty(initialString)) { return QueryPartValue.newNumber(-1); }

			//----------------------------------
			// Get string to search
			const searchThis = parameters.get(1).getAsString();

			//----------------------------------
			// Get Begin Index
			let fromIndex = null;
			if(paramCount > 2 && parameters.get(2).isNumberOrNumberString()) {
				fromIndex = parameters.get(2).getAsInteger();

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
