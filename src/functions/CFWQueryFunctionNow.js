import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaDate } from "../runtime/java/JavaTime.js";
import { XRTimeUnit } from "../runtime/ported/XRTimeUnit.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2023
 * @license MIT-License
 ************************************************************************************************************/
export class CFWQueryFunctionNow extends CFWQueryFunction {


	static FUNCTION_NAME = "now";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionNow.FUNCTION_NAME;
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
		return CFWQueryFunctionNow.FUNCTION_NAME+"(format, offsetAmount, offsetUnit)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the current time with an optional offset. ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>format:&nbsp;</b>(Optional)The format the returned time should have. Default is null, what returns epoch time in milliseconds. (Example: yyyy-MM-dd'T'HH:mm:ss.SSSZ)</li>"
				  +"<li><b>offsetAmount:&nbsp;</b>(Optional)The amount to offset from present time.(Default: 0)</li>"
				  +"<li><b>offsetUnit:&nbsp;</b>(Optional)The unit used to offset the time. One of the following(Default: 'm'):"
				  + XRTimeUnit.getOptionsHTMLList()
				  + "</li>"
			  + "</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionNow.FUNCTION_NAME+".html");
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
		let dateformat = null;
		let offsetAmount = 0;
		let offsetUnit = "m";

		//----------------------------------
		// Get Parameters
		const size = parameters.size();
		let index = 0;
		if(size >index) {
			const formatValue = parameters.get(index);
			if(formatValue.isString()) { dateformat = formatValue.getAsString(); };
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
		let offsetTime = new JavaDate().getTime();

		if(offsetAmount !== 0 && XRTimeUnit.has(offsetUnit)) {
			offsetTime = XRTimeUnit
							.valueOf(offsetUnit)
							.offset(offsetTime, offsetAmount);
		}

		if(dateformat == null) {
			return QueryPartValue.newNumber(offsetTime);
		}else {
			const zonedTime = CFW.Time.zonedTimeFromEpoch(offsetTime);
			const dateFormatted = CFW.Time.formatDate(zonedTime, dateformat, this.context.getTimezoneOffsetMinutes());
			return QueryPartValue.newString(dateFormatted);
		}

	}

}
