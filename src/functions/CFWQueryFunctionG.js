import { CFWQueryFunctionGlobals } from "./CFWQueryFunctionGlobals.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2023
 * @license MIT-License
 ************************************************************************************************************/
export class CFWQueryFunctionG extends CFWQueryFunctionGlobals {


	static FUNCTION_NAME = "g";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionG.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionG.FUNCTION_NAME+"(propertyName [, propertyValue])";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Shorthand for the globals()-function. Sets or gets the value for the global property set with the command globals.";
	}

}
