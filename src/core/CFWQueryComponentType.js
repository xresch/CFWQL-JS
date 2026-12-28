import { JavaEnum } from "../runtime/java/JavaEnum.js";

/**************************************************************************************************************
 * The types of components a query consists of.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWQueryComponentType extends JavaEnum {
	static SOURCE = new CFWQueryComponentType("SOURCE", 0);
	static COMMAND = new CFWQueryComponentType("COMMAND", 1);
	static FUNCTION = new CFWQueryComponentType("FUNCTION", 2);
}
