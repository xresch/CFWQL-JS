/**************************************************************************************************************
 * The function m(): short form of the function meta().
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunctionMeta } from "./CFWQueryFunctionMeta.js";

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
