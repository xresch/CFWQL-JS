/**************************************************************************************************************
 * JavaScript counterparts of the Java exceptions that are used by the query engine.
 *
 * The classes keep the Java class name in "javaName", so that messages created out of an exception look the
 * same as in the original.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
export class Exception extends Error {

	static javaName = "java.lang.Exception";

	constructor(message = null, cause = null) {

		// new Exception(cause) uses the text of the cause as message, like Java
		if(message instanceof Error) {
			cause = message;
			message = Exception.toText(cause);
		}

		super(message ?? "");
		this.name = this.constructor.name;
		if(cause != null) { this.cause = cause; }
	}

	/******************************************************************************************************
	 * Returns "class name: message" like Throwable.toString() of Java.
	 ******************************************************************************************************/
	static toText(throwable) {
		const className = throwable?.constructor?.javaName ?? throwable?.name ?? "java.lang.Exception";
		return (throwable?.message) ? className+": "+throwable.message : className;
	}

	getMessage() { return this.message; }
	getCause() { return this.cause ?? null; }
	toString() { return Exception.toText(this); }
	printStackTrace() { console.error(this); }
}

export class IOException extends Exception { static javaName = "java.io.IOException"; }
export class EOFException extends IOException { static javaName = "java.io.EOFException"; }
export class InterruptedException extends Exception { static javaName = "java.lang.InterruptedException"; }
export class OutOfMemoryError extends Exception { static javaName = "java.lang.OutOfMemoryError"; }

export class RuntimeException extends Exception { static javaName = "java.lang.RuntimeException"; }
export class ArithmeticException extends RuntimeException { static javaName = "java.lang.ArithmeticException"; }
export class NullPointerException extends RuntimeException { static javaName = "java.lang.NullPointerException"; }
export class IllegalStateException extends RuntimeException { static javaName = "java.lang.IllegalStateException"; }
export class IllegalArgumentException extends RuntimeException { static javaName = "java.lang.IllegalArgumentException"; }
export class NumberFormatException extends IllegalArgumentException { static javaName = "java.lang.NumberFormatException"; }
export class UnsupportedOperationException extends RuntimeException { static javaName = "java.lang.UnsupportedOperationException"; }
export class IndexOutOfBoundsException extends RuntimeException { static javaName = "java.lang.IndexOutOfBoundsException"; }
export class StringIndexOutOfBoundsException extends IndexOutOfBoundsException { static javaName = "java.lang.StringIndexOutOfBoundsException"; }
export class NoSuchElementException extends RuntimeException { static javaName = "java.util.NoSuchElementException"; }
export class EmptyStackException extends RuntimeException { static javaName = "java.util.EmptyStackException"; }
export class DateTimeException extends RuntimeException { static javaName = "java.time.DateTimeException"; }
export class DateTimeParseException extends DateTimeException { static javaName = "java.time.format.DateTimeParseException"; }
export class PatternSyntaxException extends IllegalArgumentException { static javaName = "java.util.regex.PatternSyntaxException"; }
export class JsonSyntaxException extends RuntimeException { static javaName = "com.google.gson.JsonSyntaxException"; }

/**************************************************************************************************************
 * Exception thrown while parsing, knows the position of the error.
 **************************************************************************************************************/
export class ParseException extends Exception {

	static javaName = "java.text.ParseException";

	constructor(message, errorOffset = 0) {
		super(message);
		this.errorOffset = errorOffset;
	}

	getErrorOffset() { return this.errorOffset; }
}
