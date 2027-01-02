/**************************************************************************************************************
 * QueryPart that will hold a single value: a text, number, boolean, object, array or null.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { QueryPart } from "./QueryPart.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonArray, JsonNull, JsonObject, JsonPrimitive } from "../runtime/gson/Gson.js";
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { JavaEnum } from "../runtime/java/JavaEnum.js";
import { Integer, JavaBoolean } from "../runtime/java/JavaNumbers.js";
import { JavaUtils, NumberUtils, Objects, Strings } from "../runtime/java/JavaUtils.js";

/******************************************************************************************************
 *
 ******************************************************************************************************/
export class QueryPartValueType extends JavaEnum {
	  static NUMBER = new QueryPartValueType("NUMBER", 0);
	 static STRING = new QueryPartValueType("STRING", 1);
	 static BOOLEAN = new QueryPartValueType("BOOLEAN", 2);
	 static JSON = new QueryPartValueType("JSON", 3);
	 static NULL = new QueryPartValueType("NULL", 4);
}

export class QueryPartValue extends QueryPart /* implements Comparable<QueryPartValue> */ {

	_type = null;
	value = null;

	// set to true to NOT convert strings that are fieldnames to the value of the field
	_isLiteral = false;


	/******************************************************************************************************
	 * Creates a clone of the QueryPart.
	 *
	 ******************************************************************************************************/
	clone() {
		return this.getAsClone();
	}

	/******************************************************************************************************
	 * Private Constructor to enforce correct types.
	 *
	 ******************************************************************************************************/
	constructor(type, value) {
		super();
		this.value = value;
		if(value != null) {
			this._type = type;
		}else {
			this._type = QueryPartValueType.NULL;
		}
	}

	/******************************************************************************************************
	 *
	 * @param value a number, a BigDecimal or another number object
	 ******************************************************************************************************/
	static newNumber(value) {
		if(value == null) { return QueryPartValue.newNull(); }

		// always use BigDecimal to improve performance of getAsBigDecimal()
		if(typeof value === "number") {
			value = new BigDecimal(value);
		}
		return new QueryPartValue(QueryPartValueType.NUMBER, value);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static newString(value) {
		if(value == null) { return QueryPartValue.newNull(); }
		return new QueryPartValue(QueryPartValueType.STRING,value);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static newNull() {
		return new QueryPartValue(QueryPartValueType.NULL, null);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static newBoolean(value) {
		if(value == null) { return QueryPartValue.newNull(); }
		return new QueryPartValue(QueryPartValueType.BOOLEAN, value);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static newJson(value) {
		if(value == null) { return QueryPartValue.newNull(); }
		return new QueryPartValue(QueryPartValueType.JSON, value);
	}

	/******************************************************************************************************
	 * Creates a new QueryPart based on the type of the JsonElement
	 ******************************************************************************************************/
	static newFromJsonElement(value) {

		if(value == null || value.isJsonNull()) {
			return QueryPartValue.newNull();
		}

		if(value.isJsonPrimitive()) {
			const primitive = value.getAsJsonPrimitive();

			if(primitive.isNumber()) {		return QueryPartValue.newNumber(value.getAsBigDecimal()); }
			if(primitive.isString()) {		return QueryPartValue.newString(value.getAsString()); }
			if(primitive.isBoolean()) {		return QueryPartValue.newBoolean(value.getAsBoolean()); }
		}

		return QueryPartValue.newJson(value);

	}

	/******************************************************************************************************
	 * Creates a new QueryPart based on the type of the JsonElement
	 ******************************************************************************************************/
	static newFromStringArray(array) {

		const newArray = new JsonArray();

		for(const current of array) {
			newArray.add(current);
		}

		return QueryPartValue.newJson(newArray);

	}
	/******************************************************************************************************
	 * Adds this value to the given object.
	 *
	 * @param object an EnhancedJsonObject or a JsonObject
	 ******************************************************************************************************/
	addToJsonObject(propertyName, object) {

		if(object == null) {
			return;
		}

		if(object instanceof EnhancedJsonObject) {
			object = object.getWrappedObject();
		}

		switch(this._type) {
			case QueryPartValueType.STRING: 	object.addProperty(propertyName, this.value);
							break;

			case QueryPartValueType.NUMBER:	object.addProperty(propertyName, this.value);
							break;

			case QueryPartValueType.BOOLEAN:	object.addProperty(propertyName, this.value);
							break;

			case QueryPartValueType.JSON:		object.add(propertyName, this.value);
							break;

			case QueryPartValueType.NULL:		object.add(propertyName, JsonNull.INSTANCE);
							break;

		default:
			break;

		}


	}

	/******************************************************************************************************
	 * From QueryPart, returns this instance if it is a value.
	 ******************************************************************************************************/
	determineValue(object) {
		return this;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	type() {
		return this._type;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	isOfType(type) {
		return this._type === type;
	}


	/******************************************************************************************************
	 * If the value is null, change it to a number of value zero.
	 ******************************************************************************************************/
	nullToZero() {
		if(this.value == null) {
			this.value = 0;
			this._type = QueryPartValueType.NUMBER;
		}
	}

	/******************************************************************************************************
	 * Check if the value is null
	 ******************************************************************************************************/
	isNull() {
		return this.value == null;
	}

	/******************************************************************************************************
	 * Check if the value is null
	 ******************************************************************************************************/
	isNullOrEmptyString() {
		return (
			this.value == null
			|| (this._type === QueryPartValueType.STRING
				&& Strings.isNullOrEmpty(this.value)
			)
		);
	}

	/******************************************************************************************************
	 * Check if the value is of type boolean
	 ******************************************************************************************************/
	isBoolean() {
		return this._type === QueryPartValueType.BOOLEAN;
	}

	/******************************************************************************************************
	 * Check if the value is string representation of a boolean.
	 ******************************************************************************************************/
	isBooleanString() {

		if(this._type === QueryPartValueType.STRING) {
			const value = this.getAsString().trim().toLowerCase();
			return  (value === "true") || (value === "false")   ;
		}

		return false;
	}

	/******************************************************************************************************
	 * Check if the value is string representation of a boolean.
	 ******************************************************************************************************/
	isBoolOrBoolString() {

		return this.isBoolean() || this.isBooleanString();
	}

	/******************************************************************************************************
	 * Check if the value is a number
	 ******************************************************************************************************/
	isNumber() {
		return this._type === QueryPartValueType.NUMBER;
	}


	/******************************************************************************************************
	 * Check if the value is a number
	 ******************************************************************************************************/
	isNumberString() {
		if(this._type === QueryPartValueType.STRING) {
			const value = this.getAsString().trim();

			return NumberUtils.isParsable(value);

		}

		return false;

	}

	/******************************************************************************************************
	 * Check if the value is a number or a number string
	 ******************************************************************************************************/
	isNumberOrNumberString() {

		return this.isNumber() || this.isNumberString();
	}


	/******************************************************************************************************
	 * Check if the value is an Integer
	 ******************************************************************************************************/
	isInteger() {

		let isItReally = false;

		switch(this._type) {
			case QueryPartValueType.NUMBER:
				const number = this.getAsNumber();
				const doubleValue = JavaUtils.doubleValue(number);

				if(Math.floor(doubleValue) === doubleValue) {

					isItReally = true;
				};
				break;

			case QueryPartValueType.STRING:
				try {
					Integer.parseInt(this.value);
					isItReally = true;
				}catch(e) {
					isItReally = false;
				}
				break;

			default:		isItReally = false;

		}
		return isItReally;
	}

	/******************************************************************************************************
	 * Check if the value is of type String
	 ******************************************************************************************************/
	isString() {
		return this._type === QueryPartValueType.STRING;
	}

	/******************************************************************************************************
	 * Check if the value is of type JSON
	 ******************************************************************************************************/
	isJson() {
		return this._type === QueryPartValueType.JSON;
	}

	/******************************************************************************************************
	 * Check if the value is a JSON Array
	 ******************************************************************************************************/
	isJsonArray() {
		return this._type === QueryPartValueType.JSON && (this.value).isJsonArray();
	}

	/******************************************************************************************************
	 * Check if the value is a JSON Object
	 ******************************************************************************************************/
	isJsonObject() {
		return this._type === QueryPartValueType.JSON && (this.value).isJsonObject();
	}

	/******************************************************************************************************
	 * Check if the value is literal, or set it when called with a parameter.
	 * You might want to make a clone to make sure nothing breaks with the getAsClone() method.
	 ******************************************************************************************************/
	isLiteral(value) {
		if(value === undefined) { return this._isLiteral; }

		this._isLiteral = value;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getValue() {
		return this.value;
	}


	/******************************************************************************************************
	 * Returns this value as a number.
	 * Booleans will be returned as 0 for false and 1 for true.
	 * Strings will be parsed to BigDecimal. If it is not parsable, it will return null.
	 * for JsonElements getBigDecimal will be called.
	 * This function might throw runtime exceptions for parsing or if json element is not a number.
	 * It is highly recommended to always call one of the isNumber()-methods before calling this method.
	 ******************************************************************************************************/
	getAsNumber() {

		switch(this._type) {
			case QueryPartValueType.NUMBER:	return (this.value);

			case QueryPartValueType.BOOLEAN: 	return (this.value)  ? 1 : 0;

			case QueryPartValueType.STRING:	if(this.isNumberString()) {
								return new BigDecimal(this.value);
							}else {
								return null;
							}

			case QueryPartValueType.JSON:		return (this.value).getAsBigDecimal();

			default:		return null;

		}

	}

	/******************************************************************************************************
	 * It is recommended to use isInteger() first to make sure number value is really a Integer.
	 ******************************************************************************************************/
	getAsInteger() {

		const number = this.getAsNumber();

		if(number == null) return null;

		return JavaUtils.intValue(number);

	}


	/******************************************************************************************************
	 * It is recommended to use isNumber()/isNumberString() first to make
	 * sure number value is really a Number.
	 ******************************************************************************************************/
	getAsFloat() {

		const number = this.getAsNumber();

		if(number == null) return null;

		return JavaUtils.floatValue(number);

	}

	/******************************************************************************************************
	 * It is recommended to use isNumber()/isNumberString() first to make
	 * sure number value is really a Number.
	 ******************************************************************************************************/
	getAsLong() {

		const number = this.getAsNumber();

		if(number == null) return null;

		return JavaUtils.longValue(number);

	}

	/******************************************************************************************************
	 * It is recommended to use isNumber()/isNumberString() first to make
	 * sure number value is really a Number.
	 ******************************************************************************************************/
	getAsDouble() {

		const number = this.getAsNumber();

		if(number == null) return null;

		return JavaUtils.doubleValue(number);

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getAsBigDecimal() {

		//--------------------------------
		// Most numbers are be stored as BigDecimal
		// to improve performance of this method
		if(this.value instanceof BigDecimal) {
			return this.value;
		}

		//--------------------------------
		// Handle Number Strings
		if(this.isNumberString()) {
			return new BigDecimal(this.getAsString());
		}

		//--------------------------------
		// Any Other Value
		const number = this.getAsNumber();
		if(number == null) return null;

		// this check is needed for proper conversion to string values
		if(number instanceof BigDecimal){
			return number;
		}

		return new BigDecimal(JavaUtils.doubleValue(number));

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getAsBoolean() {

		switch(this._type) {

			case QueryPartValueType.BOOLEAN: 	return (this.value);

			case QueryPartValueType.NUMBER:	return ( JavaUtils.floatValue((this.value)) === 0) ? false : true;

			case QueryPartValueType.STRING:	return JavaBoolean.parseBoolean(this.value);

			case QueryPartValueType.NULL:		return false;

			case QueryPartValueType.JSON:
				const element = this.value;
				if(element.isJsonPrimitive()) {
					if(element.getAsJsonPrimitive().isBoolean()) {
						return element.getAsBoolean();
					}else {
						return false;
					}
				}else {
					return false;
				}

			default:		return false;

		}

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getAsJsonElement() {

		switch(this._type) {
			case QueryPartValueType.JSON:		return (this.value);

			case QueryPartValueType.NUMBER:	return new JsonPrimitive(this.value);

			case QueryPartValueType.BOOLEAN: 	return new JsonPrimitive(this.value);

			case QueryPartValueType.STRING:	return new JsonPrimitive(this.value);

			case QueryPartValueType.NULL:	return JsonNull.INSTANCE;

			default:	return JsonNull.INSTANCE;

		}
	}

	/******************************************************************************************************
	 * Converts the value into a JsonObject if not already a json object.
	 * If value is converted, resulting object contains two fields: type and value.
	 * Use getAsJsonElement for not having conversion.
	 ******************************************************************************************************/
	getAsJsonObject() {
		let object = new JsonObject();
		switch(this._type) {
			case QueryPartValueType.JSON:		const element = (this.value);
							if(element.isJsonObject()) {
								object = element.getAsJsonObject();
							}else if(element.isJsonArray()) {

								object.addProperty("type", "array");
								object.add("value", element);
							}else {
								//this code should never be reached
								object.add("type", JsonNull.INSTANCE);
								object.add("value", element);
							}
							break;

			case QueryPartValueType.NUMBER:	object.addProperty("type", "number");
							object.addProperty("value", this.value);
							break;

			case QueryPartValueType.BOOLEAN:	object.addProperty("type", "boolean");
							object.addProperty("value", this.value);
							break;

			case QueryPartValueType.STRING:	object.addProperty("type", "string");
							object.addProperty("value", this.value);
							break;

			case QueryPartValueType.NULL:		object.addProperty("type", "null");
							object.add("value", JsonNull.INSTANCE);
							break;

			default:		object.addProperty("type", "null");
							object.add("value", JsonNull.INSTANCE);
							break;
		}

		return object;
	}

	/******************************************************************************************************
	 * Takes the value of this QueryPartValue and wraps it into an array.
	 * @return the same object if it is already an array, new array if it is of another type
	 ******************************************************************************************************/
	convertToArray() {

		if(this.isJsonArray()) {
			return this;
		}

		return QueryPartValue.newFromJsonElement(
				this.getAsJsonArray()
			);
	}
	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getAsJsonArray() {
		let array;

		switch(this._type) {
			case QueryPartValueType.JSON:		if(this.isJsonArray()) {
								return (this.value).getAsJsonArray();
							}else {
								array = new JsonArray();
				 				array.add(this.value);
								return array;
							}

			case QueryPartValueType.NUMBER:	array = new JsonArray();
			 				array.add(this.value);
							return array;

			case QueryPartValueType.BOOLEAN: 	array = new JsonArray();
							array.add(this.value);
							return array;

			case QueryPartValueType.STRING:	array = new JsonArray();
							array.add(this.value);
							return array;

			default:		return new JsonArray();

		}

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getAsStringArray() {
		 return CFW.JSON.jsonToStringArrayList(
				 this.getAsJsonArray()
			);
	}

	/******************************************************************************************************
	 * Creates a clone of this QueryPartValue.
	 ******************************************************************************************************/
	getAsClone() {

		switch(this._type) {
			case QueryPartValueType.NULL:		return QueryPartValue.newNull();

			case QueryPartValueType.JSON:		return QueryPartValue.newJson( (this.value).deepCopy());

			case QueryPartValueType.NUMBER:	const myDouble = JavaUtils.doubleValue((this.value));
							return QueryPartValue.newNumber(myDouble);

			case QueryPartValueType.BOOLEAN: 	const boolClone = this.value;
							return QueryPartValue.newBoolean(boolClone);

			case QueryPartValueType.STRING:	const stringClone = (this.value)+"";
							return QueryPartValue.newString(stringClone);

			default:		return QueryPartValue.newNull();

		}

	}

	/******************************************************************************************************
	 * Returns a string representation of this value, except if the value is null.
	 ******************************************************************************************************/
	getAsString() {
		if(this.value == null) return null;

		// convert numbers to string without scientific notation
		if(this._type === QueryPartValueType.NUMBER) {
			return this.getAsBigDecimal().stripTrailingZeros().toPlainString();
		}

		return this.value.toString();
	}
	/******************************************************************************************************
	 * Checks if the value of this part is a fieldname of the object and returns the value of the field.
	 * If false returns this QueryPart unchanged.
	 *
	 ******************************************************************************************************/
	convertFieldnameToFieldvalue(object) {

		if(this.value == null || object == null) return this;

		if(this.isString() && !this.isLiteral()){

			const potentialFieldname = this.getAsString();
			if(object.has(potentialFieldname)) {
				return QueryPartValue.newFromJsonElement(object.get(potentialFieldname));
			}
		}

		return this;
	}

	/***********************************************************************************************
	 * Checks if the JsonElement is equals to this value.
	 * Ignores type safety as follows:
	 * <ul>
	 * 		<li>If this is of type boolean, compare to strings while ignoring case. Compare to numbers while 0 is false and everything else is true.</li>
	 * 		<li>If this is string, compare to the string representations of booleans(case insensitive) and numbers </li>
	 * 		<li>if this is a number, compare to strings by converting the number to a string. Compare to booleans with 0 as false and true everything else. </li>
	 * 		<li>If this is null, compare to strings and only return true if string is exactly "null" </li>
	 * </ul>
	 ***********************************************************************************************/
	equalsElement(element) {

		switch(this.type()) {
			case QueryPartValueType.BOOLEAN:
				if(element.isJsonPrimitive()) {
					const primitive = element.getAsJsonPrimitive();
					if(primitive.isBoolean()) {
						if(primitive.getAsBoolean() === this.getAsBoolean()) {
							return true;
						}
					}else if(primitive.isString() || primitive.isNumber()) {
						if(JavaUtils.equalsIgnoreCase(primitive.getAsString(), this.getAsString()) ) {
							return true;
						}
					}
				}
				break;

			case QueryPartValueType.NUMBER:
				if(element.isJsonPrimitive()) {
					const primitive = element.getAsJsonPrimitive();
					if(primitive.isNumber()) {
						if(JavaUtils.doubleValue(primitive.getAsNumber()) === JavaUtils.doubleValue(this.getAsNumber())) {
							return true;
						}
					}else if(primitive.isString() || primitive.isBoolean()) {
						if((primitive.getAsString() === this.getAsString()) ) {
							return true;
						}
					}
				}
				break;


			case QueryPartValueType.STRING:
				if(element.isJsonPrimitive()) {
					const primitive = element.getAsJsonPrimitive();
					if(primitive.isString()) {
						if((primitive.getAsString() === this.getAsString()) ) {
							return true;
						}
					}else if(primitive.isBoolean()) {
						if(JavaUtils.equalsIgnoreCase(this.getAsString(), primitive.getAsBoolean()+"") ) {
							return true;
						}
					}else if(primitive.isNumber()) {
						if((this.getAsString() === primitive.getAsNumber()+"") ) {
							return true;
						}
					}
				}else if(element.isJsonNull()) {
					return (this.getAsString() === "null");
				}
				break;


			case QueryPartValueType.NULL:
				if(element.isJsonNull()
				|| ( element.isJsonPrimitive() && (element.getAsString() === "null") )
				) {
					return true;
				}
				break;


			case QueryPartValueType.JSON: // Not supported
				break;

			default:
				return false;

		}

		return false;
	}

	/***********************************************************************************************
	 * Checks if the this value is contained in the given JsonElement.
	 * Ignores type safety as all values are converted and evaluated as strings.
	 ***********************************************************************************************/
	containedInElement(element) {

		if(element.isJsonNull()) {
			if(this.isNull()) return true;

			return "null".includes(this.getAsString());
		}

		switch(this.type()) {
			case QueryPartValueType.NUMBER:
			case QueryPartValueType.STRING:
				if(element.isJsonPrimitive()) {

					const primitiveString = element.getAsString();
					let thisString = this.getAsString();

					// compare booleans case insensitive
					if(element.getAsJsonPrimitive().isBoolean()) {
						thisString = thisString.toLowerCase();
					}

					return primitiveString.includes(thisString);
				}
				break;

			case QueryPartValueType.BOOLEAN:
				if(element.isJsonPrimitive()) {
					const primitiveString = element.getAsString();
					return primitiveString.toLowerCase().includes(this.getAsString().toLowerCase());
				}
				break;

			case QueryPartValueType.NULL:
				if(element.isJsonPrimitive()) {
					const primitiveString = element.getAsString();
					return primitiveString.includes("null");
				}

			case QueryPartValueType.JSON: // Not supported
				break;

			default:
				return false;

		}

		return false;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createDebugObject(object) {

		const debugObject = new JsonObject();

		debugObject.addProperty(QueryPart.FIELD_PARTTYPE, "Value");

		debugObject.add("value", this.getAsJsonElement());

		return debugObject;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	hashCode() {
		return Objects.hash(this._type, this.value);
	}

	/******************************************************************************************************
	 * Returns true if both values are the same, ignoring type
	 ******************************************************************************************************/
	equalsIgnoreType(obj) {

		if (this === obj)				 	{ return true;  }
		if (obj == null) 					{ return false; }
		if (this.constructor !== obj.constructor) 	{ return false; }


		const other = obj;
		if(this._type === other._type) {
			return Objects.equals(this.value, other.value);
		}else if(this._type === QueryPartValueType.NULL
		|| other._type === QueryPartValueType.NULL
		){
			return false;
		}else {
			(this.getAsString() === other.getAsString());
		}

		return false;
	}

	/******************************************************************************************************
	 * Returns true if both values have the same string value.
	 ******************************************************************************************************/
	equals(obj) {

		//---------------------------------
		// Basic checks
		if (this === obj)				 	{ return true;  }
		if (obj == null) 					{ return false; }
		if (this.constructor !== obj.constructor) 	{ return false; }

		//---------------------------------
		// Null Checks
		const other = obj;

		if (this.value == null) {
			if(other.value == null) { return true; }
			return false;
		}

		//---------------------------------
		// Compare
		return (this.getAsString() === other.getAsString());
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	compareTo(o) {
		return CFW.Text.compareStringsAlphanum(this.getAsString(), o.getAsString());
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setParentCommand(parent) {
		this.parent = parent;
	}


}
