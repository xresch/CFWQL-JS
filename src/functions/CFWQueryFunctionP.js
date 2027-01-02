/**************************************************************************************************************
 * The function p(): short form of the function param().
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunctionParam } from "./CFWQueryFunctionParam.js";

export class CFWQueryFunctionP extends CFWQueryFunctionParam {


	static NAME = "p";
	static SUMMARY = "Shorthand for the param()-function. Gets the value for the parameter or uses the fallback value.";
	static SYNTAX = this.NAME+"(propertyName [, fallbackForNullOrEmpty])";
}
