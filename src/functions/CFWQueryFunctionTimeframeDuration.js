/**************************************************************************************************************
 * The function timeframeDuration(): returns the duration of the selected time frame.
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
import { XRTimeUnit } from "../runtime/ported/XRTimeUnit.js";

export class CFWQueryFunctionTimeframeDuration extends CFWQueryFunction {


	static FUNCTION_NAME = "timeframeDuration";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionTimeframeDuration.FUNCTION_NAME;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_TIME);
		return tags;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionTimeframeDuration.FUNCTION_NAME+"(timeUnit)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the duration of the selected timeframe with the specified time unit.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>unit:&nbsp;</b>(Optional) The unit used to represent the duration. One of the following(Default: 'm'):"
				  + XRTimeUnit.getOptionsHTMLList()
				  + "</li>"
			  + "</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionTimeframeDuration.FUNCTION_NAME+".html");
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

		//----------------------------------
		// Default Params

		let offsetUnit = "m";

		//----------------------------------
		// Get Parameters
		const size = parameters.size();

		if(size > 0) {
			const offsetUnitValue = parameters.get(0);
			if(offsetUnitValue.isString()) { offsetUnit = offsetUnitValue.getAsString(); };
		}

		//----------------------------------
		// Create Time and Format
		const earliest = this.context.getEarliestMillis();
		const latest = this.context.getLatestMillis();

		let duration = latest - earliest;

		if(XRTimeUnit.has(offsetUnit)) {
			const unit =XRTimeUnit.valueOf(offsetUnit);
			duration = unit.convert(duration);
		}else {
			CFW.Messages.addWarningMessage(CFWQueryFunctionTimeframeDuration.FUNCTION_NAME+": Unsupported time unit: "+offsetUnit);
		}

		if(duration === 0) {
			duration = 1;
		}

		return QueryPartValue.newNumber(duration);


	}

}
