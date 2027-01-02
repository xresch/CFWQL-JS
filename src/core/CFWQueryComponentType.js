/**************************************************************************************************************
 * The types of components a query consists of.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JavaEnum } from "../runtime/java/JavaEnum.js";

export class CFWQueryComponentType extends JavaEnum {
	static SOURCE = new CFWQueryComponentType("SOURCE", 0);
	static COMMAND = new CFWQueryComponentType("COMMAND", 1);
	static FUNCTION = new CFWQueryComponentType("FUNCTION", 2);
}
