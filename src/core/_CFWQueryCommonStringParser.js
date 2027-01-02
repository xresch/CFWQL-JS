/**************************************************************************************************************
 * Class contains common string parsers that parses string input into Query Result records
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { EnhancedJsonObject } from "./EnhancedJsonObject.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWHttpResponse } from "../runtime/cfw/CFWHttp.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaEnum } from "../runtime/java/JavaEnum.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";
import { Scanner, StringBuilder, Strings } from "../runtime/java/JavaUtils.js";

/*******************************************************************************
 * Enum for defining available String Parsers
 *******************************************************************************/
export class CFWQueryStringParserType extends JavaEnum {

	  static json = new CFWQueryStringParserType("json", 0, "Parse the whole response as a json object or array.");
	 static jsonlines = new CFWQueryStringParserType("jsonlines", 1, "Parse each line of the response as a json object.");
	 static html = new CFWQueryStringParserType("html", 2, "Parse the response as HTML and convert it into a flat table.");
	 static htmltables = new CFWQueryStringParserType("htmltables", 3, "Parse the response as HTML and extracts all table data found in the HTML.");
	 static htmltree = new CFWQueryStringParserType("htmltree", 4, "Parse the response as HTML and convert it into a json structure.");
	 static xml = new CFWQueryStringParserType("xml", 5, "Parse the response as XML and convert it into a flat table.");
	 static xmltree = new CFWQueryStringParserType("xmltree", 6, "Parse the response as XML and convert it into a json structure.");
	 static csv = new CFWQueryStringParserType("csv", 7, "Parse the response as comma-separated-values(CSV).");
	 static plain = new CFWQueryStringParserType("plain", 8, "Parse the response as plain text and convert it to a single record with field 'result'.");
	 static http = new CFWQueryStringParserType("http", 9, "Parse the response as HTTP and creates a single record containing either Plain HTML or if a full response is given: HTTP status, headers and body.");
	 static lines = new CFWQueryStringParserType("lines", 10, "Parse the response as text and return every line as its own record.");

	//==============================
	// Caches
	static enumNames = null;

	//==============================
	// Fields
	_shortDescription = null;

	//==============================
	// Constructor
	constructor(enumName, ordinal, shortDescription) {
	super(enumName, ordinal);
		this._shortDescription = shortDescription;
	}

	shortDescription() { return this._shortDescription; }

	//==============================
	// Returns a set with all names
	static getNames() {
		if(CFWQueryStringParserType.enumNames == null) {
			CFWQueryStringParserType.enumNames = new TreeSet();

			for(const unit of CFWQueryStringParserType.values()) {
				CFWQueryStringParserType.enumNames.add(unit.name());
			}
		}

		// return a clone
		return new TreeSet(CFWQueryStringParserType.enumNames);
	}

	//==============================
	// Check if enum exists by name
	static has(enumName) {
		return CFWQueryStringParserType.getNames().contains(enumName);
	}

	//==============================
	// Create a HTML List
	static getDescriptionHTMLList() {
		const builder = new StringBuilder();

		builder.append("<ul>");
			for(const type of CFWQueryStringParserType.values()) {
				builder.append("<li><b>"+type.toString()+":&nbsp;</b>"+type._shortDescription+"</li>");
			}
		builder.append("</ul>");
		return builder.toString();
	}

}

export class _CFWQueryCommonStringParser {


	/****************************************************************************
	 * Parse the string with the given Type
	 * @param type name of the type or a CFWQueryStringParserType
	 * @param data the string to parse, or a CFWHttpResponse
	 * @param csvSeparator the separator used for type csv
	 ****************************************************************************/
	static parse(type, data, csvSeparator = ",") {

		//------------------------------------
		// Resolve Type
		if( !(type instanceof CFWQueryStringParserType) ) {
			type = type.trim().toLowerCase();

			if( !CFWQueryStringParserType.has(type) ){
				CFW.Messages.addErrorMessage(" Parser Type: "+type+"' is not known."
							+" Available options: "+CFW.JSON.toJSON( CFWQueryStringParserType.getNames()) );
				return new ArrayList();
			}

			type = CFWQueryStringParserType.valueOf(type);
		}

		//------------------------------------
		// Handle HTTP Response
		if(data instanceof CFWHttpResponse) {
			if(type === CFWQueryStringParserType.http) {
				return _CFWQueryCommonStringParser.parseAsHTTP(data);
			}
			data = data.getResponseBody();
		}

		//------------------------------------
		// Parse
		switch(type) {

			case CFWQueryStringParserType.json:			return _CFWQueryCommonStringParser.parseAsJson(data);
			case CFWQueryStringParserType.jsonlines:	return _CFWQueryCommonStringParser.parseAsJsonLines(data);
			case CFWQueryStringParserType.html:			return _CFWQueryCommonStringParser.parseAsHTML(data);
			case CFWQueryStringParserType.htmltables:	return _CFWQueryCommonStringParser.parseAsHTMLTables(data);
			case CFWQueryStringParserType.htmltree:		return _CFWQueryCommonStringParser.parseAsHTMLTree(data);
			case CFWQueryStringParserType.xml:			return _CFWQueryCommonStringParser.parseAsXML(data);
			case CFWQueryStringParserType.xmltree:		return _CFWQueryCommonStringParser.parseAsXMLTree(data);
			case CFWQueryStringParserType.csv:			return _CFWQueryCommonStringParser.parseAsCSV(data, csvSeparator);
			case CFWQueryStringParserType.plain:		return _CFWQueryCommonStringParser.parseAsPlain(data);
			case CFWQueryStringParserType.lines:		return _CFWQueryCommonStringParser.parseAsLines(data);

			// Fall back to Plain
			case CFWQueryStringParserType.http:			return _CFWQueryCommonStringParser.parseAsPlain(data);

		}

		return new ArrayList();
	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsJsonLines(data) {

		const result = new ArrayList();

		const scanner = new Scanner(data.trim());

		while(scanner.hasNextLine()) {

			const line = scanner.nextLine();
			result.addAll(_CFWQueryCommonStringParser.parseAsJson(line));
		}

		return result;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsJson(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data
		let element;

		element = CFW.JSON.fromJson(data);

		//------------------------------------
		// Handle Object
		if(element.isJsonObject()) {

			result.add( new EnhancedJsonObject(element.getAsJsonObject()) );
			return result;
		}

		//------------------------------------
		// Handle Array
		if(element.isJsonArray()) {

			for(const current of element.getAsJsonArray()) {
				if(current.isJsonObject()) {
					result.add( new EnhancedJsonObject(current.getAsJsonObject()) );
				}
			}

		}

		return result;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsXML(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data

		const document = CFW.XML.parseToDocument(data);
		const array = CFW.XML.convertDocumentToJson(document, "", true);

		for(const element of array) {
			const object = new EnhancedJsonObject(element.getAsJsonObject());
			result.add( object );
		}

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsCSV(data, separator) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data
		const array = CFW.CSV.toJsonArray(data, separator, false, true);

		for(const element of array) {
			const object = new EnhancedJsonObject(element.getAsJsonObject());
			result.add( object );
		}

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsXMLTree(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data
		const document = CFW.XML.parseToDocument(data);
		const array = CFW.XML.convertDocumentToJson(document, "", false);

		for(const element of array) {
			const object = new EnhancedJsonObject(element.getAsJsonObject());
			result.add( object );
		}

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsHTML(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data
		const document = CFW.HTML.parseToDocument(data);
		const array = CFW.HTML.convertDocumentToJson(document, "", true);

		for(const element of array) {
			const object = new EnhancedJsonObject(element.getAsJsonObject());
			result.add( object );
		}

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsHTMLTree(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data

		const document = CFW.HTML.parseToDocument(data);
		const array = CFW.HTML.convertDocumentToJson(document, "", false);

		for(const element of array) {
			const object = new EnhancedJsonObject(element.getAsJsonObject());
			result.add( object );
		}

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsHTMLTables(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data
		const document = CFW.HTML.parseToDocument(data);
		const array = CFW.HTML.extractTablesAsJsonArray(document);

		for(const element of array) {
			const object = new EnhancedJsonObject(element.getAsJsonObject());
			result.add( object );
		}

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsPlain(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data
		const object = new EnhancedJsonObject();
		object.addProperty("result", data);
		result.add( object );

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsLines(data) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data

		if(!Strings.isNullOrEmpty(data)) {

			for(const line of JavaRegex.split(data, "\n\r|\n")){
				const object = new EnhancedJsonObject();
				object.addProperty("line", line);
				result.add( object );
			}
		}

		return result;

	}

	/******************************************************************
	 *
	 ******************************************************************/
	static parseAsHTTP(response) {

		const result = new ArrayList();

		//------------------------------------
		// Parse Data
		const object = new EnhancedJsonObject();
		object.addProperty("url", response.getURL().toString());
		object.addProperty("status", response.getStatus());
		object.addProperty("duration", response.getDuration());
		object.add("headers", response.getHeadersAsJson());
		object.addProperty("body", response.getResponseBody());
		result.add( object );

		return result;

	}


}
