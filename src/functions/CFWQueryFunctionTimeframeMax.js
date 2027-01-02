/**************************************************************************************************************
 * The function timeframeMax(): limits the duration of the selected time frame.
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

export class CFWQueryFunctionTimeframeMax extends CFWQueryFunction {


	static FUNCTION_NAME = "timeframeMax";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionTimeframeMax.FUNCTION_NAME;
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
		return CFWQueryFunctionTimeframeMax.FUNCTION_NAME+"(amount, timeUnit)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Set the maximum duration allowed for the selected timeframe.";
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
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionTimeframeMax.FUNCTION_NAME+".html");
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
		let maxAmount = 0;
		let timeUnit = "m";

		//----------------------------------
		// Get Parameters
		const size = parameters.size();
		let index = 0;
		if(size >index) {

			const offsetAmmountValue = parameters.get(index);
			if(offsetAmmountValue.isNumberOrNumberString()) { maxAmount = offsetAmmountValue.getAsInteger(); };
			index++;
			//----------------------------------
			// offset Unit
			if(size > index) {
				const offsetUnitValue = parameters.get(index);
				if(offsetUnitValue.isString()) { timeUnit = offsetUnitValue.getAsString(); };
				index++;
			}

		}

		//----------------------------------
		// Create Time and Format
		const earliest = this.context.getEarliestMillis();
		const latest = this.context.getLatestMillis();

		const duration = latest - earliest;

		if(XRTimeUnit.has(timeUnit)) {
			const unit =XRTimeUnit.valueOf(timeUnit);
			const maxDuration = unit.toMillis(maxAmount);

			if(duration > maxDuration) {
				const adjustedEarliest = latest - maxDuration;
				this.context.setEarliest(adjustedEarliest);
				CFW.Messages.addWarningMessage(
						  "Timeframe limit of '"+maxAmount+timeUnit+"' has been exceeded. "
						+ "Earliest time adjusted to: "+CFW.Time.formatMillisAsTimestamp(adjustedEarliest)
						);
			}
		}else {
			CFW.Messages.addWarningMessage(CFWQueryFunctionTimeframeMax.FUNCTION_NAME+": Unsupported time unit: "+timeUnit);
		}

		return QueryPartValue.newNumber(duration);


	}

}
