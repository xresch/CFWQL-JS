/**************************************************************************************************************
 * Collection of static methods to handle text.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { JsonArray } from "../gson/Gson.js";
import { ArrayList, LinkedHashMap } from "../java/JavaCollections.js";
import { Character } from "../java/JavaNumbers.js";
import { Pattern } from "../java/JavaRegex.js";
import { JavaString, StringBuilder } from "../java/JavaUtils.js";

export class XRText {

	// compiled patterns, used to not compile the same pattern for every record
	static regexPatternCache = new LinkedHashMap();
	static MAX_CACHED_PATTERNS = 10000;

	/*******************************************************************
	 * Will return a regex matcher for a pattern that applies the flags
	 * Pattern.MULTILINE and Pattern.DOTALL.
	 *******************************************************************/
	static getRegexMatcherCached(regex, textToMatch) {

		return XRText.getRegexPatternCached(regex).matcher(textToMatch);
	}

	/*******************************************************************
	 * Will return a regex pattern that also applies the flags
	 * Pattern.MULTILINE and Pattern.DOTALL.
	 *
	 *******************************************************************/
	static getRegexPatternCached(regex) {

		if(!XRText.regexPatternCache.containsKey(regex)) {
			const pattern = Pattern.compile(regex, Pattern.MULTILINE | Pattern.DOTALL);
			if(XRText.regexPatternCache.size() >= XRText.MAX_CACHED_PATTERNS) { XRText.regexPatternCache.clear(); }
			XRText.regexPatternCache.put(regex, pattern);
		}

		return XRText.regexPatternCache.get(regex);
	}

	/*******************************************************************
	 * For example, to extract the first part separated by "-" of an id:
	 * <ul>
	 * 		<li><b>ID:&nbsp;</b>420f2d3d-ed2d-4749-94e</li>
	 * 		<li><b>Method Call:&nbsp;</b>extractRegexFirst("-?([^-]+)", 0, ID )</li>
	 * 		<li><b>Result:&nbsp;</b>420f2d3d</li>
	 * </ul>
	 *
	 * @param regex the regular expression that contains regex groups
	 * @param groupIndex the index of the group, first group is 0
	 * @param valueToSearch the text to search through
	 *
	 * @return String the first match, or empty string if not found, never null
	 *******************************************************************/
	static extractRegexFirst(regex, groupIndex, valueToSearch) {

		const m = XRText.getRegexMatcherCached(regex, valueToSearch);
		while (m.find()) {

			if(m.groupCount() > groupIndex && groupIndex >= -1) {
				return m.group(groupIndex+1) ;
			}
		}

		return "";
	}

	/*******************************************************************
	 * Extracts multiple values from a string using regex and regex groups.
	 * For example, to extract the parts separated by "-" of an id:
	 * <ul>
	 * 		<li><b>ID:&nbsp;</b>420f2d3d-ed2d-4749-94e</li>
	 * 		<li><b>Method Call:&nbsp;</b>extractRegexAllAsJson("-?([^-]+)", 0, ID )</li>
	 * 		<li><b>Result:&nbsp;</b>["420f2d3d", "ed2d", "4749", "94e"]</li>
	 * </ul>
	 *
	 * @param regex the regular expression that contains regex groups
	 * @param groupIndex the index of the group, first group is 0
	 * @param valueToSearch the text to search through
	 *
	 * @return ArrayList of strings, empty if no matches, never null
	 *******************************************************************/
	static extractRegexAllAsJson(regex, groupIndex, valueToSearch) {

		const result = new JsonArray();
		const m = XRText.getRegexMatcherCached(regex, valueToSearch);
		while (m.find()) {

			if(m.groupCount() > groupIndex && groupIndex >= -1) {
				result.add( m.group(groupIndex+1) );
			}
		}

		return result;
	}


	/*******************************************************************
	 * For example, to extract the parts separated by "-" of an id:
	 * <ul>
	 * 		<li><b>Text:&nbsp;</b>"a} {bb} ccc} {dddd}"</li>
	 * 		<li><b>Method Call:&nbsp;</b>extractBounds("{", "}", Text) # </li>
	 * 		<li><b>Result:&nbsp;</b>["bb", "dddd"]</li>
	 * </ul>
	 *
	 * @param left the left bound for the extraction
	 * @param right the right bound for the extraction
	 * @param searchThis the text to search through
	 *
	 * @return ArrayList of strings, empty if no matches, never null
	 *******************************************************************/
	static extractBounds(left, right, searchThis) {

		//-------------------------
		// Prepare Variables
		const boundsEquals = (left === right);

		//-------------------------
		// Start Index
		let startIndex = 1;
		if(boundsEquals) {
			startIndex = searchThis.indexOf(left, 0)+1;
		}

		//-------------------------
		// Extraction Loop
		// Search first for the rightBound and then backwards for the leftBound.
		// This will prevent to run into false positives on the left bound and getting unexpected long extractions.
		const results = new ArrayList();
		let rightIndex = searchThis.indexOf(right, startIndex); // start at one, as right index cannot be at the start of the string
		while(rightIndex !== -1) {

			//----------------------------
			// Find Left
			let leftIndex = searchThis.lastIndexOf(left, rightIndex-1);

			//----------------------------
			// Extract
			if(leftIndex !== -1) {
				leftIndex += left.length;
				// throws an exception if the bounds overlap, for example "ab" and "b" in the text "xab"
				const extracted = JavaString.substring(searchThis, leftIndex, rightIndex);
				results.add(extracted);
			}

			//----------------------------
			// Prepare next Round
			searchThis = searchThis.substring(rightIndex); // substring to remove already found results.
			rightIndex = searchThis.indexOf(right, 1);
		}

		return results;
	}



	/*******************************************************************
	 *
	 *******************************************************************/
	static arrayToLowercase(list) {
		const lower = new ArrayList();

		for(const entry of list) {

			if(entry != null) {
				lower.add(entry.toLowerCase());
			}else {
				lower.add(null);
			}

		}

		return lower;
	}

	/*******************************************************************
	 *
	 *******************************************************************/
	static isDigit(ch) {
        return ((ch >= "0") && (ch <= "9"));
    }

	/*******************************************************************
	 * Removes the character from the start and end of the string.
	 *
	 * @param text the text to be trimmed
	 * @param quoteChar the character to remove
	 * @param mustBeBoth true if it has to be at both start&end to be replaced
	 *
	 *******************************************************************/
	static trimCharFromText(text, quoteChar, mustBeBoth) {
		// Remove quotes at start/end
		if(mustBeBoth) {
			if(text.startsWith(""+quoteChar)
			&& text.endsWith(""+quoteChar)) {
				text = text.substring(1);
				text = text.substring(0, text.length -1);
			}
		}else {
			if(text.startsWith(""+quoteChar)) { text = text.substring(1); }
			if(text.endsWith(""+quoteChar)) { text = text.substring(0, text.length -1); }
		}

		return text;
	}

	/*******************************************************************
	 * Checks if the current character at the cursor is escaped with \.
	 * This method also checks for escaped backslashes.
	 *
	 * @param text the text to check
	 * @param cursor the position of the character
	 *
	 *******************************************************************/
	static isCharacterEscaped(text, cursor) {

		let count = 0;
		while(cursor >= 0 ) {
		  cursor--;
		  if(text.charAt(cursor) === '\\' ) { count++; }
		  else{ break; }
		}

		return   (count % 2) !== 0 ;

	}

	/*******************************************************************
	 * This Method sorts with the following in mind:
	 *   - Numbers in strings are in order
	 *   - Lower and uppercase letters of same char are next to each other
	 *
	 *******************************************************************/
	static compareStringsAlphanum(val1, val2) {

		if (val1 == null) 	{ return 1; }
		if (val2 == null) 	{ return -1; }
		if (val1 === val2)		{ return 0;  }

		const len1 = val1.trimEnd().length;
		const len2 = val2.trimEnd().length;

		const lim = Math.min(len1, len2);

		//------------------------------
        // Iterate until
		for (let i = 0; i < lim; i++) {
            let c1 = val1.charAt(i);
            let c2 = val2.charAt(i);

            //------------------------------
            // Compare As Digits if both digits
            if(XRText.isDigit(c1) && XRText.isDigit(c2)) {

        		let digits1 = 0;
        		let digits2 = 0;

        		// ------- Get first number ------
        		let k1 = i+1;
        		for( ; k1 < len1 && XRText.isDigit(c1); k1++ ) {
        			digits1 = (digits1*10) + Character.digit(c1, 10);
            		c1 = val1.charAt(k1);
        		}

        		// ------- Get second number ------
        		let k2 = i+1;
        		for( ; k2 < len2 && XRText.isDigit(c2); k2++ ) {
        			digits2 = (digits2*10) + Character.digit(c2, 10);
        			c2 = val2.charAt(k2);
        		}

        		// ------- compare numbers ------
        		if(digits1 !== digits2) {
        			if(digits1 < digits2) {
        				return -1;
        			}else {
        				return 1;
        			}

        		}else {
        			// set i to lower digit end
        			i = Math.min(k1, k2);
        		}

        	}

            //------------------------------
            // Compare As Characters
            if (c1 !== c2) {

            	//------------------------------
                // Keep same chars lower/uppercase together
            	if(Character.toUpperCase(c1) === Character.toUpperCase(c2)) {
            		if(Character.isLowerCase(c1)) {
            			return 1;
            		}else {
            			return -1;
            		}
            	}

            	return Character.toUpperCase(c1).charCodeAt(0) - Character.toUpperCase(c2).charCodeAt(0);
            }
        }

        return len1 - len2;
	}

	/*******************************************************************
	 *
	 *******************************************************************/
	static stacktraceToString(throwable) {

		if(throwable == null) { return ""; }

		const buffer = new StringBuilder();
		buffer.append(throwable.constructor.name);
		buffer.append(": ");
		buffer.append(throwable.message);

		// first lines of the stack are the name and the message
		const stacktrace = (throwable.stack ?? "").split("\n").filter(line => /^\s*at |@/.test(line));

		for(const element of stacktrace){
			buffer.append(" <br/>  at ");
			buffer.append(element.trim().replace(/^at /, ""));
		}

		return buffer.toString();
	}


}
