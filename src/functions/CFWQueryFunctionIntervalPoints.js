/**************************************************************************************************************
 * The function intervalpoints(): sets the maximum number of data points for interval() and intervalunit().
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionIntervalPoints extends CFWQueryFunction {


	static FIELDNAME_META_INTERVALPOINTS = "cfw-intervalMaxPoints";

	static NAME = "intervalpoints";
	static TAGS = ["time"];
	static SUMMARY = "Sets the maximum amount of datapoints for the functions interval() and intervalunit(). ";
	static SYNTAX = this.NAME+"(maxPoints)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>maxPoints:&nbsp;</b> Maximum number of points for interval calculations.</li>"
		+"</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if( !parameters.isEmpty() ) {

			const value = parameters.get(0);

			if(value.isNumeric()) {
				this.context.addMetadata(CFWQueryFunctionIntervalPoints.FIELDNAME_META_INTERVALPOINTS, value.asInteger());
			}
		}

		return QueryPartValue.newNull();
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	static getMaxDatapoints(context) {

		let maxDatapoints = 150;

		if(context.hasMetadata(CFWQueryFunctionIntervalPoints.FIELDNAME_META_INTERVALPOINTS)) {
			const element = context.getMetadata(CFWQueryFunctionIntervalPoints.FIELDNAME_META_INTERVALPOINTS);
			maxDatapoints = element.getAsInt();
		}

		return maxDatapoints;
	}
}
