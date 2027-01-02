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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionPrev extends CFWQueryFunction {


	static FUNCTION_NAME = "prev";

	previousList = new ArrayList();

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionPrev.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		tags.add(_CFWQueryCommon.TAG_MATH);
		return tags;
	}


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
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionPrev.FUNCTION_NAME+".html");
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
