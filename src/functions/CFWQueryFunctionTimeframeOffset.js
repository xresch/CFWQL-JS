/**************************************************************************************************************
 * The function timeframeOffset(): moves the start and the end of the selected time frame.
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

export class CFWQueryFunctionTimeframeOffset extends CFWQueryFunction {


	static FUNCTION_NAME = "timeframeOffset";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionTimeframeOffset.FUNCTION_NAME;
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
		return CFWQueryFunctionTimeframeOffset.FUNCTION_NAME+"(shiftMultiplier, offsetAmount, offsetUnit)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Offsets the earliest and latest time by the specified amount.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>shiftMultiplier:&nbsp;</b>(Optional)Shifts the timeframe N-times by this multiplier(Positive Values: into future, Negative Values: into past).</li>"
				  +"<li><b>offsetAmount:&nbsp;</b>(Optional) The amount to offset from present time.(Default: 0)</li>"
				  +"<li><b>offsetUnit:&nbsp;</b>(Optional) The unit used to offset the time. One of the following(Default: 'm'):"
				  + XRTimeUnit.getOptionsHTMLList()
				  + "</li>"
			  + "</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionTimeframeOffset.FUNCTION_NAME+".html");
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
		let shiftMultiplier = 0;
		let offsetAmount = 0;
		let offsetUnit = "m";

		//----------------------------------
		// Get Parameters
		const size = parameters.size();
		let index = 0;
		if(size >index) {

			const shiftMultiplierValue = parameters.get(index);
			if(shiftMultiplierValue.isNumberOrNumberString()) {
				shiftMultiplier = shiftMultiplierValue.getAsInteger();
			};
			index++;

			//----------------------------------
			// Offset Amount
			if(size > index) {
				const offsetAmmountValue = parameters.get(index);
				if(offsetAmmountValue.isNumberOrNumberString()) { offsetAmount = offsetAmmountValue.getAsInteger(); };
				index++;
				//----------------------------------
				// offset Unit
				if(size > index) {
					const offsetUnitValue = parameters.get(index);
					if(offsetUnitValue.isString()) { offsetUnit = offsetUnitValue.getAsString(); };
					index++;
				}
			}
		}

		//----------------------------------
		// Create Time and Format
		const currentEarliest = this.context.getEarliestMillis();
		const currentLatest = this.context.getLatestMillis();
		const shiftByMillis = shiftMultiplier*(currentLatest-currentEarliest);

		let newEarliest = (currentEarliest+shiftByMillis);
		let newLatest = (currentLatest+shiftByMillis);

		if(offsetAmount !== 0 && XRTimeUnit.has(offsetUnit)) {
			const unit =XRTimeUnit.valueOf(offsetUnit);
			newEarliest = unit.offset(newEarliest, offsetAmount);
			newLatest = unit.offset(newLatest, offsetAmount);
		}

		this.context.setEarliest(newEarliest);
		this.context.setLatest(newLatest);
		return QueryPartValue.newNumber(newLatest);


	}

}
