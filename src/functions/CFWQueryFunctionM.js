import { CFWQueryFunctionMeta } from "./CFWQueryFunctionMeta.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2023
 * @license MIT-License
 ************************************************************************************************************/
export class CFWQueryFunctionM extends CFWQueryFunctionMeta {


	static FUNCTION_NAME = "m";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionM.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionM.FUNCTION_NAME+"(propertyName [, propertyValue])";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Shorthand for the meta()-function. Sets or gets the value for the meta property set with the command meta.";
	}

}
