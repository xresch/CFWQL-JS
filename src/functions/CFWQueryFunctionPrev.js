/**************************************************************************************************************
 * The function prev(): returns a value of a previous record.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JavaUtils } from "../runtime/java/JavaUtils.js";
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionPrev extends CFWQueryFunction {


	static FUNCTION_NAME = "prev";
	static TAGS = ["general", "math"];

	previousList = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionPrev.FUNCTION_NAME+"(fieldname, offset, default)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a previous value given to this function.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 "<ul>"
			+"<li><b>fieldname:&nbsp;</b>The number you want the absolute value for.</li>"
			+"<li><b>offset:&nbsp;</b>The number of values you want to go back. If there are not enough values will returns null. (Default: 1)</li>"
			+"<li><b>default:&nbsp;</b>The value that should be returned if there are not enough values yet. (Default: null)</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//-------------------------------------------
		// Check Has Params
		const paramCount = parameters.size();
		if(paramCount === 0) {
			return QueryPartValue.newNull();
		}

		//-------------------------------------------
		// Add Current Value
		const currentValue = parameters.get(0);
		this.previousList.add(currentValue);

		//-------------------------------------------
		// Get Offset
		let offset = 1;
		if(paramCount > 1) {
			offset = JavaUtils.unbox(parameters.get(1).getAsInteger());
		}

		//-------------------------------------------
		// Return Previous
		if(this.previousList.size() > offset) {
			return this.previousList.get( this.previousList.size() - 1 - offset );
		}

		//-------------------------------------------
		// Return Null or Default
		if(paramCount > 2) {
			return parameters.get(2);
		}else {
			return QueryPartValue.newNull();
		}
	}
}
