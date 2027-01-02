/**************************************************************************************************************
 * The function separators(): adds thousands separators to a number.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JavaUtils } from "../runtime/java/JavaUtils.js";
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { ArithmeticException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryFunctionSeparators extends CFWQueryFunction {


	static FUNCTION_NAME = "separators";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionSeparators.FUNCTION_NAME;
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
		return CFWQueryFunctionSeparators.FUNCTION_NAME+"(numberOrFieldname, separator, eachDigit)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Adds separators to numbers.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>numberOrFieldname:&nbsp;</b>The number or a fieldname that should get separators.</li>"
				  +"<li><b>separator:&nbsp;</b>(Optional)The separator to add, default is &quot;'&quot;.</li>"
				  +"<li><b>eachDigit:&nbsp;</b>(Optional)Number of digits that should be separated, default is 3.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionSeparators.FUNCTION_NAME+".html");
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

		let separator = "'";
		let eachDigit = 3;
		//----------------------------------
		// Return null if no params
		if(paramCount === 0) {
			return QueryPartValue.newNull();
		}

		//----------------------------------
		// Get Value
		const valuePart = parameters.get(0);

		if (valuePart == null) return valuePart;
        if (valuePart.isBoolOrBoolString()) return valuePart;

        const stringValue = valuePart.getAsString();

		//----------------------------------
		// Get Separator
		if(paramCount > 1 ) {
			separator = parameters.get(1).getAsString();
		}

		//----------------------------------
		// Get eachDigit
		if(paramCount > 2 ) {
			eachDigit = JavaUtils.unbox(parameters.get(2).getAsInteger());
		}

		if(eachDigit === 0) { throw new ArithmeticException("/ by zero"); }

        let startingPos = stringValue.lastIndexOf('.') - 1;
        let resultString = "";
        // If no decimal point found
        if (startingPos === -2) {
            startingPos = stringValue.length - 1;
            resultString = "";
        }else {
        	resultString = stringValue.substring(startingPos + 1);
        }

        let position = 0;
        for (let i = startingPos; i >= 0; i--) {
            position++;
            const ch = stringValue.charAt(i);

            // Handle minus in negative number
            if (ch === '-' && resultString.startsWith(separator)) {
                resultString = ch + resultString.substring(1);
                break;
            }

            resultString = ch + resultString;

            if (position % eachDigit === 0 && i > 0) {
                resultString = separator + resultString;
            }
        }

		return QueryPartValue.newString( resultString);
	}

}
