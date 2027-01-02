/**************************************************************************************************************
 * Simple class holding token, token type and position of the token in the string.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JsonObject } from "../runtime/gson/Gson.js";
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { JavaEnum } from "../runtime/java/JavaEnum.js";
import { JavaBoolean } from "../runtime/java/JavaNumbers.js";

/*******************************************************
 * Enumeration of Token Types
 *******************************************************/
export class CFWQueryTokenType extends JavaEnum {
	/** Type for all numbers integer or float  */
	static LITERAL_NUMBER = new CFWQueryTokenType("LITERAL_NUMBER", 0);

	/** Type for boolean literals (true false)  */
   static LITERAL_BOOLEAN = new CFWQueryTokenType("LITERAL_BOOLEAN", 1);

    /** Type for unquoted strings that are not matched by other types like LITERAL_BOOLEAN TEXT_* KEYWORD  */
   static LITERAL_STRING = new CFWQueryTokenType("LITERAL_STRING", 2);

   /** Type for single quoted text quotes will be removed  */
    static TEXT_SINGLE_QUOTES = new CFWQueryTokenType("TEXT_SINGLE_QUOTES", 3);

   /** Type for double quoted text quotes will be removed */
  	static TEXT_DOUBLE_QUOTES = new CFWQueryTokenType("TEXT_DOUBLE_QUOTES", 4);

   /** Type for backticks quoted text backticks will be removed */
	static TEXT_BACKTICKS = new CFWQueryTokenType("TEXT_BACKTICKS", 5);

   /** Type for matched split expressions defined by calling method CFWQueryTokenizer.splitBy()  */
    static SPLIT = new CFWQueryTokenType("SPLIT", 6);

   /** Type for string literals that are immediately followed by SIGN_BRACE_OPEN '('  */
	static FUNCTION_NAME = new CFWQueryTokenType("FUNCTION_NAME", 7);

   /** The character '=' */ static OPERATOR_EQUAL = new CFWQueryTokenType("OPERATOR_EQUAL", 8);
   /** The characters ">=" */ static OPERATOR_EQUAL_OR_GREATER = new CFWQueryTokenType("OPERATOR_EQUAL_OR_GREATER", 9);
   /** The characters "<=" */ static OPERATOR_EQUAL_OR_LOWER = new CFWQueryTokenType("OPERATOR_EQUAL_OR_LOWER", 10);
   /** The characters "==" */ static OPERATOR_EQUAL_EQUAL = new CFWQueryTokenType("OPERATOR_EQUAL_EQUAL", 11);
   /** The characters "!=" */ static OPERATOR_EQUAL_NOT = new CFWQueryTokenType("OPERATOR_EQUAL_NOT", 12);
   /** The characters "~=" */ static OPERATOR_REGEX = new CFWQueryTokenType("OPERATOR_REGEX", 13);
   /** The character '>' */ static OPERATOR_GREATERTHEN = new CFWQueryTokenType("OPERATOR_GREATERTHEN", 14);
   /** The character '<' */ static OPERATOR_LOWERTHEN = new CFWQueryTokenType("OPERATOR_LOWERTHEN", 15);

   /** The character '+' */ static OPERATOR_PLUS = new CFWQueryTokenType("OPERATOR_PLUS", 16);
   /** The character '-' */ static OPERATOR_MINUS = new CFWQueryTokenType("OPERATOR_MINUS", 17);
   /** The character '*' */ static OPERATOR_MULTIPLY = new CFWQueryTokenType("OPERATOR_MULTIPLY", 18);
   /** The character '/' */ static OPERATOR_DIVIDE = new CFWQueryTokenType("OPERATOR_DIVIDE", 19);
   /** The character '^' */ static OPERATOR_POWER = new CFWQueryTokenType("OPERATOR_POWER", 20);
   /** The character '%' */ static OPERATOR_MODULO = new CFWQueryTokenType("OPERATOR_MODULO", 21);
   /** The character '&' */ static OPERATOR_AND = new CFWQueryTokenType("OPERATOR_AND", 22);
   /** The character '|' */ static OPERATOR_OR = new CFWQueryTokenType("OPERATOR_OR", 23);
   /** The character '!' */ static OPERATOR_NOT = new CFWQueryTokenType("OPERATOR_NOT", 24);
   /** The character '.' */ static OPERATOR_DOT = new CFWQueryTokenType("OPERATOR_DOT", 25);

   /** The character '' */ static SIGN_COMMA = new CFWQueryTokenType("SIGN_COMMA", 26);
   /** The character ':' */ static SIGN_COLON = new CFWQueryTokenType("SIGN_COLON", 27);
   /** The character '' */ static SIGN_SEMICOLON = new CFWQueryTokenType("SIGN_SEMICOLON", 28);
   /** The character '(' */ static SIGN_BRACE_ROUND_OPEN = new CFWQueryTokenType("SIGN_BRACE_ROUND_OPEN", 29);
   /** The character ')' */ static SIGN_BRACE_ROUND_CLOSE = new CFWQueryTokenType("SIGN_BRACE_ROUND_CLOSE", 30);
   /** The character '[' */ static SIGN_BRACE_SQUARE_OPEN = new CFWQueryTokenType("SIGN_BRACE_SQUARE_OPEN", 31);
   /** The character ']' */ static SIGN_BRACE_SQUARE_CLOSE = new CFWQueryTokenType("SIGN_BRACE_SQUARE_CLOSE", 32);
   /** The character '{' */ static SIGN_BRACE_CURLY_OPEN = new CFWQueryTokenType("SIGN_BRACE_CURLY_OPEN", 33);
   /** The character '}' */ static SIGN_BRACE_CURLY_CLOSE = new CFWQueryTokenType("SIGN_BRACE_CURLY_CLOSE", 34);
   /** The character '#' */ static SIGN_HASH = new CFWQueryTokenType("SIGN_HASH", 35);


   /** Applied to any keyword defined with the method CFWQueryTokenizer.keywords() */
    static KEYWORD = new CFWQueryTokenType("KEYWORD", 36);

   /** The literal string sequence "null" */
	static NULL = new CFWQueryTokenType("NULL", 37);

   /** Applied to any unexpected character */
    static UNKNOWN = new CFWQueryTokenType("UNKNOWN", 38);

}

export class CFWQueryToken {

	_type = null;
	_value = "";
	_position = 0;

	constructor(type, value, position) {
		this._type = type;
		this._value = value;
		this._position = position;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	type() {
		return this._type;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	position() {
		return this._position;
	}

	/***********************************************************************************************
	 * Returns the value, strings without any quotation.
	 ***********************************************************************************************/
	value() {
		return this._value;
	}

	/***********************************************************************************************
	 * Returns the value, strings with original quotation.
	 ***********************************************************************************************/
	valueQuotedStrings() {

		switch(this._type) {
			case CFWQueryTokenType.TEXT_DOUBLE_QUOTES:	return "\""+this._value+"\"";
			case CFWQueryTokenType.TEXT_SINGLE_QUOTES:	return "'"+this._value+"'";
			case CFWQueryTokenType.TEXT_BACKTICKS:		return "`"+this._value+"`";
			default:					return this._value;
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	valueAsNumber() {
		return new BigDecimal(this._value);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	valueAsBoolean() {
		return JavaBoolean.parseBoolean(this._value);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isLiteral() {
		return this._type === CFWQueryTokenType.LITERAL_STRING
			|| this._type === CFWQueryTokenType.LITERAL_NUMBER
			|| this._type === CFWQueryTokenType.LITERAL_BOOLEAN
			;
	}

	/***********************************************************************************************
	 * Check if the token is a literal string (unquoted text that is not a keyword).
	 *
	 ***********************************************************************************************/
	isString() {
		return this._type === CFWQueryTokenType.LITERAL_STRING;
	}

	/***********************************************************************************************
	 * Check if the token is single and/or double quoted text.
	 * Either one of the parameters has to be true, else the return value will always be null.
	 *
	 * @param singleQuoted check if is single quoted text
	 * @param doubleQuoted check if is double quoted text
	 * @param doubleQuoted check if is backticked text
	 * @param backTicked TODO
	 *
	 ***********************************************************************************************/
	isText(singleQuoted, doubleQuoted, backTicked) {

		return (doubleQuoted && this._type === CFWQueryTokenType.TEXT_DOUBLE_QUOTES)
			|| (singleQuoted && this._type === CFWQueryTokenType.TEXT_SINGLE_QUOTES)
			|| (backTicked && this._type === CFWQueryTokenType.TEXT_BACKTICKS)
				;
	}

	/***********************************************************************************************
	 * Check if the token is either a string literal or a single and/or double quoted and/or backticked text.
	 * Either one of the parameters has to be true, else the return value will always be null.
	 *
	 * @param singleQuoted check if is single quoted text
	 * @param doubleQuoted check if is double quoted text
	 * @param doubleQuoted check if is backticked text
	 * @param backTicked TODO
	 *
	 ***********************************************************************************************/
	isStringOrText(singleQuoted = true, doubleQuoted = true, backTicked = true) {
		return this._type === CFWQueryTokenType.LITERAL_STRING
			 || this.isText(singleQuoted, doubleQuoted, backTicked);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isNumber() {
		return this._type === CFWQueryTokenType.LITERAL_NUMBER;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isBoolean() {
		return this._type === CFWQueryTokenType.LITERAL_BOOLEAN;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isKeyword() {
		return this._type === CFWQueryTokenType.KEYWORD;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isOperator() {
		return this._type.toString().startsWith("OPERATOR_");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	toJson() {
		const object = new JsonObject();
		object.addProperty("type", this._type.name());
		object.addProperty("value", this._value);
		object.addProperty("position", this._position);

		return object;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	toString() {
		return this._value;
	}

}
