/**************************************************************************************************************
 * Creates tokens from a string that can be used to parse a language.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryToken, CFWQueryTokenType } from "./CFWQueryToken.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { JavaRegex, Pattern } from "../runtime/java/JavaRegex.js";
import { JavaString, Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryTokenizer {

	/*******************************************************
	 * Globals
	 *******************************************************/
	// the original string to be parsed
	base = null;

	// current position in the string
	cursor = 0;

	//substring(cursor, endOfString) of base string
	slice = null;

	static regexStartsWithDigit = Pattern.compile("^\\d");
	static regexIsNumericalChar = Pattern.compile("[\\.\\d]");
	static regexIsWhitespace = Pattern.compile("\\s");
	static regexIsWordChar = Pattern.compile("[a-zA-Z_0-9]");

	regexIsSplit = null;

	keywordsCaseSensitive = true;
	hashComments = true;
	multilineComments = true;
	keywordList = new ArrayList();

	/***********************************************************************************************
	 * El Grande Constructore
	 * @param keywordsCaseSensitive true makes keywords case sensitive, false otherwise
	 * @param hashComments TODO
	 ***********************************************************************************************/
	constructor(tokenizeThis, keywordsCaseSensitive, hashComments) {

		this.base = tokenizeThis.trim();
		this.keywordsCaseSensitive = keywordsCaseSensitive;
		this.hashComments = hashComments;
	}

	/***********************************************************************************************
	 * Define the regex used to split the Query.
	 * Parts of the query matching this regex will be converted to a token of type SPLIT.
	 * The regex has to be written to be applied to a single character.
	 *
	 ***********************************************************************************************/
	splitBy(splitRegex) {
		this.regexIsSplit = Pattern.compile(splitRegex);
		return this;
	}

	/***********************************************************************************************
	 * Define the words that should be considered as Keywords. (e.g. AND / OR).
	 *
	 *
	 ***********************************************************************************************/
	keywords(...keywords) {

		if(this.keywordsCaseSensitive) {
			for(const keyword of keywords) {
				this.keywordList.add(keyword);
			}
		}else {
			for(const keyword of keywords) {
				this.keywordList.add(keyword.toLowerCase());
			}
		}
		return this;

	}

	/***********************************************************************************************
	 * Return true if there are more tokens, false otherwise.
	 *
	 ***********************************************************************************************/
	hasMoreTokens() {
		return !this.isEOF();
	}

	/***********************************************************************************************
	 * Parse and return all the tokens as a list.
	 *
	 ***********************************************************************************************/
	getAllTokens() {
		const tokenList = new ArrayList();

		while(this.hasMoreTokens()) {
			const token = this.getNextToken();
			if(token != null) {
				tokenList.add(token);
			}
		}

		return tokenList;
	}


	/***********************************************************************************************
	 * Parse and return the next token.
	 *
	 ***********************************************************************************************/
	getNextToken() {

		//-----------------------------------
		// Skip Whitespaces
		while(this.hasMoreTokens() && this.matchesCurrentChar(CFWQueryTokenizer.regexIsWhitespace)) {
			this.cursor++;
		}

		//-----------------------------------
		// Hash Comments, skip all until newline
		if(this.hashComments && this.hasMoreTokens() && (this.currentChar() === "#")) {

			while(this.hasMoreTokens() && !(this.currentChar() === "\n")) {
				this.cursor++;
			}
			return this.getNextToken();
		}

		//-----------------------------------
		// Multiline Comments, ignore /* .. */
		if(this.multilineComments && this.hasMoreTokens()
		&& (this.currentChar() === "/")
		&& (this.nextChar() === "*")) {

			while(this.hasMoreTokens()) {
				if(!(this.currentChar() === "*")) {
					this.cursor++;
				}else if((this.nextChar() === "/"))  {
					this.cursor += 2;
					return this.getNextToken();
				}else {
					this.cursor++;
				}
			}
			return this.getNextToken();
		}

		//-----------------------------------
		// Check has more tokens
		if( ! this.hasMoreTokens()) { return null; }

		//-----------------------------------
		// Create Slices
		this.slice = this.base.substring(this.cursor);
		const startPos = this.cursor;
		//System.out.println("slice:'"+slice+"'");

		//-----------------------------------
		// LITERAL_NUMBER
		if(this.findPattern(CFWQueryTokenizer.regexStartsWithDigit, this.slice)) {
			this.cursor++;

			while( this.matchesCurrentChar(CFWQueryTokenizer.regexIsNumericalChar) ){
				this.cursor++;
			}

			return this.createToken(CFWQueryTokenType.LITERAL_NUMBER, startPos, this.cursor);
		}

		//-----------------------------------
		// SPLIT
		if(this.regexIsSplit != null && this.matchesCurrentChar(this.regexIsSplit)) {
			this.cursor++;
			while(this.matchesCurrentChar(this.regexIsSplit)) {
				this.cursor++;
			}

			return this.createToken(CFWQueryTokenType.SPLIT, startPos, this.cursor);
		}

		//-----------------------------------
		// SIGNS AND OPERATORS

		if(this.slice.startsWith("==")) { 	  this.cursor+=2; return this.createToken(CFWQueryTokenType.OPERATOR_EQUAL_EQUAL, startPos, this.cursor); }
		if(this.slice.startsWith("!=")) { 	  this.cursor+=2; return this.createToken(CFWQueryTokenType.OPERATOR_EQUAL_NOT, startPos, this.cursor); }
		else if(this.slice.startsWith("<=")) { this.cursor+=2; return this.createToken(CFWQueryTokenType.OPERATOR_EQUAL_OR_LOWER, startPos, this.cursor); }
		else if(this.slice.startsWith(">=")) { this.cursor+=2; return this.createToken(CFWQueryTokenType.OPERATOR_EQUAL_OR_GREATER, startPos, this.cursor); }
		else if(this.slice.startsWith("~=")) { this.cursor+=2; return this.createToken(CFWQueryTokenType.OPERATOR_REGEX, startPos, this.cursor); }

		switch(this.base.charAt(this.cursor)) {
			case '=':	return this.createToken(CFWQueryTokenType.OPERATOR_EQUAL, startPos, this.cursor);
			case ',':	return this.createToken(CFWQueryTokenType.SIGN_COMMA, startPos, this.cursor);
			case ':':	return this.createToken(CFWQueryTokenType.SIGN_COLON, startPos, this.cursor);
			case ';':	return this.createToken(CFWQueryTokenType.SIGN_SEMICOLON, startPos, this.cursor);
			case '(':	return this.createToken(CFWQueryTokenType.SIGN_BRACE_ROUND_OPEN, startPos, this.cursor);
			case ')':	return this.createToken(CFWQueryTokenType.SIGN_BRACE_ROUND_CLOSE, startPos, this.cursor);
			case '[':	return this.createToken(CFWQueryTokenType.SIGN_BRACE_SQUARE_OPEN, startPos, this.cursor);
			case ']':	return this.createToken(CFWQueryTokenType.SIGN_BRACE_SQUARE_CLOSE, startPos, this.cursor);
			case '{':	return this.createToken(CFWQueryTokenType.SIGN_BRACE_CURLY_OPEN, startPos, this.cursor);
			case '}':	return this.createToken(CFWQueryTokenType.SIGN_BRACE_CURLY_CLOSE, startPos, this.cursor);
			case '+':	return this.createToken(CFWQueryTokenType.OPERATOR_PLUS, startPos, this.cursor);
			case '-':	return this.createToken(CFWQueryTokenType.OPERATOR_MINUS, startPos, this.cursor);
			case '*':	return this.createToken(CFWQueryTokenType.OPERATOR_MULTIPLY, startPos, this.cursor);
			case '/':	return this.createToken(CFWQueryTokenType.OPERATOR_DIVIDE, startPos, this.cursor);
			case '^':	return this.createToken(CFWQueryTokenType.OPERATOR_POWER, startPos, this.cursor);
			case '!':	return this.createToken(CFWQueryTokenType.OPERATOR_NOT, startPos, this.cursor);
			case '.':	return this.createToken(CFWQueryTokenType.OPERATOR_DOT, startPos, this.cursor);
			case '%':	return this.createToken(CFWQueryTokenType.OPERATOR_MODULO, startPos, this.cursor);
			case '&':	return this.createToken(CFWQueryTokenType.OPERATOR_AND, startPos, this.cursor);
			case '|':	return this.createToken(CFWQueryTokenType.OPERATOR_OR, startPos, this.cursor);
			case '>':	return this.createToken(CFWQueryTokenType.OPERATOR_GREATERTHEN, startPos, this.cursor);
			case '<':	return this.createToken(CFWQueryTokenType.OPERATOR_LOWERTHEN, startPos, this.cursor);

		}

		//-----------------------------------
		// NULL
		if(this.slice.startsWith("null")) {

			//if EOF or next char is not a character
			if(this.cursor+4 >= this.base.length
			|| JavaRegex.matches(this.charAt(this.cursor+4), "[^a-zA-Z]")) {
				this.cursor+=4;
				return this.createToken(CFWQueryTokenType.NULL, startPos, this.cursor);
			}


		}

		//-----------------------------------
		// KEYWORDS
		if( !this.keywordList.isEmpty() ) {

			let keywordSlice = this.slice;
			if(!this.keywordsCaseSensitive) { keywordSlice = keywordSlice.toLowerCase(); }


			for(const keyword of this.keywordList) {

				let nextChar = null;

				//check if it is not end of string
				if(keywordSlice.length > keyword.length) {
					nextChar= ""+keywordSlice.charAt(keyword.length);
				}

				//next char at query end or not followed by a word char
				if(keywordSlice.startsWith(keyword)
				&& ( nextChar == null || !(CFWQueryTokenizer.regexIsWordChar.matcher(nextChar).find()) ) ) {
					this.cursor += keyword.length;
					return this.createToken(CFWQueryTokenType.KEYWORD, startPos, this.cursor);
				}
			}
		}

		//-----------------------------------
		// LITERAL_BOOLEAN
		if(this.slice.startsWith("true")) {
			this.cursor+=4;
			return this.createToken(CFWQueryTokenType.LITERAL_BOOLEAN, startPos, this.cursor);
		}

		if(this.slice.startsWith("false")) {
			this.cursor+=5;
			return this.createToken(CFWQueryTokenType.LITERAL_BOOLEAN, startPos, this.cursor);
		}


		//-----------------------------------
		// LITERAL_STRING
		if(this.matchesCurrentChar(CFWQueryTokenizer.regexIsWordChar)) {
			this.cursor++;
			while(this.matchesCurrentChar(CFWQueryTokenizer.regexIsWordChar)) {
				this.cursor++;
			}

			if( !(this.currentChar() === "(") ) {
				return this.createToken(CFWQueryTokenType.LITERAL_STRING, startPos, this.cursor);
			}else {
				return this.createToken(CFWQueryTokenType.FUNCTION_NAME, startPos, this.cursor);
			}
		}

		//-----------------------------------
		// TEXT_DOUBLE_QUOTES
		if( this.base.charAt(this.cursor) === '"' ) {
			if(!this.isCurrentCharEscaped()) {
				this.advancetoQuotedTextEndPosition('"');

				// do not use createToken(), will not work if quoted text is at the end of the string
				let textValue = this.extractQuotedText(startPos);

				// Unescape quotes
				if(!Strings.isNullOrEmpty(textValue)) {
					textValue = textValue.replaceAll("\\\"", "\"");
				}

				return new CFWQueryToken(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, textValue, startPos);
			}
		}

		//-----------------------------------
		// TEXT_SINGLE_QUOTES
		if( this.base.charAt(this.cursor) === '\'' ) {
			if(!this.isCurrentCharEscaped()) {
				this.advancetoQuotedTextEndPosition('\'');

				// do not use createToken(), will not work if quoted text is at the end of the string
				let textValue = this.extractQuotedText(startPos);

				// Unescape quotes
				if(!Strings.isNullOrEmpty(textValue)) {
					textValue = textValue.replaceAll("\\'", "'");
				}

				return new CFWQueryToken(CFWQueryTokenType.TEXT_SINGLE_QUOTES, textValue, startPos);
			}
		}

		//-----------------------------------
		// TEXT_BACKTICKS
		if( this.base.charAt(this.cursor) === '`' ) {
			if(!this.isCurrentCharEscaped()) {
				this.advancetoQuotedTextEndPosition('`');

				// do not use createToken(), will not work if quoted text is at the end of the string
				let textValue = this.extractQuotedText(startPos);

				// Unescape quotes
				if(!Strings.isNullOrEmpty(textValue)) {
					textValue = textValue.replaceAll("\\`", "`");
				}

				return new CFWQueryToken(CFWQueryTokenType.TEXT_BACKTICKS, textValue, startPos);
			}
		}

		//-----------------------------------
		// UNKNOWN
		this.cursor++;
		return this.createToken(CFWQueryTokenType.UNKNOWN, startPos, this.cursor);

	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isEOF() {
		return this.cursor >= this.base.length;
	}

	/***********************************************************************************************
	 * Returns the char at cursor position.
	 ***********************************************************************************************/
	currentChar() {
		return this.charAt(this.cursor);
	}

	/***********************************************************************************************
	 * Returns the char right after the cursor position.
	 ***********************************************************************************************/
	nextChar() {
		return this.charAt(this.cursor+1);
	}

	/***********************************************************************************************
	 * Returns the char at the given position in the string.
	 ***********************************************************************************************/
	charAt(position) {

		let endIndex = position;
		if( endIndex < this.base.length-1) { endIndex++; }

		if(endIndex === position && ! this.isEOF()) {
			return JavaString.charAt(this.base, endIndex, "The query ends unexpectedly after '"+this.base.charAt(this.cursor)+"' (position: "+this.cursor+").");
		}

		return JavaString.substring(this.base, position, endIndex);
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	matchesCurrentChar(pattern) {
		return this.matches(pattern, this.currentChar());
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	matches(pattern, string) {
		return pattern.matcher(string).matches();
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	findPattern(pattern, string) {
		return pattern.matcher(string).find();
	}


	/***********************************************************************************************
	 * Creates the token for the currently parsing positions.
	 ***********************************************************************************************/
	createToken(type, startPos, endPos) {

		let tokenValue;
		if(startPos === endPos){
			//----------------------------------------
			// Extract Single Char and advance Cursor
			tokenValue = ""+this.base.charAt(startPos);
			this.cursor++;
		}else if(endPos <= this.base.length-1) {
			//----------------------------------------
			// Extract Multiple Chars, endPos not at EOF
			tokenValue = JavaString.substring(this.base, startPos, endPos);
		}else {
			//----------------------------------------
			// Extract Multiple Chars, endPos at EOF
			// move cursor to EOF
			tokenValue = this.base.substring(startPos);
			this.cursor = this.base.length+2;
		}

		return new CFWQueryToken(type, tokenValue, startPos);

	}

	/***********************************************************************************************
	 * Parses a quoted text.
	 * @param cursor has to be on a position representing quoteChar
	 * @param quoteChar either single or double quote
	 ***********************************************************************************************/
	advancetoQuotedTextEndPosition(quoteChar) {

		while(this.cursor < this.base.length-1) {
			this.cursor++;

			if(this.base.charAt(this.cursor) === quoteChar ) {
				if(!this.isCurrentCharEscaped()) {
					this.cursor++;
					break;
				}
			}

		}
	}

	/***********************************************************************************************
	 * Returns the text between the quote at startPos and the cursor.
	 * Throws an exception if nothing or only one character follows the opening quote. As in the original,
	 * it is not an error if a longer text is not closed.
	 ***********************************************************************************************/
	extractQuotedText(startPos) {
		return JavaString.substring(this.base, startPos+1, this.cursor-1
				, "The text at the end of the query is not closed, the second "+this.base.charAt(startPos)+" is missing (position: "+startPos+").");
	}

	/***********************************************************************************************
	 * check if the character at the cursors position is escaped with one or multiple backslashes
	 * (\, \\\, \\\\\ etc...).
	 *
	 * @return true if escaped, false otherwise
	 ***********************************************************************************************/
	isCurrentCharEscaped() {

		let backslashCount = 0;
		let tempPos = this.cursor-1;
		while( tempPos >= 0 && this.base.charAt(tempPos) === '\\') {
			backslashCount++;
			tempPos--;
		}

		if(backslashCount % 2 === 0) {
			return false;
		}

		return true;
	}


}
