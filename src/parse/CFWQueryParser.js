/**************************************************************************************************************
 * QUERY SYNTAX DOCUMENTATION
 * ==========================
 * Given in more or less Backus–Naur form with regular expressions:
 *   - "*" stands for 0 to any number of repetitions
 *   - "+" stands for 1 to any number of repetitions
 *   - "?" stands for optional, or sometimes not neccessary(e.g. semicolon between repetitions when there is no repetition)
 *
 * EBNF (more or less)
 * --------------------
	query ::= (command)* (";" query)?
	command ::= "|" identifier params
	params ::= param+
	param ::= key "=" value | key | value | expression
	key ::= value
	value ::= literal | function-call | expression | group | array | object
	function-call ::= function-name "(" params ")"
	function-name ::= identifier
	expression ::= value (operator expression)?
	group ::= "(" value ")"
	array ::= "[" array-elements "]"
	array-elements ::= value ("," array-elements)?
	object ::= "{" object-members "}"
	object-members ::= key-value-pair ("," object-members)?
	key-value-pair ::= object-key ":" value
	object-key ::= '"' string-content '"'
	operator ::= "==" | "!=" | "~=" | "<=" | ">=" | "<" | ">"
	identifier ::= letter identifier-rest*
	identifier-rest ::= letter | digit | "_"
	literal ::= number | string | boolean | null
	number ::= digit+
	string ::= '"' string-content '"' | "'" string-content "'" | "`" string-content "`"
	string-content ::= character+
	boolean ::= "true" | "false"
	null ::= "null"
	digit ::= "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"
	letter ::= "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m" | "n" | "o" | "p" | "q" | "r" | "s" | "t" | "u" | "v" | "w" | "x" | "y" | "z" | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M" | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U" | "V" | "W" | "X" | "Y" | "Z"
	text ::= character+
	character ::= letter | digit | symbol
	symbol ::= "." | "," | ";" | ":" | "!" | "?" | "+" | "-" | "*" | "/" | "=" | "<" | ">" | "(" | ")" | "[" | "]" | "{" | "}" | "|" | "&" | "^" | "%" | "$" | "#" | "@" | "~" | "`" | "\\" | '"' | "'"
	member-access ::= access-identifier "[" value "]" | access-identifier "." access-identifier
	access-identifier ::= string | string-content | member-access
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandFormatField, FieldFormatterName } from "../commands/CFWQueryCommandFormatField.js";
import { CFWQueryCommandSource } from "../commands/CFWQueryCommandSource.js";
import { CFWInternalQuery } from "../core/CFWInternalQuery.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQueryContext } from "../core/CFWQueryContext.js";
import { CFWQueryResult } from "../core/CFWQueryResult.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { CFWQueryTokenType } from "./CFWQueryToken.js";
import { CFWQueryTokenizer } from "./CFWQueryTokenizer.js";
import { QueryPart } from "./QueryPart.js";
import { QueryPartArray } from "./QueryPartArray.js";
import { QueryPartAssignment } from "./QueryPartAssignment.js";
import { QueryPartBinaryExpression } from "./QueryPartBinaryExpression.js";
import { QueryPartFunction } from "./QueryPartFunction.js";
import { QueryPartGroup } from "./QueryPartGroup.js";
import { QueryPartJsonMemberAccess } from "./QueryPartJsonMemberAccess.js";
import { QueryPartValue } from "./QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonArray, JsonNull, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, LinkedHashSet, Stack } from "../runtime/java/JavaCollections.js";
import { JavaEnum } from "../runtime/java/JavaEnum.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";
import { JavaString, StringBuilder, Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryParserContext extends JavaEnum {
	static DEFAULT = new CFWQueryParserContext("DEFAULT", 0);
	static BINARY = new CFWQueryParserContext("BINARY", 1);
	static ARRAY = new CFWQueryParserContext("ARRAY", 2);
	static GROUP = new CFWQueryParserContext("GROUP", 3);
	static FUNCTION = new CFWQueryParserContext("FUNCTION", 4);
	static JSON_MEMBER_ACCESS = new CFWQueryParserContext("JSON_MEMBER_ACCESS", 5);
}

// Stub Class to indicate end of arrays and groups during parsing
export class QueryPartEnd extends QueryPart {
	constructor(context) { super(); }
	determineValue(object) { return null; }
	createDebugObject(object) { return null; }
	clone() { return null; }
	setParentCommand(parent) { /*do nothing */}
}

export class CFWQueryParser {

	static logger = CFWLog.getLogger(CFWQueryParser.name);

	// contains the original query string
	query = null;

	// used to extract the queryString of the query under parsing
	lastSemicolonIndex = 0;

	// set to true to check if user has permissions to access the specified sources
	checkSourcePermissions = true;

	// the initial context to be copied to each instance of CFWQuery
	initialContext = null;
	doCloneContext = false;

	// the list of tokens after tokenizing the query string
	tokenlist = null;

	// the current Query instance under parsing
	currentQuery = null;

	// the context of currentQuery
	currentContext = null;

	// the parts of all queries, used for debugging, will contain CFWQueryCommand and CFWQueryPart
	allqueryParts = new ArrayList();

	// the parts of the currentQuery
	currentQueryParts = new ArrayList(); //initialized here so test cases don't run into nullpointer

	// cached instance
	static sourceCommandNames = null;

	// cursors
	_cursor = 0;
	lastCursor = 0;

	// counts how often the same cursor was detected, used to prevent endless looping
	endlessLoopPreventionCounter = 0;


	static KEYWORD_AND = "AND";
	static KEYWORD_OR = "OR";
	static KEYWORD_NOT = "NOT";

	_enableTracing = false;
	enableTrackParts = false;
	enableTrackTokens = false;

	traceArray = null;

	//Used for GIB!-Ea-stere-gg
	obedienceMessage = CFW.Random.messageOfObedience();

	//Manage open arrays and groups.
	contextStack = new Stack();


	/***********************************************************************************************
	 * Returns the names of the source command.
	 * Created on first use, as the command and the parser depend on each other.
	 ***********************************************************************************************/
	static getSourceCommandNames() {
		if(CFWQueryParser.sourceCommandNames == null) {
			CFWQueryParser.sourceCommandNames = new CFWQueryCommandSource(new CFWInternalQuery()).uniqueNameAndAliases();
		}
		return CFWQueryParser.sourceCommandNames;
	}

	/***********************************************************************************************
	 *
	 * @param initialContext (optional) with earliest, latest, timezoneOffset and checkPermission values.
	 * @param doCloneContext (optional) true if every query should get a clone of the initial context
	 ***********************************************************************************************/
	constructor(inputQuery, checkSourcePermissions, initialContext = null, doCloneContext = false) {

		//--------------------------------
		// Set Context
		if(initialContext == null) {
			initialContext = new CFWQueryContext();
		}

		initialContext.setFullQueryString(inputQuery);

		//--------------------------------
		// Set Parameters
		this.query = inputQuery;
		this.initialContext = initialContext;
		this.doCloneContext = doCloneContext;
		this.checkSourcePermissions = initialContext.checkPermissions();
		this._cursor = 0;

		//--------------------------------
		// Get Tokens
		this.tokenlist = new CFWQueryTokenizer(this.query, false, true)
				.keywords(CFWQueryParser.KEYWORD_AND
						, CFWQueryParser.KEYWORD_OR
						, CFWQueryParser.KEYWORD_NOT)
				.getAllTokens();

		//--------------------------------
		// Check Tracing Enabled
		if( ! Strings.isNullOrEmpty(inputQuery) ) {

			const firstLine = JavaRegex.split(inputQuery, "\n")[0].toUpperCase();
			if(firstLine.includes("#TRACE")) {
				this.enableTracing(true);
			};

			if(firstLine.includes("#PARTS")) {
				this.enableTrackParts = true;
			};

			if(firstLine.includes("#TOKENS")) {
				this.enableTrackTokens = true;
			};
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	enableTracing(enableTracing) {
		this._enableTracing = enableTracing;

		if(!enableTracing) {
			return this;
		}

		this.traceArray = new JsonArray();

		if(this.tokenlist != null) {

			this.addTrace("TokenCount", ""+this.tokenlist.size(), "");

			const tokenOverview = new StringBuilder();
			for(const token of this.tokenlist) {

				tokenOverview.append(token.type().toString()+"("+token.value()+"), ");
			}

			this.addTrace("TokenOverview", "", tokenOverview.toString());
		}
		return this;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isTracingEnabled() {
		return this._enableTracing;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isTrackPartsEnabled() {
		return this.enableTrackParts;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isTrackTokensEnabled() {
		return this.enableTrackTokens;
	}

	/***********************************************************************************************
	 * Add a trace object to the trace array.
	 * @param key a key for your trace
	 * @param value the value related to your key (use for smaller values)
	 * @param message for your trace (use for longer values)
	 ***********************************************************************************************/
	addTrace(key, value, message) {

		if(this._enableTracing) {

			const object = new JsonObject();

			//-------------------------------
			// Create Message
			let finalMessage = "";
			if(message != null) {

				if(!(message instanceof QueryPart)) {
					finalMessage = message.toString();
				}else{
					const debugObject = (message).createDebugObject(null);
					if(debugObject != null) {
						finalMessage = debugObject.toString();
					}
				}
			}

			//-------------------------------
			// Create Trace object
			object.addProperty("Key", 		(key != null) ? key.toString() : null);
			object.addProperty("Value", 	(value != null) ? value.toString() : null);
			object.addProperty("Message", 	finalMessage);
			object.addProperty("TokenPosition", this._cursor);

			if(this._cursor < this.tokenlist.size()) {
				const token = this.tokenlist.get(this._cursor);
				object.addProperty("nextTokenType", (token != null) ? token.type().toString()  : null);
				object.addProperty("nextTokenValue",(token != null) ? this.tokenlist.get(this._cursor).value()  : null);
			}

			this.traceArray.add(object);

		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTraceResults() {
		return this.traceArray;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTraceAsQueryResult() {

		const traceResult = new CFWQueryResult(new CFWQueryContext());
		const traceRecords = new ArrayList();

		//-----------------------------
		// Set Metadata
		traceResult.getMetadata().addProperty("name", "[#TRACE] Parsing");
		traceResult.getMetadata().addProperty("title", true);

		//-----------------------------
		// Create Trace Records
		if(this.traceArray != null) {
			for(const element of this.traceArray) {
				traceRecords.add(new EnhancedJsonObject(element.getAsJsonObject()));
			}
		}

		//-----------------------------
		// Set Detected Fieldnames
		if( ! traceRecords.isEmpty() ) {
			traceResult.setDetectedFields(traceRecords.get(0).keySet());
		}


		//-----------------------------
		// Return Result
		traceResult.setRecords(traceRecords);
		return traceResult;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getPartsAsQueryResult() {
		const partsResult = new CFWQueryResult(new CFWQueryContext());
		const partRecords = new ArrayList();

		//-----------------------------
		// Set Metadata
		partsResult.getMetadata().addProperty("name", "[#PARTS] List of Final Query Parts");
		partsResult.getMetadata().addProperty("title", true);

		//-----------------------------
		// Create Records
		for(const part of this.allqueryParts) {

			const partObject = new EnhancedJsonObject();
			partRecords.add(partObject);

			if(part instanceof QueryPart) {
				const queryPart = (part);
				const debugObject = queryPart.createDebugObject(null);

				partObject.add(
						QueryPart.FIELD_PARTTYPE
					  , debugObject.remove(QueryPart.FIELD_PARTTYPE)
				);
				partObject.add("value", debugObject);
				partObject.addProperty("originalText", queryPart.getOriginalQueryText());

			}else if(part instanceof CFWQueryCommand) {
				const command = part;
				partObject.addProperty(QueryPart.FIELD_PARTTYPE, "command");
				partObject.addProperty("value", command.getUniqueName());
				partObject.addProperty("originalText", "");
			}
		}

		//-----------------------------
		// Set Detected Fieldnames
		if( ! partRecords.isEmpty() ) {
			const detectedFields = new LinkedHashSet();
			detectedFields.add(QueryPart.FIELD_PARTTYPE);
			detectedFields.add("value");
			detectedFields.add("originalText");
			partsResult.setDetectedFields(detectedFields);
		}

		//============================================
		// Add Formatting
		try {
			CFWQueryCommandFormatField.addFormatterByName(partsResult.getQueryContext(), "value", FieldFormatterName.LIST.toString());

		}catch(e) {
			if(e instanceof ParseException) {
				new CFWLog(CFWQueryParser.logger).severe("Error while creating debug output: "+e.message, e);
			}else {
				throw e;
			}
		}

		//-----------------------------
		// Return Result
		partsResult.setRecords(partRecords);
		return partsResult;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTokensAsQueryResult() {
		const result = new CFWQueryResult(new CFWQueryContext());
		const partRecords = new ArrayList();

		//-----------------------------
		// Set Metadata
		result.getMetadata().addProperty("name", "[#TOKENS] List of Tokens");
		result.getMetadata().addProperty("title", true);

		//-----------------------------
		// Create Records
		for(const token of this.tokenlist) {

			const partObject = new EnhancedJsonObject(token.toJson());
			partRecords.add(partObject);

		}

		//-----------------------------
		// Set Detected Fieldnames
		if( ! partRecords.isEmpty() ) {
			result.setDetectedFields(partRecords.get(0).keySet());
		}

		//-----------------------------
		// Return Result
		result.setRecords(partRecords);
		return result;
	}


//	/***********************************************************************************************
//	 * Get the previous part from the array of parts.
//	 * Returns null of there is no previous part.
//	 ***********************************************************************************************/
//	private QueryPart getPreviousPart() {
//
//		QueryPart previousPart = null;
//		if( currentQueryParts.size() > 0) {
//			previousPart = currentQueryParts.remove(currentQueryParts.size()-1);
//		}
//
//		return previousPart;
//	}

	/***********************************************************************************************
	 * Pops the previous part from the array of parts.
	 * Returns null of there is no previous part.
	 ***********************************************************************************************/
	popPreviousPart() {

		let previousPart = null;
		if( this.currentQueryParts.size() > 0) {
			previousPart = this.currentQueryParts.removeAt(this.currentQueryParts.size()-1);
		}

		return previousPart;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	hasMoreTokens() {
		return this._cursor < this.tokenlist.size();

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	consumeToken() {
		this._cursor++;
		return this.tokenlist.get(this._cursor-1);

	}

	/***********************************************************************************************
	 * Returns the token which will be consumed next by consumeToken().
	 ***********************************************************************************************/
	lookahead() {
		return this.lookat(0);
	}
	/***********************************************************************************************
	 * Returns the token before the current token.
	 ***********************************************************************************************/
	lookbehind() {
		return this.lookat(-2);
	}

	/***********************************************************************************************
	 * Returns the token with a specific offset to the token that will be consumed next by consumeToken().
	 * Returns null if index is out of bounds.
	 *
	 * @param offset positive or negative value to specify offset. 0 is next, 1 is the one one after etc...
	 ***********************************************************************************************/
	lookat(offset) {
		const pos = this._cursor+offset;
		if(pos < 0 || pos >= this.tokenlist.size()) {
			return null;
		}
		return this.tokenlist.get(pos);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	cursor() {
		return this._cursor;

	}

	/***********************************************************************************************
	 * Entry method parsing the whole query String and returns an ArrayList of queries.
	 * Multiple Queries are separated by semicolon.
	 *
	 ***********************************************************************************************/
	parse() {

		new CFWLog(CFWQueryParser.logger).finer("Parsing Query: "+this.query);

		const queryList = new ArrayList();
		//-----------------------------------
		// Skip preceding semicolons
		if(this.hasMoreTokens() && this.lookahead().type() === CFWQueryTokenType.SIGN_SEMICOLON) {
			this.addTrace("Skip Preceeding Semicolon", "", "");
			this.consumeToken();
		}

		//-----------------------------------
		// Parse all queries separated by
		// SEMICOLON
		while(this.hasMoreTokens()) {

			const query = this.parseQuery();

			if( query != null && query.getCopyOfCommandList().size() > 0) {

				queryList.add(query);
			}

		}

		return queryList;
	}

	/***********************************************************************************************
	 * Method that parses a single query.
	 * It is recommended to use the parse()-method to parse a query that can contain multiple methods.
	 ***********************************************************************************************/
	parseQuery() {

		this.addTrace("Parse", "Query", "[START]");

		this.currentQuery = new CFWInternalQuery(this.initialContext, this.doCloneContext);
		this.currentContext = this.currentQuery.getContext();

		//-----------------------------------
		// Extract Current Query String
		if(this.hasMoreTokens()) {
			const startIndex = (this.lastSemicolonIndex === 0 ) ? 0 : this.lastSemicolonIndex+1;
			this.lastSemicolonIndex = this.query.indexOf(";", startIndex);
			this.lastSemicolonIndex = (this.lastSemicolonIndex !== -1) ? this.lastSemicolonIndex : this.query.length;
			const currentQueryString = JavaString.substring(this.query, startIndex, this.lastSemicolonIndex);
			//System.out.println("======= currentQueryString ========\n"+currentQueryString);
			this.currentContext.setOriginalQueryString(currentQueryString);
		}

		//-----------------------------------
		// Parse All Commands until Semicolon
		while(this.hasMoreTokens() && this.lookahead().type() !== CFWQueryTokenType.SIGN_SEMICOLON) {

			const command = this.parseQueryCommand(this.currentQuery);
			if(command != null) {
				this.currentQuery.addCommand(command);
			}
		}

		//-----------------------------------
		//Skip successive Semicolons
		while(this.hasMoreTokens() && this.lookahead().type() === CFWQueryTokenType.SIGN_SEMICOLON) {
			this.consumeToken();
		}

		this.addTrace("Parse", "Query", "[END]");
		return this.currentQuery;
	}

	/***********************************************************************************************
	 * Parses all commands with the specified names and returns them as a list.
	 *
	 ***********************************************************************************************/
	parseQuerySpecificCommands(...commandNames) {

		const result = new ArrayList();

		//------------------------------------
		// Make Lowercase Set
		const lowercaseCommands = new LinkedHashSet();

		for(const name of commandNames) {
			lowercaseCommands.add(name.toLowerCase());
		}

		//------------------------------------
		// Parse Specified Commands
		const pseudoQuery = new CFWInternalQuery();
		this.currentQuery = pseudoQuery;
		this.currentContext = pseudoQuery.getContext();
		while(this.hasMoreTokens()) {

			//------------------------------------
			// Skip preceding command separators '|'
			while(this.hasMoreTokens() && this.lookahead().type() !== CFWQueryTokenType.OPERATOR_OR) {
				this.consumeToken();
			}

			//------------------------------------
			// Skip preceding command separators '|'
			while(this.hasMoreTokens() && this.lookahead().type() === CFWQueryTokenType.OPERATOR_OR) {
				this.consumeToken();
			}

			if(this.hasMoreTokens() && this.lookahead().isString()) {
				const commandName = this.lookahead().value().toLowerCase();
				if(lowercaseCommands.contains(commandName)) {
					const command = this.parseQueryCommand(pseudoQuery);
					result.add(command);
				}
			}
		}

		return result;

	}
	/***********************************************************************************************
	 * Parses a single command
	 ***********************************************************************************************/
	parseQueryCommand(parentQuery) {

		//------------------------------------
		// Check Has More Tokens
		if(!this.hasMoreTokens()) {
			this.throwParseException("Query cannot end with a pipe symbol", 0);
		}

		//------------------------------------
		// Skip preceding command separators '|'
		while(this.hasMoreTokens() && this.lookahead().type() === CFWQueryTokenType.OPERATOR_OR) {
			this.consumeToken();
		}

		if(!this.hasMoreTokens()) {
			this.throwParseException("Query cannot end with a pipe symbol", 0);
		}

		//------------------------------------
		// Expect LITERAL_STRING
		// Command Name

		if(this.lookahead().isString()) {

			//------------------------------------
			// Get Command
			let commandNameToken = this.consumeToken();
			let commandName = commandNameToken.value();
			this.addTrace("Parse", "Command", "[START] "+commandName);
			//------------------------------------
			// GIB-Ea-stere-gg for Vincent Theus
			while((commandName.toLowerCase() === "gib")
				||((commandName.toLowerCase() === "gimme"))) {

				this.addTrace(commandName, commandName, commandName);

				if(!this.hasMoreTokens()) {
					this.throwParseException("Query cannot end with the super ultimate GIB as this would also end the universe.", 0);
				}else {
					CFW.Messages.addSuccessMessage(this.obedienceMessage);
					commandNameToken = this.consumeToken();
					commandName = commandNameToken.value();

					while((commandName === "!")) {
						if(!this.hasMoreTokens()) {
							this.throwParseException("Query cannot end with the super ultimate GIB as this would also end the universe.", 0);
						}else {
							commandNameToken = this.consumeToken();
							commandName = commandNameToken.value();
						}
					}
				}
			}

			//------------------------------------
			// Registry Check exists
			if(!CFW.Registry.Query.commandExists(commandName)) {
				this.throwParseException("Unknown command '"+commandName+"'.", 0);
			}

			//------------------------------------
			// Check if user has permission for
			// the source

			if (CFWQueryParser.getSourceCommandNames().includes(commandName)
			&& this.checkSourcePermissions) {

				const token = this.lookahead();

				if(token != null){
					const hasPermission = CFW.Registry.Query.checkSourcePermission(
							token.value(),
							CFW.Context.Request.getUser(false)
						);

					if(!hasPermission) {
						throw new ParseException("User does not have permission to use the source: "+token.value(), token.position());
					}
				}else {
					throw new ParseException("source: expected source name.", -1);
				}

			}


			//------------------------------------
			// Parse Parts Until End of Command ('|') or query (';')
			const parts = this.parseQueryParts();

			//------------------------------------
			// Create Command instance
			const command = CFW.Registry.Query.createCommandInstance(parentQuery, commandName);

			if(this.enableTrackParts) {
				this.allqueryParts.add(command);
				this.allqueryParts.addAll(parts);
			}

			for(const part of parts) {
				part.setParentCommand(command);
			}

			command.setQueryParts(this, parts);

			this.addTrace("Parse", "Command", "[END]");

			return command;
		}else {
			this.throwParseException("Expected command name.", 0);
		}

		this.addTrace("Parse", "Command", "[END] return null");
		return null;

	}


	/***********************************************************************************************
	 * Parse Parts Until End of Command ('|') or query (';')
	 ***********************************************************************************************/
	parseQueryParts() {

		this.currentQueryParts = new ArrayList();

		while(this.hasMoreTokens()
		   && this.lookahead().type() !== CFWQueryTokenType.OPERATOR_OR
		   && this.lookahead().type() !== CFWQueryTokenType.SIGN_SEMICOLON) {
				const part = this.parseQueryPart(CFWQueryParserContext.DEFAULT);
				this.currentQueryParts.add(part);
			this.addTrace("Parse", "Query Part", part);
		}

		return this.currentQueryParts;
	}

	/***********************************************************************************************
	 * Parses a query part.
	 * @param context TODO
	 ***********************************************************************************************/
	parseQueryPart(context) {

		const beginCursor = this._cursor;

		//------------------------------------------
		// Prevent endless loops and OutOfMemoryErrors
		if(this._cursor !== this.lastCursor) {
			this.endlessLoopPreventionCounter = 0;
			this.lastCursor = this._cursor;
		}else {
			this.endlessLoopPreventionCounter++;

			if(this.endlessLoopPreventionCounter >= 10 ) {
				throw new ParseException("Query Parser got stuck at a single cursor position and looped endlessly.", this._cursor);
			}
		}

		if(this.currentQueryParts.size() > 100000) {
			// should not be reached, just in case it ever does.
			throw new ParseException("Query Parser reached max number of allowed query parts(100'000). It's likely you started looping endlessly because of syntax errors.", this._cursor);
		}

		//------------------------------------------
		// Check Unexpected end of Query
		if(!this.hasMoreTokens()) {
			throw new ParseException("Unexpected end of query.", this._cursor);
		}

		//------------------------------------------
		// FIRST TOKEN: Expect anything that can
		// be part of an expression.
		// Do not expect anything that would create
		// a binary expression
		// No not consume any tokens in the switch
		// statement.
		let firstToken;;
		let firstPart = null;

		switch(this.lookahead().type()) {

			case CFWQueryTokenType.TEXT_SINGLE_QUOTES:
			case CFWQueryTokenType.TEXT_DOUBLE_QUOTES:
			case CFWQueryTokenType.TEXT_BACKTICKS:
			case CFWQueryTokenType.LITERAL_STRING:		firstToken = this.consumeToken();
										this.addTrace("Create Value Part", "String", firstToken.value());
										firstPart = QueryPartValue.newString(firstToken.value());
										break;

			case CFWQueryTokenType.LITERAL_BOOLEAN:		firstToken = this.consumeToken();
										this.addTrace("Create Value Part", "Boolean", firstToken.value());
										firstPart = QueryPartValue.newBoolean(firstToken.valueAsBoolean());
										break;

			case CFWQueryTokenType.LITERAL_NUMBER:		firstToken = this.consumeToken();
										this.addTrace("Create Value Part", "Number", firstToken.value());
										firstPart = QueryPartValue.newNumber(firstToken.valueAsNumber());
										break;

			case CFWQueryTokenType.NULL: 					firstToken = this.consumeToken();
										this.addTrace("Create Value Part", "NULL", firstToken.value());
										firstPart = QueryPartValue.newNull();
										break;

			//=======================================================
			// Negative Numbers
			//=======================================================
			case CFWQueryTokenType.OPERATOR_MINUS:
				firstToken = this.consumeToken();
				if( this.hasMoreTokens()
				&& this.lookahead().type() === CFWQueryTokenType.LITERAL_NUMBER ){
					const token = this.consumeToken();
					firstPart = QueryPartValue.newNumber(token.valueAsNumber().negate());
				}else {
					this.throwParseException("Unexpected '-'", firstToken.position());
				}

			break;

			//=======================================================
			// Create Function Part
			//=======================================================
			case CFWQueryTokenType.FUNCTION_NAME:
				firstToken = this.consumeToken();
				const functionName = firstToken.value();
				this.addTrace("Create Function Part", "Function", firstToken.value());

				const paramGroup = this.parseQueryPart(CFWQueryParserContext.FUNCTION);

				if(paramGroup instanceof QueryPartGroup) {
					firstPart = new QueryPartFunction(this.currentContext, functionName, paramGroup);

					if(this.lookahead() != null
					&& this.lookahead().type() === CFWQueryTokenType.SIGN_BRACE_SQUARE_OPEN) {
						firstPart = this.parseJsonMemberAccess(context, firstPart);
					}
				}else {
					this.throwParseException("expected parameters after function: "+functionName, firstToken.position());
				}

			break;


			//=======================================================
			// Create JSON Part
			//=======================================================
			case CFWQueryTokenType.SIGN_BRACE_CURLY_OPEN:

				firstToken = this.consumeToken();

				let openCount = 1;

				const jsonBuilder = new StringBuilder("{");
				while(openCount > 0 && this.hasMoreTokens()) {
					const token = this.consumeToken();

					//-------------------------------------------
					// handle string values
					if(token.type() === CFWQueryTokenType.TEXT_SINGLE_QUOTES
					|| token.type() === CFWQueryTokenType.TEXT_DOUBLE_QUOTES
					|| token.type() === CFWQueryTokenType.LITERAL_STRING) {
						//unescape first to avoid double escaping
						const unescaped = CFW.JSON.unescapeString(token.value());
						jsonBuilder.append("\""+CFW.JSON.escapeString(unescaped)+"\"");
						continue;
					}

					//-------------------------------------------
					// Handle others
					jsonBuilder.append(token.value());

					if(token.type() === CFWQueryTokenType.SIGN_BRACE_CURLY_OPEN) {
						openCount++;
					}else if(token.type() === CFWQueryTokenType.SIGN_BRACE_CURLY_CLOSE) {
						openCount--;
					}
				}

				firstPart = QueryPartValue.newJson(CFW.JSON.fromJson(jsonBuilder.toString()) );

			break;


			//=======================================================
			// Start Array Part
			//=======================================================
			case CFWQueryTokenType.SIGN_BRACE_SQUARE_OPEN:

				//--------------------------------------
				// Check is Previous Arrayable
				let isPreviousArrayable = false;
				const previousToken = this.lookat(-1);
				if(previousToken != null) {
					isPreviousArrayable =  previousToken.isStringOrText(true, true, true)
										 || previousToken.type() === CFWQueryTokenType.SIGN_BRACE_SQUARE_CLOSE
										 ;
				}

				//--------------------------------------
				// Start Array
				firstToken = this.consumeToken();

				this.contextStack.add(CFWQueryParserContext.ARRAY);
				this.addTrace("Start Part", "Open Array", firstToken.value());
				const arrayPart = new QueryPartArray(this.currentContext).isEmbracedArray(true);
				firstPart = arrayPart;

				const tempPart = this.parseQueryPart(CFWQueryParserContext.ARRAY);

				//--------------------------------------
				//Handle empty arrays and end of array
				if(tempPart != null && !(tempPart instanceof QueryPartEnd)) {
					arrayPart.add(tempPart);
				}

				//--------------------------------------
				// Close Array
				if(this.lookahead() != null
				&& this.lookahead().type() === CFWQueryTokenType.SIGN_BRACE_SQUARE_CLOSE) {
					//TODO check if this is needed >> contextStack.pop(CFWQueryParserContext.ARRAY);
					this.consumeToken();
				}

				//--------------------------------------
				// Check if the array is part of a JsonMemberAccess
				if(this.lookahead() != null
				&& this.lookahead().type() === CFWQueryTokenType.OPERATOR_DOT
				){
					this.consumeToken();
					firstPart = this.parseJsonMemberAccess(context, arrayPart);
				}

				//------------------------------
				// Handle Functions
				if(context === CFWQueryParserContext.FUNCTION) {
					return this.setQueryText(firstPart, beginCursor);
				}

				//--------------------------------------
				//Create member access if previous is string/function and current is array
				if(isPreviousArrayable && arrayPart.isIndex(null)) {

					const previousPart = this.popPreviousPart();
					firstPart = QueryPartJsonMemberAccess.createMemberAccess(this.currentContext, previousPart, firstPart);

//					QueryPart previousPart = popPreviousPart();
//					if(previousPart instanceof QueryPartAssignment) {
//						QueryPartAssignment assignmentPart = (QueryPartAssignment)previousPart;
//						QueryPart leftside = assignmentPart.getLeftSide();
//						QueryPart rightside = assignmentPart.getRightSide();
//						QueryPartJsonMemberAccess memberAccessPart = QueryPartJsonMemberAccess(currentContext, rightside, firstPart);
//						firstPart = new QueryPartAssignment(currentContext, leftside, memberAccessPart);
//					}else if(previousPart instanceof QueryPartBinaryExpression) {
//						QueryPartBinaryExpression expression = (QueryPartBinaryExpression)previousPart;
//						QueryPartJsonMemberAccess memberAccessPart = new QueryPartJsonMemberAccess(currentContext, expression.getRightSide(), firstPart);
//						firstPart = new QueryPartBinaryExpression(currentContext, expression.getLeftSide(), expression.getOperatorType(), memberAccessPart);
//					}else {
//						QueryPartJsonMemberAccess memberAccessPart = new QueryPartJsonMemberAccess(currentContext, previousPart, firstPart);
//						firstPart = memberAccessPart;
//					}
				}


			break;

			//=======================================================
			// End Array Part
			//=======================================================
			case CFWQueryTokenType.SIGN_BRACE_SQUARE_CLOSE:
				firstToken = this.consumeToken();
				this.addTrace("End Part", "Close Array", firstToken.value());
				const shouldBeArrayContext = this.contextStack.pop();
				if(shouldBeArrayContext !== CFWQueryParserContext.ARRAY) {
					this.throwParseException("Expected end of '"+shouldBeArrayContext+"' but found ']'", firstToken.position());
				}

			return this.setQueryText(new QueryPartEnd(null), beginCursor);

			//=======================================================
			// Parse Group Part
			//=======================================================
			case CFWQueryTokenType.SIGN_BRACE_ROUND_OPEN:
				firstToken = this.consumeToken();

				this.contextStack.add(CFWQueryParserContext.GROUP);
				this.addTrace("Start Part", "Group", firstToken.value());

				let groupMember = this.parseQueryPart(CFWQueryParserContext.GROUP);

				const startIndex = this.currentQueryParts.size();

				while( groupMember != null && !(groupMember instanceof QueryPartEnd) ) {

					this.currentQueryParts.add(groupMember);

					const nextToken = this.lookahead();
					if(nextToken != null) {
						//------------------------------
						// Break if next token is closing group
						if(nextToken.type() === CFWQueryTokenType.SIGN_BRACE_ROUND_CLOSE) {
							this.consumeToken();
							break;
						}

						//------------------------------
						// Parse Next Part
						groupMember = this.parseQueryPart(CFWQueryParserContext.GROUP);
					}else {
						this.throwParseException("A opening '(' is missing a matching ')', or a syntax error is preventing it. ", firstToken.position());
					}
				}

				//------------------------------
				// Steal all the parts from currentQueryParts
				const groupPart = new QueryPartGroup(this.currentContext);
				firstPart = groupPart;

				for(; startIndex < this.currentQueryParts.size(); ) {
					groupPart.add(this.currentQueryParts.removeAt(startIndex));
				}

				//------------------------------
				// Handle Functions
				if(context === CFWQueryParserContext.FUNCTION) {
					return this.setQueryText(firstPart, beginCursor);
				}

			break;

			//=======================================================
			// End of Group Part
			//=======================================================
			case CFWQueryTokenType.SIGN_BRACE_ROUND_CLOSE:
				firstToken = this.consumeToken();
				this.addTrace("End Part", "Group", firstToken.value());
				const shouldBeGroupContext = this.contextStack.pop();
				if(shouldBeGroupContext !== CFWQueryParserContext.GROUP) {
					this.throwParseException("Expected end of '"+shouldBeGroupContext+"' but found ')'", firstToken.position());
				}
			return this.setQueryText(new QueryPartEnd(null), beginCursor);


			case CFWQueryTokenType.KEYWORD:
				firstToken = this.consumeToken();
				const keyword = firstToken.value().toUpperCase();

				let lastPart = null;
				if( !(keyword === CFWQueryParser.KEYWORD_NOT) && this.currentQueryParts.size() > 0) {
					lastPart = this.popPreviousPart();
				}

				switch(keyword) {

					case CFWQueryParser.KEYWORD_AND: 	return this.setQueryText(this.parseBinaryExpressionPart(context, lastPart, CFWQueryTokenType.OPERATOR_AND, false ), beginCursor);
					case CFWQueryParser.KEYWORD_OR: 	return this.setQueryText(this.parseBinaryExpressionPart(context, lastPart, CFWQueryTokenType.OPERATOR_OR, false ), beginCursor);
										// Add a boolean as left side to not mess up the parsing, will not be used. Looks a bit ugly, and it is! ^^'
					case CFWQueryParser.KEYWORD_NOT: 	return this.setQueryText(this.parseBinaryExpressionPart(context, QueryPartValue.newBoolean(false), CFWQueryTokenType.OPERATOR_NOT, false ), beginCursor);
					default:			this.throwParseException("Unknown keyword:"+keyword, firstToken.position());
				}
			break;

//			case OPERATOR_NOT:
//
//				break;


			default:					//this.throwParseException("Unexpected token.", firstToken.position());
										break;

		}


		//########################################################################
		// NEXT TOKEN can be anything that would
		// create a binary expression or complete an expression
		//########################################################################
		let resultPart = firstPart;

		if(!this.hasMoreTokens()) { return this.setQueryText(resultPart, beginCursor); }
		//if(context == CFWQueryParserContext.BINARY) { return resultPart; }

		switch(this.lookahead().type()) {

			case CFWQueryTokenType.OPERATOR_OR:
			case CFWQueryTokenType.LITERAL_BOOLEAN:
			case CFWQueryTokenType.LITERAL_NUMBER:
			case CFWQueryTokenType.LITERAL_STRING:
			case CFWQueryTokenType.NULL:
					return this.setQueryText(resultPart, beginCursor);

			//------------------------------
			//End of Array Part
			case CFWQueryTokenType.SIGN_BRACE_SQUARE_CLOSE:
				this.addTrace("End Part", "Close Array", firstPart);


				this.contextStack.add(CFWQueryParserContext.ARRAY);

			return this.setQueryText(resultPart, beginCursor);

			//------------------------------
			//End of Group
			case CFWQueryTokenType.SIGN_BRACE_ROUND_CLOSE:
				this.addTrace("End Part", "Close Group", ")");
			return this.setQueryText(resultPart, beginCursor);


			//------------------------------
			// QueryPartAssignment
			case CFWQueryTokenType.OPERATOR_EQUAL:

				if(!this.contextStack.contains(CFWQueryParserContext.JSON_MEMBER_ACCESS)) {
					this.consumeToken();

					this.addTrace("Start Part", "Assignment", "");
					const rightside = this.parseQueryPart(context);
					if(firstPart == null) {
						firstPart = this.popPreviousPart();
					}
					resultPart = new QueryPartAssignment(this.currentContext, firstPart, rightside);
					this.addTrace("End Part", "Assignment", "");
				}
			break;

			//------------------------------
			// QueryPartArray
			case CFWQueryTokenType.SIGN_COMMA:
				if(context !== CFWQueryParserContext.BINARY) {
					if(firstPart == null) {
						firstPart = this.popPreviousPart();
					}
					resultPart = this.parseArrayPart(context, firstPart);
				}
			break;

			//------------------------------
			// QueryPartJsonMemberAccess
			case CFWQueryTokenType.OPERATOR_DOT:
				this.consumeToken();
				resultPart = this.parseJsonMemberAccess(context, firstPart);
			break;


			//------------------------------
			// Binary Operations
			//case OPERATOR_OR: not supported as pipe '|' is used as command separator, see keyword 'OR'
			case CFWQueryTokenType.OPERATOR_AND:				resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_AND, true ); break;
			case CFWQueryTokenType.OPERATOR_EQUAL_EQUAL:		resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_EQUAL_EQUAL, true ); break;
			case CFWQueryTokenType.OPERATOR_EQUAL_NOT:		resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_EQUAL_NOT, true ); break;
			case CFWQueryTokenType.OPERATOR_EQUAL_OR_GREATER:	resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_EQUAL_OR_GREATER, true ); break;
			case CFWQueryTokenType.OPERATOR_EQUAL_OR_LOWER:	resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_EQUAL_OR_LOWER, true ); break;
			case CFWQueryTokenType.OPERATOR_REGEX:			resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_REGEX, true ); break;
			case CFWQueryTokenType.OPERATOR_GREATERTHEN:		resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_GREATERTHEN, true ); break;
			case CFWQueryTokenType.OPERATOR_LOWERTHEN:		resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_LOWERTHEN, true ); break;
			case CFWQueryTokenType.OPERATOR_PLUS:				resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_PLUS, true ); break;
			case CFWQueryTokenType.OPERATOR_MINUS:			resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_MINUS, true ); break;
			case CFWQueryTokenType.OPERATOR_MULTIPLY:			resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_MULTIPLY, true ); break;
			case CFWQueryTokenType.OPERATOR_DIVIDE:			resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_DIVIDE, true ); break;
			case CFWQueryTokenType.OPERATOR_POWER:			resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_POWER, true ); break;
			case CFWQueryTokenType.OPERATOR_MODULO:			resultPart = this.parseBinaryExpressionPart(context, firstPart, CFWQueryTokenType.OPERATOR_MODULO, true ); break;
			case CFWQueryTokenType.OPERATOR_NOT:
				break;

			case CFWQueryTokenType.FUNCTION_NAME:
				break;


			case CFWQueryTokenType.SIGN_SEMICOLON:
				break;
			case CFWQueryTokenType.SPLIT:
				break;
			case CFWQueryTokenType.TEXT_DOUBLE_QUOTES:
				break;
			case CFWQueryTokenType.TEXT_SINGLE_QUOTES:
				break;
			case CFWQueryTokenType.UNKNOWN:
				break;
			default:
				break;

		}

		return this.setQueryText(resultPart, beginCursor);
	}

	/***********************************************************************************************
	 * Parses a JsonMemberAccess.
	 * @param consumeToken TODO
	 ***********************************************************************************************/
	parseJsonMemberAccess(context, firstPart) {

		this.addTrace("Start Part", "JsonMemberAccess", "");

		let memberAccessPart = null;

		while(this.hasMoreTokens()) {
			const lookahead = this.lookahead();
			if(lookahead.isStringOrText()
			|| lookahead.type() === CFWQueryTokenType.FUNCTION_NAME
			|| lookahead.type() === CFWQueryTokenType.SIGN_BRACE_SQUARE_OPEN) {

				//-------------------------------
				// Get Access Value
				let memberAccessValue = null;
				if(lookahead.isStringOrText()) {
					// Handle String Value
					const nextToken = this.consumeToken();
					memberAccessValue = QueryPartValue.newString(nextToken.value());
				}else {
					// Handle Array Part Value
					this.contextStack.add(CFWQueryParserContext.JSON_MEMBER_ACCESS);
						memberAccessValue = this.parseQueryPart(CFWQueryParserContext.JSON_MEMBER_ACCESS);
					this.contextStack.remove(CFWQueryParserContext.JSON_MEMBER_ACCESS);
				}

				//-------------------------------
				// Create MemberAccessPart
				if(memberAccessPart != null) {
					// nested parts during while-loop
					memberAccessPart = QueryPartJsonMemberAccess.createMemberAccess(this.currentContext, memberAccessPart, memberAccessValue);
				}else {
					memberAccessPart = QueryPartJsonMemberAccess.createMemberAccess(this.currentContext, firstPart, memberAccessValue);
				}

				//-------------------------------
				// Check is there another Dot
				if(this.hasMoreTokens() && this.lookahead().type() === CFWQueryTokenType.OPERATOR_DOT) {
					this.consumeToken();
				}else {
					break;
				}

			}else {
				this.throwParseException("Expected string, function or '[fieldname]' after dot operator '.'. ", this.cursor()-1);
			}

		}

		this.addTrace("End Part", "JsonMemberAccess", "");

		//------------------------------------
		// Return
		return memberAccessPart;


	}

	/***********************************************************************************************
	 * Parses an Array Part.
	 * @param consumeToken TODO
	 ***********************************************************************************************/
	parseArrayPart(context, firstPart) {

		this.addTrace("Proceed with Array", "Comma encountered", "");

		let firstArrayElement = firstPart;
		let secondArrayElement = null;
		while(this.lookahead() != null && this.lookahead().type() === CFWQueryTokenType.SIGN_COMMA) {
			this.consumeToken();
			secondArrayElement = this.parseQueryPart(context);
			firstArrayElement = new QueryPartArray(this.currentContext, firstArrayElement, secondArrayElement);
		}

		return firstArrayElement;
	}

	/***********************************************************************************************
	 * Creates a Binary Expression by parsing the Next Part of the expression.
	 * @param context TODO
	 * @param consumeToken TODO
	 ***********************************************************************************************/
	parseBinaryExpressionPart(context, expressionLeftPart, operatorType, consumeToken) {
		//-------------------------------------
		// Do Nothing when in JsonMember Context
		if(context === CFWQueryParserContext.JSON_MEMBER_ACCESS) {
			return expressionLeftPart;

		}


		this.addTrace("Start Part", "Binary Expression", operatorType);

			//-------------------------------------
			// Check firstPart
			if(expressionLeftPart == null) {
				expressionLeftPart = this.popPreviousPart();
			}

			//-------------------------------------
			// Consume Token
			if(consumeToken) { this.consumeToken(); }

			//-------------------------------------
			// Parse Part
			let expressionRightPart = this.parseQueryPart(CFWQueryParserContext.BINARY);

			//-------------------------------------
			// Parse All Subsequent Binary Operations
			while(this.hasMoreTokens()
			  && this.lookahead().type() !== CFWQueryTokenType.OPERATOR_EQUAL // used for assignments
			  && this.lookahead().type() !== CFWQueryTokenType.OPERATOR_DOT  // used for JsonMemberAccess
			  && this.lookahead().type() !== CFWQueryTokenType.OPERATOR_OR  // used for piping commands
			  && this.lookahead().type().name().startsWith("OPERATOR_")   // any other is used for binary expressions
			  ){
				this.currentQueryParts.add(expressionRightPart);
				expressionRightPart = this.parseQueryPart(CFWQueryParserContext.BINARY);
				//CFWQueryToken binaryOperator = this.consumeToken();
				//expressionRightPart = parseBinaryExpressionPart(context, expressionRightPart, binaryOperator.type(), false );
			}


			//-------------------------------------
			// Check Assignment Part
			let resultPart;

			if( ! (expressionLeftPart instanceof QueryPartAssignment) ) {
				resultPart = new QueryPartBinaryExpression(this.currentContext, expressionLeftPart, operatorType, expressionRightPart);
			}else {
				const assignment = expressionLeftPart;
				const expression = new QueryPartBinaryExpression(this.currentContext, assignment.getRightSide(), operatorType, expressionRightPart);
				resultPart = new QueryPartAssignment(this.currentContext, assignment.getLeftSide(), expression);

			}

		this.addTrace("End Part", "Binary Expression", "");

		return resultPart;

		// following is outdated, kept here in case any more problems arise.
		//----------------------------------
		// If next sign is Comma parse Array
//		if(this.hasMoreTokens()
//		&& this.lookahead().type() != CFWQueryTokenType.SIGN_COMMA) {
//			return expression;
//		}else {
//			return this.parseArrayPart(context, expression);
//		}

	}

	/***********************************************************************************************
	 * Set the original query text to the part.
	 * @return the part that was given as the first argument.
	 ***********************************************************************************************/
	setQueryText(part, beginCursor) {

		if(part == null) { return part; }

		const builder = new StringBuilder();
		const smaller = Math.min(this._cursor, this.tokenlist.size());
		for( ; beginCursor < smaller; beginCursor++ ) {
			builder.append( this.tokenlist.get(beginCursor).valueQuotedStrings() )
				.append(" ");
		}

		if(builder.length() > 0) {
			builder.deleteCharAt(builder.length()-1);
		}

		part.setOriginalQueryText( builder.toString() );

		return part;
	}

	/***********************************************************************************************
	 * Create parse exception for a token.
	 *
	 * @param tokenOffsetOrPart either the QueryPart that caused the issue, or the offset of the token: 0 is the
	 *        next token to consume, -1 is the last consumed token.
	 ***********************************************************************************************/
	throwParseException(message, tokenOffsetOrPart) {

		//-----------------------------------
		// Exception for a QueryPart
		if(tokenOffsetOrPart instanceof QueryPart) {
			const part = tokenOffsetOrPart;
			throw new ParseException(message+"(position: "+part.position()+", type: "+part.constructor.name+" )", part.position());
		}

		//-----------------------------------
		// Exception for a Token
		const token = (tokenOffsetOrPart == null) ? null : this.lookat(tokenOffsetOrPart);
		if(token == null) { throw new ParseException(message, -1); }

		throw new ParseException(message+"(token: '"+token.value()+"', position: "+token.position()+", type: "+token.type()+" )", token.position());
	}

	/***********************************************************************************************
	 * Returns a JsonArray with the current state of the Parser.
	 * Used for debugging
	 ***********************************************************************************************/
	getParserState() {

		const resultArray = new JsonArray();

		const lastToken = this.lookat(-2);
		const currentToken = this.lookat(-1);
		const nextToken = this.lookahead();

		//-------------------------
		let object = new JsonObject();
		object.addProperty("KEY", "Description");
		object.addProperty("VALUE", "This result contains debug information to analyze the error which occured during the parsing of the query.");
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Query Before Issue");
		object.addProperty("VALUE", (lastToken == null) ? "" : this.query.substring(0,lastToken.position()) );
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Query After Issue");
		object.addProperty("VALUE", (currentToken == null) ? "" : this.query.substring(currentToken.position()) );
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Last Token");
		object.add("VALUE", (lastToken == null) ? JsonNull.INSTANCE : lastToken.toJson());
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Next Token");
		object.add("VALUE", (nextToken == null) ? JsonNull.INSTANCE : nextToken.toJson());
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Current Token");
		object.add("VALUE", (currentToken == null) ? JsonNull.INSTANCE : currentToken.toJson());
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Current Token Index");
		object.addProperty("VALUE", this._cursor-1);
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Query Part Count");
		object.addProperty("VALUE", this.currentQueryParts.size());
		resultArray.add(object);

		//-------------------------
		object = new JsonObject();
		object.addProperty("KEY", "Full Query");
		object.addProperty("VALUE", this.query);
		resultArray.add(object);

		return resultArray;
	}


}
