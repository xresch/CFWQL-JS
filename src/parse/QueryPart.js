/**************************************************************************************************************
 * Base class of all parts of a parsed query, like values, arrays, functions and expressions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class QueryPart {

	static FIELD_PARTTYPE = "partType";

	cursorPosition = 0;

	originalQueryText = "";

	// The command which this query part is part of, will be set by the parser
	parent = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor() {

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setOriginalQueryText(originalQueryText) {
		this.originalQueryText = originalQueryText;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getOriginalQueryText() {
		return this.originalQueryText;
	}

	/***********************************************************************************************
	 * Evaluates and determines the value of this QueryPart.
	 * The method has to be implemented to be able to handle null as parameter value.
	 * @throws CFWQueryMemoryException
	 ***********************************************************************************************/
	determineValue(object) { throw new Error("QueryPart.determineValue() has to be implemented."); }


	/***********************************************************************************************
	 * Return a debug object, the object must at least contain a property with the name
	 * QueryPart.FIELD_PARTTYPE.
	 *
	 ***********************************************************************************************/
	createDebugObject(object) { throw new Error("QueryPart.createDebugObject() has to be implemented."); }

	/***********************************************************************************************
	 * Creates a clone of the QueryPart.
	 *
	 ***********************************************************************************************/
	clone() { throw new Error("QueryPart.clone() has to be implemented."); }

	/***********************************************************************************************
	 * Implement this method so that it sets the Parent command of itself and all it's child parts.
	 ***********************************************************************************************/
	setParentCommand(parent) { throw new Error("QueryPart.setParentCommand() has to be implemented."); }


	/***********************************************************************************************
	 * Checks if the value of this part is a fieldname of the object and returns the value of the field.
	 * If false returns this QueryPart unchanged.
	 ***********************************************************************************************/
	convertFieldnameToFieldvalue(record) {
		return this.determineValue(record).convertFieldnameToFieldvalue(record);
	}


	/***********************************************************************************************
	 * Sets the cursor position, or returns it when called without a parameter.
	 ***********************************************************************************************/
	position(cursorPosition) {
		if(cursorPosition === undefined) { return this.cursorPosition; }

		this.cursorPosition = cursorPosition;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	toString() {

		return this.determineValue(null).getAsString();

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	hashCode() {
		return JavaUtils.identityHashCode(this);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	equals(obj) {
		return this === obj;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
//	protected CFWQueryCommand getParentCommand() {
//		return parent;
//	}


}
