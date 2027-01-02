/**************************************************************************************************************
 * QueryPart that will hold the following expressions:
 *  - Comma Separated List of QueryParts, e.g: itemA, 42, function(bla)
 *  - Array of QueryParts, e.g: [itemX, 8008, random(2,3)]
 *  - Array Access Index e.g: [1]
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JavaUtils } from "../runtime/java/JavaUtils.js";
import { QueryPart } from "./QueryPart.js";
import { QueryPartBinaryExpression } from "./QueryPartBinaryExpression.js";
import { QueryPartFunction } from "./QueryPartFunction.js";
import { QueryPartGroup } from "./QueryPartGroup.js";
import { QueryPartValue } from "./QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonArray, JsonNull, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class QueryPartArray extends QueryPart {

	static logger = CFWLog.getLogger(QueryPartArray.name);

	partsArray = null;
	cachedJsonArray = null;
	cachedStringArray = null;

	//holds index if this array is a index access expression(e.g. [1])
	arrayIndex = null;
	_isIndex = null;

	// true if the array was embraced with square braces
	// Used in add()-method to determine whether the array should be unwrapped when added
	embracedArray = false;

	context = null;

	/******************************************************************************************************
	 * Creates a clone of the QueryPart.
	 *
	 ******************************************************************************************************/
	clone() {

		const clonedParts = new ArrayList();
		for(const part of this.partsArray) {
			clonedParts.add(part.clone());
		}

		const clone = new QueryPartArray(this.context, clonedParts);

		clone.arrayIndex = this.arrayIndex;
		clone.embracedArray = this.embracedArray;
		clone.parent = this.parent;
		// clone.cachedJsonArray = null; // can be ignored
		// clone.cachedStringArray = null; // can be ignored

		return clone;
	}

	/******************************************************************************************************
	 *
	 * @param parts one of the following: nothing, an ArrayList of QueryParts, any number of QueryParts or a
	 *        number to create an index expression.
	 ******************************************************************************************************/
	constructor(context, ...parts) {
		super();
		this.context = context;
		this.partsArray = new ArrayList();

		if(parts.length === 1 && parts[0] instanceof ArrayList) {
			this.partsArray = parts[0];
		}else if(parts.length === 1 && typeof parts[0] === "number") {
			this.add(QueryPartValue.newNumber(parts[0]));
		}else {
			for(const part of parts) {
				this.add(part);
			}
		}
	}

	/******************************************************************************************************
	 * Adds a query part. If the query part is a QueryPartArray, the parts in that array are merged into
	 * this array.
	 *
	 ******************************************************************************************************/
	add(part) {

		if( !(part instanceof QueryPartArray)) {
			this.partsArray.add(part);
		}else {
			const array = part;
			if(array.isEmbracedArray()) {
				this.partsArray.add(part);
			}else {
				//unwrap arrays
				this.partsArray.addAll(array.getQueryPartsArray());
			}
		}
		return this;
	}

	/******************************************************************************************************
	 * Returns the values as QueryPartValue of type JSON containing a JsonArray
	 *
	 ******************************************************************************************************/
	determineValue(object) {

		// cannot cache here, even if it would be nice
		const array = this.getAsJsonArray(object, false);

		return QueryPartValue.newJson(array);
	}


	/******************************************************************************************************
	 * Returns a copy of the parts as added to the Array, nothing will be evaluated.
	 *
	 ******************************************************************************************************/
	getAsParts() {

		const partsArrayClone = new ArrayList();
		partsArrayClone.addAll(this.partsArray);

		return partsArrayClone;
	}

	/******************************************************************************************************
	 * Returns the values as JsonArray.
	 * @param getFromCache TODO
	 *
	 ******************************************************************************************************/
	getAsJsonArray(object, getFromCache) {

		//cache instance
		if(!getFromCache || this.cachedJsonArray == null) {
			this.cachedJsonArray = new JsonArray();

			for(const part of this.partsArray) {
				if(part != null) {
					const value = part.determineValue(object);
					if(value != null) {
						this.cachedJsonArray.add(value.getAsJsonElement());
					}else {
						this.cachedJsonArray.add(JsonNull.INSTANCE);
					}
				}
			}
		}
		return this.cachedJsonArray;
	}

	/******************************************************************************************************
	 * Returns the values as JsonArray.
	 *
	 ******************************************************************************************************/
	getAsStringArray(object, getFromCache) {

		//cache instance
		if(!getFromCache || this.cachedStringArray == null) {
			this.cachedStringArray = new ArrayList();

			for(const part of this.partsArray) {
				if(part != null) {

					this.cachedStringArray.add(part.determineValue(object).getAsString());
				}
			}
		}
		return this.cachedStringArray;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getQueryPartsArray() {
		return this.partsArray;
	}

	/******************************************************************************************************
	 * Returns the size of the array.
	 *
	 ******************************************************************************************************/
	size() {
		return this.partsArray.size();
	}

	/******************************************************************************************************
	 * Returns the values as QueryPartValue of type JSON containing a JsonArray
	 *
	 ******************************************************************************************************/
	isIndex(object) {

		if(this._isIndex != null) { return this._isIndex; }

		if(this.partsArray.size() === 1) {

			// Assume is an index if the part is probably evaluating to a number
			const part = this.partsArray.get(0);
			if(part instanceof QueryPartBinaryExpression
			|| part instanceof QueryPartFunction
			|| part instanceof QueryPartGroup
			) {
				return this._isIndex = true;
			}

			const value = this.partsArray.get(0).determineValue(object);
			if((value.isNumber() && value.isInteger()) ) {
				this.arrayIndex = value.getAsInteger();
				return this._isIndex = true;
			}

		}

		return this._isIndex = false;
	}

	/******************************************************************************************************
	 * isIndex() has to be called first before this method will return a correct result.
	 *
	 ******************************************************************************************************/
	getIndex(object) {
		return this.partsArray.get(0).determineValue(object).getAsInteger();
	}

	/******************************************************************************************************
	 * Set to true if the array was embraced with square braces.
	 * Returns true if the array was embraced with square braces, when called without a parameter.
	 *
	 ******************************************************************************************************/
	isEmbracedArray(enclosedArray) {
		if(enclosedArray === undefined) { return this.embracedArray; }

		this.embracedArray = enclosedArray;
		return this;
	}

	/******************************************************************************************************
	 * Returns the element in the array represented by the index of this QueryPartArray.
	 * Returns a JsonNull object if not resolvable.
	 * @param object TODO
	 *
	 ******************************************************************************************************/
	getElementOfJsonArray(object, array) {

		if(this.isIndex(object)) {
			const index = JavaUtils.unbox(this.getIndex(object));
			if(index < array.size()) {
				return array.get(index);
			}else {
				// Do not make exception logs as it might create huge amount of logs
				CFW.Messages.addWarningMessage("QueryPartArray: Array index out of bounds.");
			}
		}else {
			// Do not make exception logs as it might create huge amount of logs
			CFW.Messages.addWarningMessage("QueryPartArray: Array Expression is not an index.");
		}

		return JsonNull.INSTANCE;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createDebugObject(object) {

		const debugObject = new JsonObject();

		debugObject.addProperty(QueryPart.FIELD_PARTTYPE, "Array");

		let i = 0;
		for(const part of this.partsArray) {
			debugObject.add("Element["+i+"]", part.createDebugObject(object));
			i++;
		}

		return debugObject;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setParentCommand(parent) {

		this.parent = parent;

		for(const part of this.partsArray) {
			if(part != null) { part.setParentCommand(parent); }
		}

	}


}
