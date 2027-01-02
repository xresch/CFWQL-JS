/**************************************************************************************************************
 * The old tokenizer of the Java project. Splits a text by delimiters, and ignores delimiters inside of quotes.
 * Queries are split by the class CFWQueryTokenizer.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWToken } from "./CFWToken.js";
import { CFWTokenText } from "./CFWTokenText.js";
import { ArrayList } from "../../runtime/java/JavaCollections.js";
import { ParseException } from "../../runtime/java/JavaExceptions.js";
import { JavaString } from "../../runtime/java/JavaUtils.js";

export class QuoteSensitiveTokenizer {

	textToParse = null;

	charArray = null;
	lastCutPosition = 0;

	handleQuotes = true;

	constructor(textToParse) {
		this.textToParse = textToParse.trim();
		this.charArray = this.textToParse.split("");

	}

	/***********************************************************************************************
	 *
	 * @param splitterChars
	 * @return
	 * @throws ParseException
	 ***********************************************************************************************/
	getTokenStringsbyDelimiters(splitterChars) {

		let token = this.getNextToken(splitterChars);

		const tokensArray = new ArrayList();

		while(token != null) {
			tokensArray.add(token.getText());
			token = this.getNextToken(splitterChars);
		}

		return tokensArray;
	}

	/***********************************************************************************************
	 *
	 * @param splitterChars
	 * @return
	 * @throws ParseException
	 ***********************************************************************************************/
	getTokensbyDelimiters(splitterChars) {

		let token = this.getNextToken(splitterChars);

		const tokensArray = new ArrayList();

		while(token != null) {
			tokensArray.add(token);
			token = this.getNextToken(splitterChars);
		}

		return tokensArray;
	}

	/***********************************************************************************************
	 *
	 * @param delimiterChars
	 * @return
	 * @throws ParseException
	 ***********************************************************************************************/
	getNextToken(delimiterChars) {
		let currentPos = this.lastCutPosition;
		for( ;currentPos < this.charArray.length; currentPos++) {

			switch(this.charArray[currentPos]) {
				case '"':  		if(this.handleQuotes) { currentPos = this.skipQuotedText('"', currentPos); }
								break;
				case '\'': 		if(this.handleQuotes) { currentPos = this.skipQuotedText('\'', currentPos); }
								break;
				default:
					//---------------------------
					// handle if delimiter, else
					// move currentPos
					if(delimiterChars.contains(this.charArray[currentPos]) ) {
						let result;

						result = new CFWToken(JavaString.substring(this.textToParse, this.lastCutPosition, currentPos).trim());

						this.lastCutPosition = currentPos;

						//-------------------------
						//Skip subsequent delimiters
						while(delimiterChars.contains(this.charArray[this.lastCutPosition]) ) {
							this.lastCutPosition++;
						}
						return result;
					}
					break;
			}

		}

		//------------------------------
		// End of Text
		if(this.lastCutPosition !== currentPos && this.lastCutPosition < this.charArray.length) {
			const result = new CFWToken(this.textToParse.substring(this.lastCutPosition).trim());
			this.lastCutPosition = currentPos+1;
			return result;
		}
		//------------------------------
		// Return null if no more data
		return null;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	skipQuotedText(quoteChar, currentPos) {
		const quotedText = this.getQuotedText(quoteChar, currentPos).getText();
		return currentPos + quotedText.length+1;
	}

	/***********************************************************************************************
	 * Parses a quoted text.
	 * @param currentPos has to be on a position representing quoteChar
	 * @param quoteChar either single or double quote
	 ***********************************************************************************************/
	getQuotedText(quoteChar, currentPos) {
		let isQuoteOpen = true;
		const startPos = currentPos;
		while(isQuoteOpen && currentPos < this.charArray.length-1) {
			currentPos++;

			if(currentPos >= this.charArray.length) {
				throw new ParseException("Unbalanced Quotes!", currentPos);
			}

			if(this.charArray[currentPos] === quoteChar) {
				let backslashCount = 0;
				let tempPos = currentPos-1;
				while(this.charArray[tempPos] === '\\') {
					backslashCount++;
					tempPos--;
				}

				if(backslashCount % 2 === 0) {
					isQuoteOpen = false;
				}
			}

		}

		return new CFWTokenText(JavaString.substring(this.textToParse, startPos, currentPos-1)).wasQuoted(true);
	}
}
