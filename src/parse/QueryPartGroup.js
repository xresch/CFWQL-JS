/**************************************************************************************************************
 * QueryPart that will hold the following expressions:
 *  - A List of Binary expressions. AND is implicitly added between expressions if multiple expressions
 *  	are given:
 *    (someValue != anotherValue [implicit AND] ( myfield == "value"  myNumber < 22 ...) [implicit AND] a < b )
 *
 *  - An array of various parts, will result in an array when evaluated
 *  	-
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryTokenType } from "./CFWQueryToken.js";
import { LeftRightEvaluatable } from "./LeftRightEvaluatable.js";
import { QueryPart } from "./QueryPart.js";
import { QueryPartArray } from "./QueryPartArray.js";
import { QueryPartBinaryExpression } from "./QueryPartBinaryExpression.js";
import { QueryPartValue } from "./QueryPartValue.js";
import { JsonArray, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class QueryPartGroup extends QueryPart /* implements LeftRightEvaluatable */ {

	context = null;
	partsGroup = null;
	jsonArray = null;
	//private ArrayList<String> stringArray = null;

	//holds index if this array is a index access expression(e.g. [1])

	/******************************************************************************************************
	 * Creates a clone of the QueryPart.
	 *
	 ******************************************************************************************************/
	clone() {

		const clonedParts = new ArrayList();
		for(const part of this.partsGroup) {
			clonedParts.add(part.clone());
		}

		const clone = new QueryPartGroup(this.context);
		clone.partsGroup = clonedParts;
		clone.parent = this.parent;

		return clone;
	}

//	/******************************************************************************************************
//	 *
//	 ******************************************************************************************************/
//	public QueryPartGroup(CFWQueryContext context, QueryPart initialPart) {
//		this(context);
//		partsGroup.add(initialPart);
//	}
//

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	constructor(context, parts = []) {
		super();
		this.context = context;
		this.partsGroup = new ArrayList();
		for(const part of parts) {
			this.add(part);
		}
	}

	/******************************************************************************************************
	 * Returns the number of elements in the group.
	 *
	 ******************************************************************************************************/
	size() {
		return this.partsGroup.size();

	}

	/******************************************************************************************************
	 * Returns true if the QueryPart evaluates to boolean.
	 *
	 ******************************************************************************************************/
	static partEvaluatesToBoolean(part) {
		return (
				part instanceof QueryPartBinaryExpression
				||  part instanceof QueryPartGroup
				||  (
						part instanceof QueryPartValue
						&& (part).isBoolOrBoolString()
					)
				);
	}
	/******************************************************************************************************
	 * Adds a query part. If the query part is a QueryPartArray, the parts in that array are merged into
	 * this array.
	 *
	 ******************************************************************************************************/
	add(part) {

		if(QueryPartGroup.partEvaluatesToBoolean(part)) {

			if(this.partsGroup.size() === 1) {
				//---------------------------------------
				// Merge together if all are Binary Expressions
				const existingPart = this.partsGroup.get(0);
				if(QueryPartGroup.partEvaluatesToBoolean(existingPart)) {
					this.partsGroup.clear();
					this.partsGroup.add(
						new QueryPartBinaryExpression(
							this.context
						  , existingPart
						  , CFWQueryTokenType.OPERATOR_AND
						  , part)
					);
					return this;
				}
			}
		}else {
			if(part instanceof QueryPartArray) {
				const array = part;
				if(!array.isEmbracedArray()) {
					//unwrap arrays
					this.partsGroup.addAll(array.getQueryPartsArray());
					return this;
				}
			}
		}

		// Just add if nothing of above has matched
		this.partsGroup.add(part);

		return this;
	}

	/******************************************************************************************************
	 * Returns the values as QueryPartValue of type JSON containing a JsonArray
	 *
	 ******************************************************************************************************/
	determineValue(object) {

		if(this.partsGroup.size() === 1) {
			//---------------------------------------
			// Evaluate as Binary
			const singlePart = this.partsGroup.get(0);
			//if(partEvaluatesToBoolean(singlePart)) {
				return singlePart.determineValue(object);
			//}

		}

		//Return evaluated array by default
		const array = this.getAsJsonArray(object, true);
		return QueryPartValue.newJson(array);

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	evaluateLeftRightValues(leftObject, rightObject) {

		if(this.partsGroup.size() === 1) {
			//---------------------------------------
			// Evaluate as Binary
			const singlePart = this.partsGroup.get(0);
			if( singlePart instanceof LeftRightEvaluatable ) {
				return (singlePart).evaluateLeftRightValues(leftObject, rightObject);
			}else {
				throw new ParseException("Group can only contain a binary expression.", this.position());
			}


		}else {
			throw new ParseException("Group can only contain a binary expression.", this.position());
		}

	}


	/******************************************************************************************************
	 * Returns the values as JsonArray.
	 * @param getFromCache TODO
	 *
	 ******************************************************************************************************/
	getAsJsonArray(object, getFromCache) {

		//cache instance
		if(!getFromCache || this.jsonArray == null) {
			this.jsonArray = new JsonArray();

			for(const part of this.partsGroup) {
				if(part != null) {
					this.jsonArray.add(part.determineValue(object).getAsJsonElement());
				}
			}
		}
		return this.jsonArray;
	}

	/******************************************************************************************************
	 * Returns the values as JsonArray.
	 *
	 ******************************************************************************************************/
//	public ArrayList<String> getAsStringArray(EnhancedJsonObject object, boolean getFromCache) {
//
//		//cache instance
//		if(!getFromCache || stringArray == null) {
//			stringArray = new ArrayList<>();
//
//			for(QueryPart part : partsGroup) {
//				if(part != null) {
//					stringArray.add(part.determineValue(object).getAsString());
//				}
//			}
//		}
//		return stringArray;
//	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getQueryPartsArray() {
		return this.partsGroup;
	}


	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createDebugObject(object) {

		const debugObject = new JsonObject();

		debugObject.addProperty(QueryPart.FIELD_PARTTYPE, "Group");

		let i = 0;
		for(const part of this.partsGroup) {
			if(part != null) {
				debugObject.add("Element["+i+"]", part.createDebugObject(object));
			}else {
				debugObject.add("Element["+i+"]", null);
			}
			i++;
		}

		return debugObject;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setParentCommand(parent) {

		this.parent = parent;

		for(const part of this.partsGroup) {
			if(part != null) { part.setParentCommand(parent); }
		}

	}

}
