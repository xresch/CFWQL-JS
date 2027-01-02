/**************************************************************************************************************
 * The function timeround(): rounds a time, for example to 5 minutes.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { XRTimeUnit } from "../runtime/ported/XRTimeUnit.js";

export class CFWQueryFunctionTimeRound extends CFWQueryFunction {


	static NAME = "timeround";
	static TAGS = ["time"];
	static SUMMARY = "Takes epoch milliseconds and rounds it by the specified amount and unit. ";
	static SYNTAX = this.NAME+"(timeInMillis, amount, unit)";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	syntaxDetails() {
		return "<ul>"
				  +"<li><b>timeInMillis:&nbsp;</b>(Optional) The time in epoch milliseconds. If null, current earliest time is used.</li>"
				  +"<li><b>amount:&nbsp;</b>(Optional) The amount to offset from present time.(Default: 1)</li>"
				  +"<li><b>unit:&nbsp;</b>(Optional) The unit used to offset the time. One of the following(Default: 'm'):"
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
		let epochMillis = null;
		let amount = 1;
		let unit = "m";

		//----------------------------------
		// Get Parameters
		const size = parameters.size();
		let index = 0;
		if(size >index) {

			const millisValue = parameters.get(index);
			if(millisValue.isNumeric()) { epochMillis = millisValue.getAsLong(); };
			index++;

			//----------------------------------
			// Amount
			if(size > index) {
				const offsetAmmountValue = parameters.get(index);
				if(offsetAmmountValue.isNumeric()) { amount = offsetAmmountValue.asInteger(); };
				index++;
				//----------------------------------
				// Unit
				if(size > index) {
					const offsetUnitValue = parameters.get(index);
					if(offsetUnitValue.isString()) { unit = offsetUnitValue.asString(); };
					index++;
				}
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
							.round(epochMillis, amount);
		}

		return QueryPartValue.newNumber(epochMillis);


	}
}
