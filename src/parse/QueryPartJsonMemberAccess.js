/**************************************************************************************************************
 * Part that specifies a member access of a Json Field.
 * Pipeline will process objects like this:
 * { "_source": "random",
 *   "key": "bla",
 *   "value": "42",
 *   multivalue: { "x": "22", y: "33"}
 * }
 *
 * To access 'x' the expression would be "multivalue.x".
 * The expression can have multiple levels like "multivalue.another.level.x".
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { QueryPart } from "./QueryPart.js";
import { QueryPartArray } from "./QueryPartArray.js";
import { QueryPartAssignment } from "./QueryPartAssignment.js";
import { QueryPartBinaryExpression } from "./QueryPartBinaryExpression.js";
import { QueryPartFunction } from "./QueryPartFunction.js";
import { QueryPartValue, QueryPartValueType } from "./QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { JsonArray, JsonNull, JsonObject, JsonPrimitive } from "../runtime/gson/Gson.js";

export class QueryPartJsonMemberAccess extends QueryPart {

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

		const clone = new QueryPartJsonMemberAccess(this.context, cloneLeft, cloneRight);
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

		if( !(leftside instanceof QueryPartJsonMemberAccess)
		) {
			this.leftside = leftside;
			this.rightside = rightside;
		}else {
			const memberAccess = leftside;
			this.leftside = memberAccess.leftside;
			this.rightside = new QueryPartJsonMemberAccess(context, memberAccess.rightside, rightside);
		}

	}

	/******************************************************************************************************
	 * Had to create this ugly workaround... don't ask, it made things work.
	 *
	 ******************************************************************************************************/
	static createMemberAccess(context, leftside, rightside) {

		//----------------------------------------
		// Handle Left is Assignment
		if(leftside instanceof QueryPartAssignment) {
			const assignmentPart = leftside;
			const assignmentLeftside = assignmentPart.getLeftSide();
			const assignmentRightside = assignmentPart.getRightSide();
			const memberAccessPart = QueryPartJsonMemberAccess.createMemberAccess(context, assignmentRightside, rightside);
			return new QueryPartAssignment(context, assignmentLeftside, memberAccessPart);
		}

		//----------------------------------------
		// Handle Left is Binary
		if(leftside instanceof QueryPartBinaryExpression) {
			const expression = leftside;
			const memberAccessPart = QueryPartJsonMemberAccess.createMemberAccess(context, expression.getRightSide(), rightside);
			return new QueryPartBinaryExpression(context, expression.getLeftSide(), expression.getOperatorType(), memberAccessPart);
		}

		//----------------------------------------
		// Any other case
		return new QueryPartJsonMemberAccess(context, leftside, rightside);

	}


	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	isLeftsideArrayPart() {
		return (this.leftside instanceof QueryPartArray);
	}

	/******************************************************************************************************
	 * If object is null, return the member expression as a string representation.
	 * If object is not null, determines and returns the value of the member based on the member expression.
	 *
	 * If rightside is anything else than a QueryPartJsonMemberAccess, the value returned by
	 * QueryPart.determineValue() will be used.
	 * If rightside is QueryPartJsonMemberAccess, the next level will be fetched recursively;
	 * @throws CFWQueryMemoryException
	 *
	 ******************************************************************************************************/
	determineValue(object) {

		if(object != null) {
			return this.getValueOfMember(object, object.getWrappedObject());
		}else {
			return this.getValueOfMember(null, null);
		}

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getValueOfMember(rootObject, currentElement) {

		//----------------------------------
		// Special Case: function()[0] : Return the value of the function
		// Will not apply to: object.function()[0]
		if(this.leftside instanceof QueryPartFunction
		&& (this.rightside instanceof QueryPartArray) ){
			const functionResult = this.leftside.determineValue(rootObject);
			const type = functionResult.type();

			if( ! (type === QueryPartValueType.JSON) ) {
				const array = (this.rightside);
				if(array.size() === 1 ) {
					const indexValue = array.getAsParts().get(0).determineValue(rootObject);
					if(indexValue.isNumberOrNumberString()) {
						return functionResult;
					}
				}
			}
		}

		//----------------------------------
		// All Other Cases
		return QueryPartValue.newFromJsonElement( this.accessMemberRecursively(rootObject, currentElement) );

	}

	/******************************************************************************************************
	 * Determines and returns the member based on this member expression.
	 *
	 * If rightside is anything else than a QueryPartJsonMemberAccess, the value returned by
	 * QueryPart.determineValue() will be used.
	 * If rightside is QueryPartJsonMemberAccess, the next level will be fetched recursively;
	 *
	 * To whomever dares to touch the code of this method: MAKE SURE TO THOUROUGHLY TEST THE CHANGES!
	 *
	 ******************************************************************************************************/
	accessMemberRecursively(object, currentElement) {

		//#############################################################################
		// Handle Leftside, resolve json member
		//#############################################################################

		let nextElement = null;

		// Local, in the Java original the member is changed permanently, so that all following
		// records got the function result of the first record
		let rightside = this.rightside;

		//--------------------------
		// Handle Function Call
		if(this.leftside instanceof QueryPartFunction){
			const functionResult = this.leftside.determineValue(object);
			const type = functionResult.type();

			if( (type === QueryPartValueType.JSON) ) {
				nextElement = functionResult.getAsJsonElement();
			}else {

				nextElement = currentElement;
				rightside = new QueryPartJsonMemberAccess(this.context, functionResult.determineValue(object), rightside);

			}
		}

		//--------------------------
		// Handle JsonMemberAccess
		else if(this.leftside instanceof QueryPartJsonMemberAccess){

			const accessExpression = this.leftside;
			nextElement = accessExpression.accessMemberRecursively(object, currentElement);
		}

		//--------------------------
		// Handle Null
		else if(object == null) {

			if(!(this.rightside instanceof QueryPartArray)) {
				return new JsonPrimitive(this.leftside+"."+this.rightside.determineValue(null));
			}else {
				return new JsonPrimitive(this.leftside+"."+this.rightside.determineValue(null));
			}
		}
		//--------------------------
		// Handle Not Null
		else if(currentElement != null) {

			//--------------------------
			// Handle JsonArray
			if(currentElement.isJsonArray() && (this.leftside instanceof QueryPartArray) ){

				const arrayExpression = this.leftside;
				nextElement = arrayExpression.getElementOfJsonArray(
					object, currentElement.getAsJsonArray()
				);
			}

			//--------------------------
			// JsonObject: access with object.fieldname
			else if(currentElement.isJsonObject() && !(this.leftside instanceof QueryPartArray) ) {

				const jsonObject = currentElement.getAsJsonObject();
				const memberName = (this.leftside).determineValue(object).getAsString();

				if(jsonObject.has(memberName)) {

					nextElement = jsonObject.get(memberName);
				}else {
					return JsonNull.INSTANCE;
				}

			}
			//--------------------------
			// JsonObject: access member with object.[fieldname]...
			else if(currentElement.isJsonObject() && (this.leftside instanceof QueryPartArray) ) {
				const partsArray = (this.leftside).getAsParts();
				nextElement = this.getMemberByFieldnameInArray(object, currentElement, partsArray);
			}

			//--------------------------
			// Use current if Leftside is null
			else if(this.leftside == null){
				nextElement = currentElement;
			}

			//--------------------------
			// Mighty Error Expression
			else {
				this.context.addMessage(MessageType.ERROR,"Could not access object member: "+this.leftside+"."+this.rightside);
			}
		}


		//#############################################################################
		// Handle Rightside, resolve value or next level
		//#############################################################################
		if(rightside instanceof QueryPartJsonMemberAccess) {
			return rightside.accessMemberRecursively(object, nextElement);
		}else {
			if(nextElement == null || nextElement.isJsonNull()){
				return null;
			}else {
				if(nextElement.isJsonArray() && (this.rightside instanceof QueryPartArray) ){
					const valueOfMember = (this.rightside).getElementOfJsonArray(
							object, nextElement.getAsJsonArray()
						);

					return valueOfMember;

				//--------------------------
				// JsonObject: access member with object.membername
				}else if(nextElement.isJsonObject() && !(this.rightside instanceof QueryPartArray) ) {
					const valueOfMember = nextElement.getAsJsonObject().get(this.rightside.determineValue(object).getAsString());
					return valueOfMember;
				}
				//--------------------------
				// JsonObject: access member with object.[fieldname]
				else if(nextElement.isJsonObject() && (this.rightside instanceof QueryPartArray) ) {
					const partsArray = (this.rightside).getAsParts();
					return this.getMemberByFieldnameInArray(object, nextElement, partsArray);

				}

			}
		}

		//maybe change or add warning?
		return null;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getMemberByFieldnameInArray(rootObject, theElement, partsArray) {
		const jsonObject = theElement.getAsJsonObject();

		if(partsArray.isEmpty()) {
			return JsonNull.INSTANCE;
		}else {
			const memberNamePart = partsArray.get(0);

			if(memberNamePart instanceof QueryPartValue) {

				const memberNameValue = (memberNamePart).convertFieldnameToFieldvalue(rootObject);
				const memberName = memberNameValue.getAsString();

				if(memberName != null && jsonObject.has(memberName)) {
					theElement = jsonObject.get(memberName);
					return theElement;
				}else {
					return JsonNull.INSTANCE;
				}
			}else {
				return JsonNull.INSTANCE;
			}


		}
	}


	/******************************************************************************************************
	 * Determines the member based on this member expression and sets the specified value.
	 *
	 *
	 ******************************************************************************************************/
	setValueOfMember(object, valueToSet) {
		return this.setValueRecursively(object, object.getWrappedObject(), valueToSet);
	}

	/******************************************************************************************************
	 * Determines the member based on this member expression and sets the specified value.
	 *
	 *
	 ******************************************************************************************************/
	setValueRecursively(object, currentElement, valueToSet) {

		//======================================================
		// Handle Leftside, resolve json member
		//======================================================

		let nextElement = null;

		//--------------------------
		// Handle Functions
		if(this.leftside instanceof QueryPartFunction){
			const value = this.leftside.determineValue(object);
			if(value.isJson()) {
				nextElement = value.getAsJsonElement();
			}

		}else if(this.leftside instanceof QueryPartJsonMemberAccess){
			//--------------------------
			// Handle JsonMemberAccess
			nextElement = (this.leftside).accessMemberRecursively(object, currentElement);


		}
		else if(currentElement.isJsonArray() && (this.leftside instanceof QueryPartArray) ){
			//--------------------------
			// Handle JsonArray
			const arrayExpression = this.leftside;
			nextElement = arrayExpression.getElementOfJsonArray(
					object, currentElement.getAsJsonArray()
			);

			//---------------------------
			//Create if not exists
			if(nextElement == null || nextElement.isJsonNull()) {
				nextElement = this.createNextElementInHierarchy();
				currentElement.getAsJsonArray().add(nextElement);
			}

		}

		else if(currentElement.isJsonObject() && !(this.leftside instanceof QueryPartArray) ) {
			//--------------------------
			// Handle JsonObject
			const jsonObject = currentElement.getAsJsonObject();
			const memberName = (this.leftside).getAsString();

			if(jsonObject.has(memberName)) {
				nextElement = jsonObject.get(memberName);
			}else {
				//---------------------------
				//Create if not exists
				nextElement = this.createNextElementInHierarchy();
				jsonObject.add(memberName, nextElement);

			}

		}

		//--------------------------
		// Use current if Leftside is null
		else if(this.leftside == null){
			nextElement = currentElement;
		}

		//--------------------------
		// Mighty Error Expression
		else {
			CFW.Messages.addWarningMessage("Could not access object member: "+this.leftside+"."+this.rightside);
		}

		//======================================================
		// Handle Rightside, set value or next level
		//======================================================
		if(this.rightside instanceof QueryPartJsonMemberAccess) {
			return (this.rightside).setValueRecursively(object, nextElement, valueToSet);
		}else {
			if(nextElement == null || nextElement.isJsonNull()){
				return false;
			}else {
				if(nextElement.isJsonArray() && (this.rightside instanceof QueryPartArray) ){
					const arrayPart = this.rightside;

					if(arrayPart.isIndex(object)) {
						const index = arrayPart.getIndex(object);
						const array = nextElement.getAsJsonArray();
						if(array.size() > 0 && index < array.size()) {
							array.set(index, valueToSet);
						}else {
							array.add(valueToSet);
						}
						return true;
					}else {
						this.context.addMessage(MessageType.WARNING, "Unrecognized value for index: '"+arrayPart.determineValue(object)+"'");
						return false;
					}

				}else if(nextElement.isJsonObject() && !(this.rightside instanceof QueryPartArray) ) {
					const newMemberName = this.rightside.determineValue(object).getAsString();
					nextElement.getAsJsonObject()
						.add(newMemberName, valueToSet);
					return true;
				}
			}

		}

		return false;
	}

	/******************************************************************************************************
	 * Internal method for creating structure for setValueRecursively.
	 *
	 ******************************************************************************************************/
	createNextElementInHierarchy() {
		let nextElement;
		if( (this.rightside instanceof QueryPartArray)
		|| (
				this.rightside instanceof QueryPartJsonMemberAccess
				&& (this.rightside).isLeftsideArrayPart()
			)
		) {
			nextElement = new JsonArray();
		}else{
			nextElement = new JsonObject();
		}
		return nextElement;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createDebugObject(object) {

		const debugObject = new JsonObject();

		debugObject.addProperty(QueryPart.FIELD_PARTTYPE, "JsonMemberAccess");
		debugObject.add("leftside", this.leftside.createDebugObject(object));
		debugObject.add("rightside", this.rightside.createDebugObject(object));

		// use clones to avoid potential issues caused by changing states
		debugObject.add("leftEvaluated", this.leftside.clone().determineValue(object).getAsJsonElement());
		debugObject.add("rightEvaluated", this.rightside.clone().determineValue(object).getAsJsonElement());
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
