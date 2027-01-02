/**************************************************************************************************************
 * The function timetruncate(): cuts off a time, for example to the start of the hour.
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

export class CFWQueryFunctionTimeTruncate extends CFWQueryFunction {


	static FUNCTION_NAME = "timetruncate";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionTimeTruncate.FUNCTION_NAME;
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
		return CFWQueryFunctionTimeTruncate.FUNCTION_NAME+"(timeInMillis, unit)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Takes epoch milliseconds and truncates it to the specified unit. ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>timeInMillis:&nbsp;</b>(Optional) The time in epoch milliseconds. If null, current earliest time is used.</li>"
				  +"<li><b>unit:&nbsp;</b>(Optional) The unit used to truncate the time, every smaller unit will be abandoned in the abysmal depths of eternally forgotten bytes. One of the following(Default: 'm'):"
				  + XRTimeUnit.getOptionsHTMLList()
				  + "</li>"
			  + "</ul>"
			;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionTimeTruncate.FUNCTION_NAME+".html");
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
		let epochMillis = null;
		const amount = 1;
		let unit = "m";

		//----------------------------------
		// Get Parameters
		const size = parameters.size();
		let index = 0;
		if(size >index) {

			const millisValue = parameters.get(index);
			if(millisValue.isNumberOrNumberString()) { epochMillis = millisValue.getAsLong(); };
			index++;

			//----------------------------------
			// Amount
			if(size > index) {
				const offsetUnitValue = parameters.get(index);
				if(offsetUnitValue.isString()) { unit = offsetUnitValue.getAsString(); };
				index++;
			}
		}

		//----------------------------------
		// Create Time and Format
		if(epochMillis == null) {
			epochMillis = this.context.getEarliestMillis();
		}

		//----------------------------------
		// Offset an set Earliest
		if(amount !== 0 && XRTimeUnit.has(unit)) {
			epochMillis = XRTimeUnit
							.valueOf(unit)
							.truncate(epochMillis);
		}

		return QueryPartValue.newNumber(epochMillis);


	}

}
