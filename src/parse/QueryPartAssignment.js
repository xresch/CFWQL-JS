/**************************************************************************************************************
 * QueryPart that will hold an assignment, e.g: by=LOCATION
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { QueryPart } from "./QueryPart.js";
import { QueryPartArray } from "./QueryPartArray.js";
import { QueryPartJsonMemberAccess } from "./QueryPartJsonMemberAccess.js";
import { QueryPartValue } from "./QueryPartValue.js";
import { JsonObject } from "../runtime/gson/Gson.js";

export class QueryPartAssignment extends QueryPart {

	leftside = null;
	rightside = null;

	context = null;

	/******************************************************************************************************
	 * Creates a clone of the QueryPart.
	 *
	 ******************************************************************************************************/
	clone() {

		const cloneLeft = this.leftside.clone();
		const cloneRight = this.rightside.clone();

		const clone = new QueryPartAssignment(this.context, cloneLeft, cloneRight);
		clone.parent = this.parent;

		return clone;
	}

	/******************************************************************************************************
	 *
	 * @param leftside The name on the left side of the assignment operation.
	 *
	 ******************************************************************************************************/
	constructor(context, leftside, rightside) {
		super();
		this.context = context;
		this.leftside = leftside;
		this.rightside = rightside;
	}

	/******************************************************************************************************
	 * Returns the left side of the assignment operation.
	 *
	 ******************************************************************************************************/
	getLeftSide() {
		return this.leftside;
	}

	/******************************************************************************************************
	 * Returns the left side of the assignment operation as a string.
	 * @return a string or null
	 ******************************************************************************************************/
	getLeftSideAsString(object) {
		return this.leftside.determineValue(object).getAsString();
	}

	/******************************************************************************************************
	 * Returns the right side of the assignment operation.
	 *
	 ******************************************************************************************************/
	getRightSide() {
		return this.rightside;
	}

	/******************************************************************************************************
	 * Determines and returns the value of the assignment.
	 *
	 ******************************************************************************************************/
	determineValue(object) {
		return this.rightside.determineValue(object);
	}

	/******************************************************************************************************
	 * Determines the value and assigns it to the JsonObject.
	 *
	 * @param object an EnhancedJsonObject or a JsonObject
	 ******************************************************************************************************/
	assignToJsonObject(object) {

		if( !(object instanceof EnhancedJsonObject) ) {
			object = new EnhancedJsonObject(object);
		}

		//-------------------------------------
		// Determine Value
		let valueToAssign;

		if(this.rightside instanceof QueryPartArray
		|| (this.rightside instanceof QueryPartValue && (this.rightside).isJson() )) {
			//make a clone to not assign the same object
			const tempPart = this.rightside.determineValue(object);
			valueToAssign = tempPart.getAsClone();
		}else {
			valueToAssign = this.rightside.determineValue(object).convertFieldnameToFieldvalue(object);
		}

		//-------------------------------------
		// Assign Value
		if (this.leftside instanceof QueryPartJsonMemberAccess) {
			const memberAccess = this.leftside;

			memberAccess.setValueOfMember(object, valueToAssign.getAsJsonElement());
		}else {
			const memberName = this.getLeftSideAsString(object);

			object.addProperty(memberName, valueToAssign);

		}

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createDebugObject(object) {

		const debugObject = new JsonObject();

		debugObject.addProperty(QueryPart.FIELD_PARTTYPE, "Assignment");
		debugObject.add("leftside", this.leftside.createDebugObject(object));
		debugObject.add("rightside", this.rightside.createDebugObject(object));

		return debugObject;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setParentCommand(parent) {

		this.parent = parent;
		if(this.leftside != null) {	this.leftside.setParentCommand(parent); }
		if(this.rightside != null) {	this.rightside.setParentCommand(parent); }

	}

}
