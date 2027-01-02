/**************************************************************************************************************
 * JavaScript counterparts of the Java classes BigDecimal, MathContext and RoundingMode, for exact calculations.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { ArithmeticException, NumberFormatException } from "./JavaExceptions.js";
import { JavaDouble, JavaFloat } from "./JavaDouble.js";
import { JavaEnum } from "./JavaEnum.js";

//--------------------------------------------------
// Powers of ten are used all the time, therefore cached
const POWERS_OF_TEN = [1n];

function pow10(exponent) {
	if(exponent > 5000) { return 10n ** BigInt(exponent); }
	for(let i = POWERS_OF_TEN.length; i <= exponent; i++) {
		POWERS_OF_TEN.push(POWERS_OF_TEN[i-1] * 10n);
	}
	return POWERS_OF_TEN[exponent];
}

function absolute(bigint) { return (bigint < 0n) ? -bigint : bigint; }
function countDigits(bigint) { return absolute(bigint).toString().length; }

/**************************************************************************************************************
 * Counterpart of java.math.RoundingMode.
 **************************************************************************************************************/
export class RoundingMode extends JavaEnum {
	static UP = new RoundingMode("UP", 0);
	static DOWN = new RoundingMode("DOWN", 1);
	static CEILING = new RoundingMode("CEILING", 2);
	static FLOOR = new RoundingMode("FLOOR", 3);
	static HALF_UP = new RoundingMode("HALF_UP", 4);
	static HALF_DOWN = new RoundingMode("HALF_DOWN", 5);
	static HALF_EVEN = new RoundingMode("HALF_EVEN", 6);
	static UNNECESSARY = new RoundingMode("UNNECESSARY", 7);
}

/**************************************************************************************************************
 * Counterpart of java.math.MathContext. Precision 0 means unlimited.
 **************************************************************************************************************/
export class MathContext {

	static UNLIMITED = new MathContext(0, RoundingMode.HALF_UP);
	static DECIMAL32 = new MathContext(7, RoundingMode.HALF_EVEN);
	static DECIMAL64 = new MathContext(16, RoundingMode.HALF_EVEN);
	static DECIMAL128 = new MathContext(34, RoundingMode.HALF_EVEN);

	constructor(precision, roundingMode = RoundingMode.HALF_UP) {
		this.precision = precision;
		this.roundingMode = roundingMode;
	}

	getPrecision() { return this.precision; }
	getRoundingMode() { return this.roundingMode; }
}

/**************************************************************************************************************
 * Divides two integers and applies the rounding mode to the result.
 **************************************************************************************************************/
function divideRounded(dividend, divisor, roundingMode) {

	const quotient = dividend / divisor;
	const remainder = dividend % divisor;
	if(remainder === 0n) { return quotient; }

	const isNegative = (dividend < 0n) !== (divisor < 0n);
	const twice = absolute(remainder) * 2n;
	const half = absolute(divisor);

	let increment;
	switch(roundingMode) {
		case RoundingMode.UP:			increment = true; break;
		case RoundingMode.DOWN:			increment = false; break;
		case RoundingMode.CEILING:		increment = !isNegative; break;
		case RoundingMode.FLOOR:		increment = isNegative; break;
		case RoundingMode.HALF_UP:		increment = twice >= half; break;
		case RoundingMode.HALF_DOWN:	increment = twice > half; break;
		case RoundingMode.HALF_EVEN:	increment = twice > half || (twice === half && quotient % 2n !== 0n); break;
		default: throw new ArithmeticException("Rounding necessary");
	}

	if(!increment) { return quotient; }
	return isNegative ? quotient - 1n : quotient + 1n;
}

/**************************************************************************************************************
 * Integer square root, rounded down.
 **************************************************************************************************************/
function integerSqrt(value) {
	if(value < 2n) { return value; }
	let current = 1n << BigInt((value.toString(2).length + 1) >> 1);
	while(true) {
		const next = (current + value / current) >> 1n;
		if(next >= current) { return current; }
		current = next;
	}
}

/**************************************************************************************************************
 * Counterpart of java.math.BigDecimal: decimal numbers with any number of digits.
 * The value is: unscaledValue * 10^-scale
 *
 * There is intentionally no valueOf() that returns a number: '""+bigDecimal' has to give the same text as in Java.
 **************************************************************************************************************/
export class BigDecimal {

	static ZERO = new BigDecimal(0n, 0);
	static ONE = new BigDecimal(1n, 0);
	static TWO = new BigDecimal(2n, 0);
	static TEN = new BigDecimal(10n, 0);

	/******************************************************************************************************
	 * @param value string, number(exact binary value like Java's new BigDecimal(double)), BigDecimal,
	 *        or a bigint together with a scale
	 * @param scale only used together with a bigint
	 ******************************************************************************************************/
	constructor(value, scale = 0) {

		if(typeof value === "bigint") {
			this._unscaled = value;
			this._scale = scale;
		}else if(typeof value === "string") {
			this._initFromString(value);
		}else if(typeof value === "number") {
			this._initFromDouble(value);
		}else if(value instanceof BigDecimal) {
			this._unscaled = value._unscaled;
			this._scale = value._scale;
		}else if(value instanceof JavaDouble || value instanceof JavaFloat) {
			this._initFromDouble(value.doubleValue());
		}else {
			throw new NumberFormatException("Cannot create a number from: "+value);
		}
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	_initFromString(text) {

		const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d{1,10}))?$/.exec(text);
		if(match == null || (match[2] === "" && (match[3] ?? "") === "")) {
			throw new NumberFormatException('Cannot create a number from the text "'+text+'"');
		}

		const fraction = match[3] ?? "";
		const unscaled = BigInt(match[2] + fraction);
		const scale = fraction.length - ((match[4] != null) ? parseInt(match[4], 10) : 0);
		if(scale > 2147483647 || scale < -2147483648) { throw new NumberFormatException("Scale out of range."); }

		this._unscaled = (match[1] === "-") ? -unscaled : unscaled;
		this._scale = scale;
	}

	/******************************************************************************************************
	 * Uses the exact value of the binary floating point number: 0.1 is
	 * 0.1000000000000000055511151231257827021181583404541015625
	 ******************************************************************************************************/
	_initFromDouble(value) {

		if(!Number.isFinite(value)) { throw new NumberFormatException("Infinite or NaN"); }

		if(Number.isInteger(value)) {
			this._unscaled = BigInt(value);
			this._scale = 0;
			return;
		}

		// multiply by 2 until there is nothing left behind the decimal point: value = significand / 2^count
		let count = 0;
		let significand = value;
		while(!Number.isInteger(significand)) {
			significand *= 2;
			count++;
		}
		this._unscaled = BigInt(significand) * (5n ** BigInt(count));
		this._scale = count;
	}

	/******************************************************************************************************
	 * Whole numbers have the scale 0. Other numbers use their shortest text representation.
	 ******************************************************************************************************/
	static valueOf(value, scale = 0) {
		if(value instanceof BigDecimal) { return value; }
		if(value instanceof JavaDouble) { return new BigDecimal(value.toString()); }
		if(value instanceof JavaFloat) { return new BigDecimal(JavaDouble.toString(value.doubleValue())); }
		if(typeof value === "bigint") { return new BigDecimal(value, scale); }
		if(Number.isInteger(value)) { return new BigDecimal(BigInt(value), scale); }
		return new BigDecimal(JavaDouble.toString(value));
	}

	//#####################################################################################################
	// Properties
	//#####################################################################################################
	scale() { return this._scale; }
	precision() { return countDigits(this._unscaled); }
	unscaledValue() { return this._unscaled; }
	signum() { return (this._unscaled === 0n) ? 0 : ((this._unscaled < 0n) ? -1 : 1); }

	//#####################################################################################################
	// Calculations
	//#####################################################################################################
	abs(mathContext) {
		return new BigDecimal(absolute(this._unscaled), this._scale)._round(mathContext);
	}

	negate(mathContext) {
		return new BigDecimal(-this._unscaled, this._scale)._round(mathContext);
	}

	add(other, mathContext) {
		const scale = Math.max(this._scale, other._scale);
		return new BigDecimal(this._unscaledAt(scale) + other._unscaledAt(scale), scale)._round(mathContext);
	}

	subtract(other, mathContext) {
		const scale = Math.max(this._scale, other._scale);
		return new BigDecimal(this._unscaledAt(scale) - other._unscaledAt(scale), scale)._round(mathContext);
	}

	multiply(other, mathContext) {
		return new BigDecimal(this._unscaled * other._unscaled, this._scale + other._scale)._round(mathContext);
	}

	pow(exponent, mathContext) {
		if(exponent < 0 || exponent > 999999999) { throw new ArithmeticException("Invalid operation"); }
		return new BigDecimal(this._unscaled ** BigInt(exponent), this._scale * exponent)._round(mathContext);
	}

	/******************************************************************************************************
	 * Divides the number by the divisor. Variants like in Java:
	 *   divide(divisor)
	 *   divide(divisor, roundingMode)
	 *   divide(divisor, mathContext)
	 *   divide(divisor, scale, roundingMode)
	 ******************************************************************************************************/
	divide(divisor, second, third) {

		if(divisor._unscaled === 0n) {
			throw new ArithmeticException((this._unscaled === 0n) ? "Division undefined" : "Division by zero");
		}

		if(typeof second === "number") { return this._divideWithScale(divisor, second, third); }
		if(second instanceof RoundingMode) { return this._divideWithScale(divisor, this._scale, second); }
		if(second instanceof MathContext && second.precision > 0) { return this._divideWithPrecision(divisor, second); }

		//---------------------------------
		// Exact Result
		const preferredScale = this._scale - divisor._scale;
		if(this._unscaled === 0n) { return new BigDecimal(0n, preferredScale); }

		const precision = Math.min(this.precision() + Math.ceil(10 * divisor.precision() / 3), 2147483647);
		let quotient;
		try {
			quotient = this._divideWithPrecision(divisor, new MathContext(precision, RoundingMode.UNNECESSARY));
		}catch(e) {
			throw new ArithmeticException("Non-terminating decimal expansion; no exact representable decimal result.");
		}
		return (preferredScale > quotient._scale) ? quotient.setScale(preferredScale) : quotient;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	_divideWithScale(divisor, scale, roundingMode) {

		const shift = scale - this._scale + divisor._scale;
		const dividend = (shift > 0) ? this._unscaled * pow10(shift) : this._unscaled;
		const by = (shift < 0) ? divisor._unscaled * pow10(-shift) : divisor._unscaled;

		return new BigDecimal(divideRounded(dividend, by, roundingMode), scale);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	_divideWithPrecision(divisor, mathContext) {

		const preferredScale = this._scale - divisor._scale;
		if(this._unscaled === 0n) { return new BigDecimal(0n, preferredScale); }

		//---------------------------------
		// Calculate with a few more digits than needed. If the division has a remainder, a "1" is added at
		// the end, so that the rounding knows about it.
		const shift = Math.max(0, mathContext.precision + 3 + divisor.precision() - this.precision());
		const dividend = this._unscaled * pow10(shift);

		let quotient = dividend / divisor._unscaled;
		let scale = preferredScale + shift;
		const hasRemainder = (dividend % divisor._unscaled) !== 0n;
		if(hasRemainder) {
			const isNegative = (this._unscaled < 0n) !== (divisor._unscaled < 0n);
			quotient = quotient * 10n + (isNegative ? -1n : 1n);
			scale++;
		}

		const unrounded = new BigDecimal(quotient, scale);
		const result = unrounded._round(mathContext);

		//---------------------------------
		// Remove zeros if the result is exact
		if(hasRemainder || result.compareTo(unrounded) !== 0) { return result; }
		return result._stripZerosTo(preferredScale);
	}

	/******************************************************************************************************
	 * Returns the integer part of the division.
	 ******************************************************************************************************/
	divideToIntegralValue(divisor) {

		if(divisor._unscaled === 0n) {
			throw new ArithmeticException((this._unscaled === 0n) ? "Division undefined" : "Division by zero");
		}

		const preferredScale = this._scale - divisor._scale;
		const quotient = this._divideWithScale(divisor, 0, RoundingMode.DOWN);
		if(quotient._unscaled === 0n) { return new BigDecimal(0n, preferredScale); }

		return (preferredScale >= 0) ? quotient.setScale(preferredScale) : quotient._stripZerosTo(preferredScale);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	remainder(divisor) {
		return this.subtract( this.divideToIntegralValue(divisor).multiply(divisor) );
	}

	/******************************************************************************************************
	 * Square root, rounded according to the math context.
	 ******************************************************************************************************/
	sqrt(mathContext) {

		if(this._unscaled < 0n) { throw new ArithmeticException("Attempted square root of negative BigDecimal"); }

		const preferredScale = Math.trunc(this._scale / 2);
		if(this._unscaled === 0n) { return new BigDecimal(0n, preferredScale); }

		//---------------------------------
		// Shift to have enough digits and an even scale
		const precision = (mathContext.precision > 0) ? mathContext.precision : Math.trunc(this.precision() / 2) + 1;
		let shift = Math.max(0, 2 * (precision + 2) - this.precision());
		if((this._scale + shift) % 2 !== 0) { shift++; }

		const shifted = this._unscaled * pow10(shift);
		let root = integerSqrt(shifted);
		let scale = (this._scale + shift) / 2;
		if(root * root !== shifted) {
			root = root * 10n + 1n;
			scale++;
		}

		const rounded = new BigDecimal(root, scale)
					._round(new MathContext(precision, (mathContext.precision > 0) ? mathContext.roundingMode : RoundingMode.UNNECESSARY));

		//---------------------------------
		// Preferred scale, as long as the precision allows it
		const stripped = rounded.stripTrailingZeros();
		if(stripped._scale >= preferredScale) { return stripped; }
		const possibleScale = Math.min(preferredScale, stripped._scale + precision - stripped.precision());
		return stripped.setScale(Math.max(possibleScale, stripped._scale));
	}

	//#####################################################################################################
	// Rounding
	//#####################################################################################################
	round(mathContext) { return this._round(mathContext); }

	_round(mathContext) {

		if(mathContext == null || mathContext.precision === 0) { return this; }

		let result = this;
		let drop = result.precision() - mathContext.precision;
		while(drop > 0) {
			// rounding 9.99 up gives one digit more than wanted, therefore the loop
			result = new BigDecimal( divideRounded(result._unscaled, pow10(drop), mathContext.roundingMode), result._scale - drop);
			drop = result.precision() - mathContext.precision;
		}
		return result;
	}

	setScale(scale, roundingMode = RoundingMode.UNNECESSARY) {
		if(scale === this._scale) { return this; }
		if(scale > this._scale) { return new BigDecimal(this._unscaled * pow10(scale - this._scale), scale); }
		return new BigDecimal( divideRounded(this._unscaled, pow10(this._scale - scale), roundingMode), scale);
	}

	stripTrailingZeros() {
		if(this._unscaled === 0n) { return BigDecimal.ZERO; }
		return this._stripZerosTo(-Infinity);
	}

	_stripZerosTo(preferredScale) {
		let unscaled = this._unscaled;
		let scale = this._scale;
		while(scale > preferredScale && unscaled % 10n === 0n) {
			unscaled /= 10n;
			scale--;
		}
		return (scale === this._scale) ? this : new BigDecimal(unscaled, scale);
	}

	_unscaledAt(scale) {
		return (scale === this._scale) ? this._unscaled : this._unscaled * pow10(scale - this._scale);
	}

	//#####################################################################################################
	// Comparing
	//#####################################################################################################

	/** Returns exactly -1, 0 or 1. The numbers 1.0 and 1.00 are the same. */
	compareTo(other) {
		const scale = Math.max(this._scale, other._scale);
		const left = this._unscaledAt(scale);
		const right = other._unscaledAt(scale);
		return (left === right) ? 0 : ((left < right) ? -1 : 1);
	}

	/** Like in Java the numbers 1.0 and 1.00 are not equal, use compareTo() to ignore the scale. */
	equals(other) {
		return other instanceof BigDecimal && this._scale === other._scale && this._unscaled === other._unscaled;
	}

	hashCode() {
		let magnitude = absolute(this._unscaled);
		const words = [];
		while(magnitude > 0n) {
			words.unshift(Number(magnitude & 0xFFFFFFFFn));
			magnitude >>= 32n;
		}
		let hash = 0;
		for(const word of words) { hash = (Math.imul(31, hash) + word) | 0; }
		if(this._unscaled < 0n) { hash = -hash | 0; }
		return (Math.imul(31, hash) + this._scale) | 0;
	}

	max(other) { return (this.compareTo(other) >= 0) ? this : other; }
	min(other) { return (this.compareTo(other) <= 0) ? this : other; }

	//#####################################################################################################
	// Conversion
	//#####################################################################################################
	toBigInteger() {
		return (this._scale <= 0) ? this._unscaled * pow10(-this._scale) : this._unscaled / pow10(this._scale);
	}

	doubleValue() { return Number(this.toString()); }
	floatValue() { return Math.fround(this.doubleValue()); }
	intValue() { return Number(BigInt.asIntN(32, this.toBigInteger())); }
	longValue() { return Number(BigInt.asIntN(64, this.toBigInteger())); }

	/** Uses scientific notation if an exponent is needed, like in Java. */
	toString() {

		const digits = absolute(this._unscaled).toString();
		const sign = (this._unscaled < 0n) ? "-" : "";
		if(this._scale === 0) { return sign + digits; }

		const exponent = -this._scale + (digits.length - 1);
		if(this._scale > 0 && exponent >= -6) { return this.toPlainString(); }

		return sign + digits.charAt(0)
				+ ((digits.length > 1) ? "." + digits.substring(1) : "")
				+ ((exponent !== 0) ? "E" + (exponent > 0 ? "+" : "") + exponent : "");
	}

	/** Never uses scientific notation. */
	toPlainString() {

		const digits = absolute(this._unscaled).toString();
		const sign = (this._unscaled < 0n) ? "-" : "";

		if(this._scale === 0) { return sign + digits; }
		if(this._scale < 0) { return (this._unscaled === 0n) ? "0" : sign + digits + "0".repeat(-this._scale); }

		const padded = digits.padStart(this._scale + 1, "0");
		const split = padded.length - this._scale;
		return sign + padded.substring(0, split) + "." + padded.substring(split);
	}
}
