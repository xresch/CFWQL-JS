/**************************************************************************************************************
 * Interface of all query parts that can compare a value of one record with a value of another record.
 *
 * JavaScript has no interfaces: "part instanceof LeftRightEvaluatable" is true for everything that has the
 * method evaluateLeftRightValues().
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
export class LeftRightEvaluatable {

	static [Symbol.hasInstance](part) {
		return part != null && typeof part.evaluateLeftRightValues === "function";
	}

	/******************************************************************************************************
	 * Evaluates the binary expression and returns the resulting value.
	 * For the evaluation of the binary expressions, The left value will be taken from the left object,
	 * and the right value will be taken from the right object.
	 ******************************************************************************************************/
	evaluateLeftRightValues(leftObject, rightObject) { throw new Error("LeftRightEvaluatable.evaluateLeftRightValues() has to be implemented."); }


}
