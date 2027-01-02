/**************************************************************************************************************
 * JavaScript counterparts of the Java types double and float. They have the same text representation as in Java.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
/**************************************************************************************************************
 * Converts the shortest exponential representation of a number to the notation used by Java.
 * Examples: 5.0, 0.001, 1.0E7, 1.234E-5
 **************************************************************************************************************/
function toJavaNotation(value, exponential) {

	if(Number.isNaN(value)) { return "NaN"; }
	if(value === Infinity) { return "Infinity"; }
	if(value === -Infinity) { return "-Infinity"; }
	if(value === 0) { return Object.is(value, -0) ? "-0.0" : "0.0"; }

	const sign = (value < 0) ? "-" : "";
	const [mantissa, exponentString] = exponential.replace("-", (m, offset) => (offset === 0) ? "" : m).split("e");
	const digits = mantissa.replace(".", "");
	const exponent = parseInt(exponentString, 10);
	const absolute = Math.abs(value);

	//---------------------------------
	// Decimal Notation
	if(absolute >= 1e-3 && absolute < 1e7) {
		if(exponent < 0) {
			return sign + "0." + "0".repeat(-exponent - 1) + digits;
		}
		const padded = digits.padEnd(exponent + 1, "0");
		const fraction = padded.substring(exponent + 1);
		return sign + padded.substring(0, exponent + 1) + "." + (fraction === "" ? "0" : fraction);
	}

	//---------------------------------
	// Scientific Notation
	return sign + digits.charAt(0) + "." + (digits.substring(1) || "0") + "E" + exponent;
}

/**************************************************************************************************************
 * A number that was a double in Java. Needed where the text representation is visible, because Java prints
 * 5.0 while JavaScript prints 5.
 *
 * Calculations are done with normal JavaScript numbers, use doubleValue() to get it.
 **************************************************************************************************************/
export class JavaDouble {

	value = 0;

	constructor(value) { this.value = value; }

	/******************************************************************************************************
	 * Wraps a number, null stays null.
	 ******************************************************************************************************/
	static box(value) {
		if(value == null) { return null; }
		if(value instanceof JavaDouble) { return value; }
		return new JavaDouble(Number(value));
	}

	/******************************************************************************************************
	 * Returns the text representation like Double.toString() in Java.
	 ******************************************************************************************************/
	static toString(value) {
		const number = Number(value);
		return toJavaNotation(number, number.toExponential());
	}

	doubleValue() { return this.value; }
	toString() { return JavaDouble.toString(this.value); }
	equals(other) { return other instanceof JavaDouble && Object.is(this.value, other.value); }

	[Symbol.toPrimitive](hint) {
		return (hint === "number") ? this.value : this.toString();
	}
}

/**************************************************************************************************************
 * A number that was a float in Java, has 32 bit precision.
 **************************************************************************************************************/
export class JavaFloat {

	value = 0;

	constructor(value) { this.value = Math.fround(value); }

	/******************************************************************************************************
	 * Wraps a number, null stays null.
	 ******************************************************************************************************/
	static box(value) {
		if(value == null) { return null; }
		if(value instanceof JavaFloat) { return value; }
		return new JavaFloat(Number(value));
	}

	/******************************************************************************************************
	 * Returns the text representation like Float.toString() in Java: the shortest text that identifies
	 * the 32 bit number.
	 ******************************************************************************************************/
	static toString(value) {
		const number = Math.fround(Number(value));
		if(!Number.isFinite(number) || number === 0) { return toJavaNotation(number, "0e+0"); }

		for(let digits = 0; digits <= 9; digits++) {
			const exponential = number.toExponential(digits);
			if(Math.fround(Number(exponential)) === number) {
				return toJavaNotation(number, Number(exponential).toExponential());
			}
		}
		return toJavaNotation(number, number.toExponential());
	}

	doubleValue() { return this.value; }
	toString() { return JavaFloat.toString(this.value); }
	equals(other) { return other instanceof JavaFloat && Object.is(this.value, other.value); }

	[Symbol.toPrimitive](hint) {
		return (hint === "number") ? this.value : this.toString();
	}
}
