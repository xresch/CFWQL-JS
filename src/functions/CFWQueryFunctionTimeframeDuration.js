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
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { XRTimeUnit } from "../runtime/ported/XRTimeUnit.js";

export class CFWQueryFunctionTimeframeDuration extends CFWQueryFunction {


	static NAME = "timeframeDuration";
	static TAGS = ["time"];
	static SUMMARY = "Returns the duration of the selected timeframe with the specified time unit.";
	static SYNTAX = this.NAME+"(timeUnit)";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	syntaxDetails() {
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
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Default Params

		let offsetUnit = "m";

		//----------------------------------
		// Get Parameters
		const size = parameters.size();

		if(size > 0) {
			const offsetUnitValue = parameters.get(0);
			if(offsetUnitValue.isString()) { offsetUnit = offsetUnitValue.asString(); };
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
			CFW.Messages.addWarningMessage(CFWQueryFunctionTimeframeDuration.NAME+": Unsupported time unit: "+offsetUnit);
		}

		if(duration === 0) {
			duration = 1;
		}

		return QueryPartValue.newNumber(duration);


	}
}
