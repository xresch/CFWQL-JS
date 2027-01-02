/**************************************************************************************************************
 * QueryPart that will hold two values with an operator between them, and calculates the result,
 * e.g: PRICE * 2, VALUE >= 42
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
import { QueryPartValue } from "./QueryPartValue.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { JsonNull, JsonObject, JsonPrimitive } from "../runtime/gson/Gson.js";
import { BigDecimal, MathContext, RoundingMode } from "../runtime/java/BigDecimal.js";
import { Pattern } from "../runtime/java/JavaRegex.js";
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class QueryPartBinaryExpression extends QueryPart /* implements LeftRightEvaluatable */ {

	leftside = null;
	type = null;
	rightside = null;

	static BIG_ZERO = new BigDecimal(0);

	/** Digits of a division that has no exact result. More than the 17 digits of a double, so that the
	 * rounding is not visible in results like 1 / 3 * 3. */
	static DIVISION_CONTEXT = new MathContext(20, RoundingMode.HALF_UP);

	/** The highest exponent that is supported by BigDecimal.pow(). */
	static MAX_EXPONENT = 999999999;

	context = null;

	/******************************************************************************************************
	 * Creates a clone of the QueryPart.
	 *
	 ******************************************************************************************************/
	clone() {

		const cloneLeft = this.leftside.clone();
		const cloneRight = this.rightside.clone();

		const clone = new QueryPartBinaryExpression(this.context, cloneLeft, this.type, cloneRight);
		clone.parent = this.parent;

		return clone;
	}

	/******************************************************************************************************
	 * Create an instance of the Binary Expression.
	 * In case of an expression that has only one side(e.g. OPERATOR_NOT), leave left side null and add value
	 * to the right side.
	 * @param leftside The name on the left side of the assignment operation.
	 *
	 ******************************************************************************************************/
	constructor(context, leftside, type, rightside) {
		super();

		//-------------------------------------
		// Hack Operator Precedence
		if(rightside instanceof QueryPartBinaryExpression) {

			const rightExpression = rightside;

			const thisPrecedence = QueryPartBinaryExpression.getOperatorPrecedence(type);
			const rightPrecedence = QueryPartBinaryExpression.getOperatorPrecedence(rightExpression.getOperatorType());
			if(thisPrecedence !== -1
			&& rightPrecedence !== -1
			) {

				//--------------------------------------------
				// Switch Precedence
				// Make evaluate left to right
				// e.g 1 - 1 - 1 >> (1 - 1) - 1
				if(thisPrecedence >= rightPrecedence) {

					rightside = rightExpression.getRightSide();
					const rightLeft = rightExpression.getLeftSide();

					leftside = new QueryPartBinaryExpression(context, leftside, type, rightLeft);

					type = rightExpression.getOperatorType();

				}

			}
		}

		//-------------------------------------
		// Set the Values
		this.context = context;
		this.leftside = leftside;
		this.type = type;
		this.rightside = rightside;

	}

	/******************************************************************************************************
	 * Returns the left side of the assignment operation.
	 *
	 ******************************************************************************************************/
	static getOperatorPrecedence(type) {

		switch(type) {
//			case OPERATOR_REGEX:
//				return 5;
//
//			case OPERATOR_AND:
//				return 4;
//
//			case OPERATOR_EQUAL_EQUAL:
//			case OPERATOR_EQUAL_NOT:
//				return 4;
//
//			case OPERATOR_EQUAL_OR_GREATER:
//			case OPERATOR_EQUAL_OR_LOWER:
//			case OPERATOR_GREATERTHEN:
//			case OPERATOR_LOWERTHEN:
//				return 1;
//

			case CFWQueryTokenType.OPERATOR_POWER:
				return 3;

			case CFWQueryTokenType.OPERATOR_MULTIPLY:
			case CFWQueryTokenType.OPERATOR_DIVIDE:
			case CFWQueryTokenType.OPERATOR_MODULO:
				 return 2;

			case CFWQueryTokenType.OPERATOR_NOT:
			case CFWQueryTokenType.OPERATOR_PLUS:
			case CFWQueryTokenType.OPERATOR_MINUS:
				 return 1;

			default:
				return -1;
		}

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
	 * Returns the right side of the assignment operation.
	 *
	 ******************************************************************************************************/
	getOperatorType() {
		return this.type;
	}

	/******************************************************************************************************
	 * Evaluates the binary expression and returns the resulting value.
	 * If the object parameter is not null, first checks if either side of the expression is a fieldname.
	 * In case the field is present, uses the fields value for the evaluation.
	 ******************************************************************************************************/
	determineValue(object) {

		//-----------------------------------------
		// Evaluate Left Side
		let leftValue;
		if(this.leftside != null) {
			leftValue = this.leftside.determineValue(object);
		}else {
			leftValue = QueryPartValue.newNull();
		}


		//-----------------------------------------
		// Evaluate Right Side
		let rightValue;
		if(this.rightside != null) {
			rightValue = this.rightside.determineValue(object);
		}else {
			rightValue = QueryPartValue.newNull();
		}

		//-----------------------------------------
		// Leftside get value from object
		leftValue = leftValue.convertFieldnameToFieldvalue(object);


		//-----------------------------------------
		// Rightside get value from object
		rightValue = rightValue.convertFieldnameToFieldvalue(object);

		const evaluatedExpression = this.evaluateBinaryExpression(this.context, leftValue, rightValue);

		return evaluatedExpression;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	evaluateLeftRightValues(leftObject, rightObject) {

		//-----------------------------------------
		// Evaluate Left Side
		let leftValue;
		if(this.leftside != null) {
			if(this.leftside instanceof LeftRightEvaluatable) {
				leftValue = (this.leftside).evaluateLeftRightValues(leftObject, rightObject);
			}else {
				leftValue = this.leftside.determineValue(leftObject);
			}
		}else {
			leftValue = QueryPartValue.newNull();
		}

		//-----------------------------------------
		// Evaluate Right Side
		let rightValue;
		if(this.rightside != null) {
			if(this.rightside instanceof LeftRightEvaluatable) {
				rightValue = (this.rightside).evaluateLeftRightValues(leftObject, rightObject);
			}else {
				rightValue = this.rightside.determineValue(rightObject);
			}
		}else {
			rightValue = QueryPartValue.newNull();
		}


		//-----------------------------------------
		// Leftside get value from object
		leftValue = leftValue.convertFieldnameToFieldvalue(leftObject);

		//-----------------------------------------
		// Rightside get value from object
		rightValue = rightValue.convertFieldnameToFieldvalue(rightObject);

		const evaluatedExpression = this.evaluateBinaryExpression(this.context, leftValue, rightValue);

		return evaluatedExpression;

	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	bothNumbers(leftValue, rightValue) {
		return leftValue.isNumberOrNumberString() && rightValue.isNumberOrNumberString();
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	bothBooleans(leftValue, rightValue) {
		return leftValue.isBoolOrBoolString() && rightValue.isBoolOrBoolString();
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	eitherBoolean(leftValue, rightValue) {
		return leftValue.isBoolOrBoolString() || rightValue.isBoolOrBoolString();
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	nullToZero(leftValue, rightValue) {
		leftValue.nullToZero();
		rightValue.nullToZero();
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	bothNull(leftValue, rightValue) {
		return leftValue.isNull() && rightValue.isNull();
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	eitherNull(leftValue, rightValue) {
		return leftValue.isNull() || rightValue.isNull();
	}

	/******************************************************************************************************
	 * Returns "null" if not evaluatable, else returns value.
	 * If both values are null
	 *
	 ******************************************************************************************************/
	evaluateBinaryExpression(context, leftValue, rightValue) {

		let evalResult = null;

		let rightDeci;
		let leftDeci;

		switch(this.type) {
			case CFWQueryTokenType.OPERATOR_AND:
				if(this.bothBooleans(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsBoolean() && rightValue.getAsBoolean());
				}else {
					evalResult = new JsonPrimitive(false);
				}
			break;

			case CFWQueryTokenType.OPERATOR_OR:
				if(this.eitherBoolean(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsBoolean() || rightValue.getAsBoolean());
				}else {
					evalResult = new JsonPrimitive(false);
				}
			break;

			case CFWQueryTokenType.OPERATOR_NOT:
				if(rightValue.isBoolOrBoolString()) {
					evalResult = new JsonPrimitive(!rightValue.getAsBoolean());
				}else {
					//in any other case use right value as string
					evalResult = rightValue.getAsJsonElement();
				}
			break;

			case CFWQueryTokenType.OPERATOR_EQUAL:
				if(leftValue.isString()) {
					// null as search text is an error, includes() would search for the text 'null'
					evalResult = new JsonPrimitive(leftValue.getAsString().includes(JavaUtils.unbox(rightValue.getAsString())));
				}else if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(0 === JavaUtils.compare(leftValue.getAsDouble(), rightValue.getAsDouble()));
				}else if(this.bothBooleans(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(0 === JavaUtils.compare(leftValue.getAsBoolean(), rightValue.getAsBoolean()));
				}
			break;

			case CFWQueryTokenType.OPERATOR_EQUAL_EQUAL:

				if(leftValue.isString() || rightValue.isString()) {
					if(!leftValue.isNull()) {
						evalResult = new JsonPrimitive((leftValue.getAsString() === rightValue.getAsString()));
					}else {
						evalResult = new JsonPrimitive(false);
					}
				}else if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(0 === leftValue.getAsBigDecimal().compareTo(rightValue.getAsBigDecimal()));
				}else if(this.bothBooleans(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(0 === JavaUtils.compare(leftValue.getAsBoolean(), rightValue.getAsBoolean()));
				}else if(this.bothNull(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(true);
				}
			break;

			case CFWQueryTokenType.OPERATOR_EQUAL_NOT:
				if(this.bothNull(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(false);
				}else if (this.eitherNull(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(true);
				}else if(leftValue.isString() || rightValue.isString()) {
					evalResult = new JsonPrimitive(!(leftValue.getAsString() === rightValue.getAsString()));
				}else if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(0 !== leftValue.getAsBigDecimal().compareTo(rightValue.getAsBigDecimal()));
				}else if(this.bothBooleans(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(0 !== JavaUtils.compare(leftValue.getAsBoolean(), rightValue.getAsBoolean()));
				}
			break;

			case CFWQueryTokenType.OPERATOR_EQUAL_OR_GREATER:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsDouble() >= rightValue.getAsDouble());
				}
			break;

			case CFWQueryTokenType.OPERATOR_EQUAL_OR_LOWER:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsDouble() <= rightValue.getAsDouble());
				}
			break;


			case CFWQueryTokenType.OPERATOR_REGEX:
				if(rightValue.isNull() || leftValue.isNull()) {
					evalResult = new JsonPrimitive(false);
				}else {
					try {
						const pattern = Pattern.compile(rightValue.getAsString());
						evalResult = new JsonPrimitive(pattern.matcher(leftValue.getAsString()).find());
					}catch(e) {
						context.addMessage(MessageType.ERROR, e.message);
					}
				}
			break;


			case CFWQueryTokenType.OPERATOR_GREATERTHEN:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsDouble() > rightValue.getAsDouble());
				}
			break;

			case CFWQueryTokenType.OPERATOR_LOWERTHEN:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsDouble() < rightValue.getAsDouble());
				}
			break;

			case CFWQueryTokenType.OPERATOR_PLUS:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsBigDecimal().add(rightValue.getAsBigDecimal()));
				}else {
					//Do concatination
					evalResult = new JsonPrimitive(leftValue.getAsString() + rightValue.getAsString());
				}
			break;

			case CFWQueryTokenType.OPERATOR_MINUS:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsBigDecimal().subtract(rightValue.getAsBigDecimal()));
				}
			break;

			case CFWQueryTokenType.OPERATOR_MULTIPLY:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					evalResult = new JsonPrimitive(leftValue.getAsBigDecimal().multiply(rightValue.getAsBigDecimal()));
				}
			break;

			case CFWQueryTokenType.OPERATOR_DIVIDE:

				this.nullToZero(leftValue, rightValue);

				leftDeci = leftValue.getAsBigDecimal();
				rightDeci = rightValue.getAsBigDecimal();

				if(rightDeci == null || rightDeci.compareTo(QueryPartBinaryExpression.BIG_ZERO) === 0) {

					evalResult = JsonNull.INSTANCE;
				}else {
					if(this.bothNumbers(leftValue, rightValue)) {
						try {
							evalResult = new JsonPrimitive(QueryPartBinaryExpression.divide(leftDeci, rightDeci));
						}catch(e) {
							context.addMessage(MessageType.ERROR, e.message);
						}
					}
				}
			break;

			case CFWQueryTokenType.OPERATOR_MODULO:
				this.nullToZero(leftValue, rightValue);
				leftDeci = leftValue.getAsBigDecimal();
				rightDeci = rightValue.getAsBigDecimal();
				if(rightDeci.compareTo(QueryPartBinaryExpression.BIG_ZERO) === 0) {

					evalResult = JsonNull.INSTANCE;
				}else {
					if(this.bothNumbers(leftValue, rightValue)) {
						try {
							evalResult = new JsonPrimitive(leftDeci.remainder(rightDeci));
						}catch(e) {
							context.addMessage(MessageType.ERROR, e.message);
						}
					}
				}
				break;

			case CFWQueryTokenType.OPERATOR_POWER:
				this.nullToZero(leftValue, rightValue);
				if(this.bothNumbers(leftValue, rightValue)) {
					const power = QueryPartBinaryExpression.power(leftValue.getAsBigDecimal(), rightValue.getAsBigDecimal());
					evalResult = (power != null) ? new JsonPrimitive(power) : JsonNull.INSTANCE;
				}
			break;


			default:
				break;

		}

		if(evalResult != null) {
			return QueryPartValue.newFromJsonElement(evalResult);
		}else {
			return QueryPartValue.newNull();
		}
	}

	/******************************************************************************************************
	 * Divides two numbers. The result has at least 20 digits if it is not exact, and always at least 3
	 * decimals more than the numbers.
	 ******************************************************************************************************/
	static divide(dividend, divisor) {

		const result = dividend.divide(divisor, QueryPartBinaryExpression.DIVISION_CONTEXT);

		const minimalScale = Math.max(dividend.scale(), divisor.scale()) + 3;

		return (result.scale() >= minimalScale) ? result : dividend.divide(divisor, minimalScale, RoundingMode.HALF_UP);
	}

	/******************************************************************************************************
	 * Calculates base ^ exponent. Whole exponents are calculated exactly.
	 *
	 * @return BigDecimal, or null if there is no such number, for example 0 ^ -1 or (-4) ^ 0.5
	 ******************************************************************************************************/
	static power(base, exponent) {

		const exponentNumber = exponent.doubleValue();

		//----------------------------
		// Whole Exponents
		if(Number.isInteger(exponentNumber) && Math.abs(exponentNumber) <= QueryPartBinaryExpression.MAX_EXPONENT) {

			if(exponentNumber >= 0) { return base.pow(exponentNumber); }
			if(base.signum() === 0) { return null; }

			return QueryPartBinaryExpression.divide(BigDecimal.ONE, base.pow(-exponentNumber));
		}

		//----------------------------
		// Exponents with Decimals
		const result = Math.pow(base.doubleValue(), exponentNumber);

		return Number.isFinite(result) ? BigDecimal.valueOf(result) : null;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createDebugObject(object) {

		const debugObject = new JsonObject();

		debugObject.addProperty(QueryPart.FIELD_PARTTYPE, "Binary");

		if(this.leftside != null) {
			debugObject.add("leftside", this.leftside.createDebugObject(object) );
		} else {
			debugObject.add("leftside", JsonNull.INSTANCE);
		}


		debugObject.addProperty("binaryType", this.type.toString());


		if(this.rightside != null) {
			debugObject.add("rightside", this.rightside.createDebugObject(object));
		}else {
			debugObject.add("rightside", JsonNull.INSTANCE);
		}
		debugObject.addProperty("determinedValue", this.determineValue(object).toString());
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
