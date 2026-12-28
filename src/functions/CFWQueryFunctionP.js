import { CFWQueryFunctionParam } from "./CFWQueryFunctionParam.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2023
 * @license MIT-License
 ************************************************************************************************************/
export class CFWQueryFunctionP extends CFWQueryFunctionParam {


	static FUNCTION_NAME = "p";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionP.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionP.FUNCTION_NAME+"(propertyName [, fallbackForNullOrEmpty])";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Shorthand for the param()-function. Gets the value for the parameter or uses the fallback value.";
	}

}
