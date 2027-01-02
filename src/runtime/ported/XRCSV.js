/**************************************************************************************************************
 * Collection of static methods to handle CSV input.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFW } from "../cfw/CFW.js";
import { CFWLog } from "../cfw/CFWLog.js";
import { JsonArray, JsonNull, JsonObject, JsonPrimitive } from "../gson/Gson.js";
import { ArrayList } from "../java/JavaCollections.js";
import { JavaString, Scanner, Strings } from "../java/JavaUtils.js";

export class XRCSV {

	static logger = CFWLog.getLogger(XRCSV.name);

	/*******************************************************************
	 * Splits a row of a CSV record while being aware of quotes.
	 * The method will act as follows:
	 * <ul>
	 * 		<li><b>Separators:&nbsp;</b> Can be one character or a sequence of characters. Does not support regex.</li>
	 * 		<li><b>Double Quotes:&nbsp;</b> Can be used to wrap values to allow it to contain separators. Quotes inside can be escaped using '\';  </li>
	 * 		<li><b>Blanks:&nbsp;</b>Blanks at beginning and end of a values are ignored, except if a value is quoted.</li>
	 * 		<li><b>Skipped Values:&nbsp;</b> If two separators follow each other(with or without blanks in between), the value is considered skipped and will be returned as null. </li>
	 * 		<li><b>Skipped First&Last:&nbsp;</b>If a record starts/ends with a separator, the first/last value will be considered skipped  and will be returned as null.  </li>
	 * </ul>
	 *
	 * @param csvRecord a single line of CSV data
	 * @param separator the separator, can be multiple characters, does not support regex
	 *******************************************************************/
	static splitCSVQuotesAware(separator, csvRecord) {

		//-----------------------------
		// Variables
		let previous = '½'; 	// the last character, initialized with random character, only used to check for escaping with '\'
		let current;			// the current character
		const separatorFirstChar = JavaString.charAt(separator, 0, "The separator for CSV data must not be empty."); // performance improvement, check first char instead of doing a substring every time
		let cursor = 0;			// position in parsing
		let startPos = -1; 		// used as starting position of a value
		let separatorSkipped = false; // used to detect subsequent separators

		const result = new ArrayList();

		const line = csvRecord.trim();
		const LENGTH = line.length;

		//-----------------------------
		// Check first value omitted
		if(line.startsWith(separator)) {
			result.add(null);
			separatorSkipped = true;
			cursor += separator.length;

		}

		//-----------------------------
		// Parse CSV Record
		outer:
		while( cursor < LENGTH ) {

			if(cursor > 0) { previous = line.charAt(cursor-1); }
			current = line.charAt(cursor);

			//----------------------------
			// Skip Blanks
			while(current === ' ') { current = line.charAt(++cursor); }


			//----------------------------
			// Grab Quoted Text
			let isQuoted = false;

			if(current === '"') {
				isQuoted = true;
				//----------------------------
				// Prevent Endless Loops
				if(cursor === LENGTH-1) {
					break outer;
				}

				//----------------------------
				// Loop Content
				separatorSkipped = false;
				startPos = cursor;

				inner:
				while(cursor < LENGTH-1 ) {

					previous = current;
					current = line.charAt(++cursor);

					if(current === '"') {

						//----------------------------
						// Check Might be Escape Character
						if(cursor < LENGTH-1) {
							const next = line.charAt(cursor+1);
							if(next === '"') {
								continue;
							}
						}

						//----------------------------
						// Check is Escaped
						let escapeCount = 0;
						if(previous === '"') {

							let i = cursor-1;
							for(; i > startPos; i--) {
								if(line.charAt(i) === previous) {
									escapeCount++;
								}else {
									break;
								}
							}
							if(line.charAt(i) === '\\') {
								escapeCount--;
							}
						}else if(previous === '\\') {

							let i = cursor-1;
							for(; i > startPos; i--) {
								if(line.charAt(i) === '\\') {
									escapeCount++;
								}else {
									break;
								}
							}
						}

						const isEscaped = (escapeCount % 2 !== 0);
						if(isEscaped) {
							continue;
						}

						//----------------------------
						// Extract Column Value
						const potentialEscapedQuotes = JavaString.substring(line, startPos+1, cursor);
						const noEscapes = potentialEscapedQuotes.replaceAll("\"\"", "\"").replaceAll("\\\"", "\"");
						result.add(noEscapes);
						cursor++;
						if(cursor < LENGTH ) {
							break inner;
						}else {
							break outer;
						}
					}

				}
			}

			//----------------------------
			// Skip Blanks
			current = line.charAt(cursor);
			while(current === ' ') { current = line.charAt(++cursor); }

			//----------------------------
			// Skip Separator
			current = line.charAt(cursor);
			if(current === separatorFirstChar
			&& line.substring(cursor).startsWith(separator) ) {
				cursor += separator.length;
				if(separatorSkipped) {
					result.add(null);
				}
				separatorSkipped = true;
				continue;
			}else {
				separatorSkipped = false;
			}

			//----------------------------
			// Grab Separated Text
			startPos = cursor;
			while(cursor < LENGTH ) {
				separatorSkipped = false;
				current = line.charAt(cursor);

				if(current === '"' && isQuoted ) { break; } // break and go let quotes section do the work

				if(current === separatorFirstChar
				&& line.substring(cursor).startsWith(separator)) {
					result.add(JavaString.substring(line, startPos, cursor).trim());
					//cursor++;
					break;
				}

				cursor++;
			}

			//----------------------------
			// Grab Last
			if(cursor >= LENGTH) {
				result.add(JavaString.substring(line, startPos, cursor).trim());
				break;
			}
		}

		//-----------------------------
		// Check Last Value omitted
		if(line.endsWith(separator)) {
			result.add(null);
			cursor += separator.length;
		}

		return result;
	}

	/*************************************************************************************
	 * Creates a JsonArray containing JsonObjects from a CSV string.
	 * First line has to be a header with column names. Column names will be used as field names.
	 * This method supports the use of quotes for field values and escaped quotes (\")
	 * inside of quotes.
	 * If a CSV record has more columns than the header row the additional columns will
	 * be ignored.
	 *
	 * @param csv the CSV multi-line string including a header
	 * @param separator the separator, one or multiple characters, does not support regex
	 * @param makeFieldsLowercase set to true to make fieldnames lowercase, useful to make
	 *        user input more save and stable to process.
	 * @param parseJsonStrings if set to true, attempts to convert values starting with either
	 *       "{" or "[" to a JsonObject or JsonArray.
	 *
	 *************************************************************************************/
	static toJsonArray(csv, separator, makeFieldsLowercase, parseJsonStrings) {

		//----------------------------
		// Skip if Empty
		if(Strings.isBlank(csv)) {
			return new JsonArray();
		}

		//----------------------------
		// Create Scanner
		const scanner = new Scanner(csv.trim());

		//----------------------------
		// Skip if Empty
		if(!scanner.hasNext()) {
			scanner.close();
			return new JsonArray();
		}

		//----------------------------
		// Get Headers
		const header = scanner.nextLine();

		let headerArray = XRCSV.splitCSVQuotesAware(separator, header);

		if(makeFieldsLowercase) {
			headerArray = CFW.Text.arrayToLowercase(headerArray);
		}

		//----------------------------
		// Get CSV
		return XRCSV.readRecords(separator, headerArray, parseJsonStrings, scanner);

	}

	/*************************************************************************************
	 * Creates a JsonElement from a CSV string.
	 * This will either:
	 * 	- Return an empty JsonObject of there is no record
	 *  - Return the record as JsonObject if there is exactly one record
	 *  - Return an array if there is an array
	 *
	 * First line has to be a header with column names. Column names will be used as field names.
	 * This method supports the use of quotes for field values and escaped quotes (\")
	 * inside of quotes.
	 * If a CSV record has more columns than the header row the additional columns will
	 * be ignored.
	 *
	 * @param csv the CSV multi-line string including a header
	 * @param separator the separator, one or multiple characters, does not support regex
	 * @param makeFieldsLowercase set to true to make fieldnames lowercase, useful to make
	 *        user input more save and stable to process.
	 * @param parseJsonStrings if set to true, attempts to convert values starting with either
	 *       "{" or "[" to a JsonObject or JsonArray.
	 *
	 *************************************************************************************/
	static toJsonElement(csv, separator, makeFieldsLowercase, parseJsonStrings) {

		return XRCSV.unwrap( XRCSV.toJsonArray(csv, separator, makeFieldsLowercase, parseJsonStrings) );

	}

	/*************************************************************************************
	 * Same as toJsonArray(), but for a CSV string without a header. In Java, this is a variant of
	 * toJsonArray() with other types of parameters.
	 *
	 * @param csv the CSV string, every line is a record
	 * @param separator the separator, one or multiple characters, does not support regex
	 * @param headerArray ArrayList with the names of the columns
	 * @param parseJsonStrings if set to true, attempts to convert values starting with either
	 *       "{" or "[" to a JsonObject or JsonArray.
	 *
	 *************************************************************************************/
	static toJsonArrayWithHeader(csv, separator, headerArray, parseJsonStrings) {

		const scanner = new Scanner(csv.trim());

		//----------------------------
		// Skip if Empty
		if(!scanner.hasNext()) {
			scanner.close();
			return new JsonArray();
		}

		return XRCSV.readRecords(separator, headerArray, parseJsonStrings, scanner);

	}

	/*************************************************************************************
	 * Same as toJsonElement(), but for a CSV string without a header. See toJsonArrayWithHeader().
	 *************************************************************************************/
	static toJsonElementWithHeader(csv, separator, headerArray, parseJsonStrings) {

		return XRCSV.unwrap( XRCSV.toJsonArrayWithHeader(csv, separator, headerArray, parseJsonStrings) );

	}

	/*************************************************************************************
	 * No record: an empty object. One record: only the record. Else the array.
	 *************************************************************************************/
	static unwrap(array) {

		if(array.isEmpty()) {
			return new JsonObject();
		}else if(array.size() === 1) {
			return array.get(0);
		}

		return array;

	}

	/*************************************************************************************
	 * Creates a JsonArray containing JsonObjects from a CSV string.
	 * First line has to be a header with column names. Column names will be used as field names.
	 * This method supports the use of quotes for field values and escaped quotes (\")
	 * inside of quotes.
	 * If a CSV record has more columns than the header row the additional columns will
	 * be ignored.
	 *
	 * @param csv the CSV multi-line string including a header
	 * @param separator the separator, one or multiple characters, does not support regex
	 * @param headerArray the headers for the CSV
	 * @param scanner that is used to parse through the lines of the CSV
	 * @param parseJsonStrings if set to true, attempts to convert values starting with either
	 *       "{" or "[" to a JsonObject or JsonArray.
	 *
	 *************************************************************************************/
	static readRecords(separator, headerArray, parseJsonStrings, scanner) {

		const result = new JsonArray();
		//----------------------------
		// Process Records
		while(scanner.hasNext()) {
			const csvRecord = scanner.nextLine();
			const valuesArray = XRCSV.splitCSVQuotesAware(separator, csvRecord);

			const object = new JsonObject();
			for(let i = 0 ; i < headerArray.size(); i++) {
				const fieldname = headerArray.get(i);

				let value = JsonNull.INSTANCE;

				if(i < valuesArray.size()) {
					const valueString = valuesArray.get(i);

					if(valueString != null) {
						value = new JsonPrimitive(valueString);

						if(parseJsonStrings
						&& (  valueString.startsWith("{")
						   || valueString.startsWith("[")
						   )
						){
							try {
								value = CFW.JSON.fromJson(valueString);
							}catch(e) {
								new CFWLog(XRCSV.logger).silent(true).severe("JSON from CSV: error while parsing: "+e.message, e);
							}
						}
					}
				}

				object.add(fieldname, value);

			}

			result.add(object);
		}

		scanner.close();
		return result;
	}

}
