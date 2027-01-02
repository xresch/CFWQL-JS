/**************************************************************************************************************
 * Splits the query of the editor into tokens, and gives access to the query and the command at the position of
 * the cursor. Commands, functions and sources use it to create suggestions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWQueryCommandParamDefaults } from "../commands/CFWQueryCommandParamDefaults.js";
import { AutocompleteItem } from "./autocomplete/AutocompleteItem.js";
import { CFWQueryTokenType } from "../parse/CFWQueryToken.js";
import { CFWQueryTokenizer } from "../parse/CFWQueryTokenizer.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { JavaString, Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryAutocompleteHelper {

	request = null;
	cursorPosition = 0;
	fullQueryString = null;
	queryBeforeCursor = null;
	signBeforeCursor = "";

	currentQuery = null;
	//private List<CFWQueryToken> commandPart;

	tokens = null;

	commandTokens = null;  // command at cursor position only
	commandTokensBeforeCursor = null; // command at cursor position only


	/******************************************************************
	 *
	 ******************************************************************/
	constructor(request, fullQueryString, cursorPosition) {
		this.request        = request;
		this.fullQueryString    = Strings.nullToEmpty(fullQueryString);
		this.cursorPosition = cursorPosition;
		this.queryBeforeCursor = JavaString.substring(fullQueryString, 0, cursorPosition);

		this.tokens = new CFWQueryTokenizer(fullQueryString, false, true)
				.keywords("AND", "OR", "NOT")
				.getAllTokens();

		//------------------------------------------
		//Extract Current Query from Full Query String
		this.currentQuery = this.extractCurrentQueryPart(this.tokens, cursorPosition);

		//------------------------------------------
		//Extract Current Command
		this.commandTokens = this.extractCommandPart(this.currentQuery, cursorPosition);
		if(this.commandTokens.size() === 0) {
			return ;
		}

		if(cursorPosition > 0) {
			this.signBeforeCursor = JavaString.substring(fullQueryString, cursorPosition-1, cursorPosition);
		}

		//------------------------------------------
		//Extract Current Command
		this.commandTokensBeforeCursor = new ArrayList();
		for(const token of this.commandTokens) {
			if(token.position() < cursorPosition) {
				this.commandTokensBeforeCursor.add(token);
			}else {
				break;
			}
		}


	}

	/******************************************************************
	 *
	 ******************************************************************/
	extractCurrentQueryPart(allTokens, cursorPosition) {

		let queryStart = 0;
		let queryEnd = 0;
		for(let i = 0; i < allTokens.size(); i++) {
			const current = allTokens.get(i);
			const isQuerySeparator = (current.type() === CFWQueryTokenType.SIGN_SEMICOLON);

			if(isQuerySeparator
			&& current.position() < cursorPosition){
				queryStart = i+1;
			}

			queryEnd = i+1;
			if(isQuerySeparator
			&& current.position() >= cursorPosition){
				break;
			}
		}

		return allTokens.subList(queryStart, queryEnd);

	}

	/******************************************************************
	 *
	 ******************************************************************/
	extractCommandPart(commandTokens, cursorPosition) {

		let startIndex = 0;
		let endIndex = 0;
		for(let i = 0; i < commandTokens.size(); i++) {
			const current = commandTokens.get(i);
			const isCommandSeparator = (current.type() === CFWQueryTokenType.OPERATOR_OR);

			if(isCommandSeparator
			&& current.position() < cursorPosition){
				startIndex = i+1;
			}

			endIndex = i+1;
			if(isCommandSeparator
			&& current.position() >= cursorPosition){
				endIndex--;
				break;
			}
		}

		return commandTokens.subList(startIndex, endIndex);

	}


	/******************************************************************
	 *
	 ******************************************************************/
	isEmptyQuery() {
		return this.currentQuery.size() === 0;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	isEmptyCommand() {
		return this.commandTokens.size() === 0;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	isBeforeCursor(value) {
		return this.queryBeforeCursor.trim().endsWith(value);
	}

	/******************************************************************
	 * Returns the amount of tokens the current command has.
	 *
	 ******************************************************************/
	getCommandTokenCount() {
		return this.commandTokens.size();
	}

	/******************************************************************
	 *
	 ******************************************************************/
	getToken(index) {
		return this.commandTokens.get(index);
	}

	/******************************************************************
	 *
	 * @param offset 0 will give the token immediately before cursor.
	 *        1/-1 will give the second token before cursor etc...
	 * @return token or null if not available
	 ******************************************************************/
	getTokenBeforeCursor(offset) {
		const tokenCount = this.commandTokensBeforeCursor.size();
		if(this.commandTokensBeforeCursor.size() === 0) {
			return null;
		}

		const tokenIndex = tokenCount - 1 - Math.abs(offset);
		if(tokenIndex < 0) {
			return null;
		}

		return this.commandTokensBeforeCursor.get(tokenIndex);
	}


	/******************************************************************
	 * Inserts the given string at the cursor position and returns the
	 * complete string for autocomplete replace.
	 ******************************************************************/
	createAutocompleteItem(replaceThis, replacement, label, description = null) {

		return new AutocompleteItem(replacement, label, description)
						.setMethodReplaceBeforeCursor(replaceThis.toString());
	}


	/******************************************************************
	 *
	 ******************************************************************/
	getRequest() {
		return this.request;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	getFullQuery() {
		return this.fullQueryString;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	getCursorPosition() {
		return this.cursorPosition;
	}

	/******************************************************************
	 * Returns true if the query contains the command paramdefaults or
	 * defaulparams.
	 ******************************************************************/
	hasParameters() {

		for(let i = 0; i < this.tokens.size(); i++) {

			const token = this.tokens.get(i);

			if(token.type() === CFWQueryTokenType.OPERATOR_OR) {
				i++;
				if(i < this.tokens.size()) {

					const commandName = this.tokens.get(i).value().toLowerCase();

					if((commandName === CFWQueryCommandParamDefaults.COMMAND_NAME.toLowerCase())
					 ||(commandName === CFWQueryCommandParamDefaults.COMMAND_NAME_ALIAS.toLowerCase())
					 ){
						return true;
					}
				}
			}
		}

		return false;

	}

	/********************************************************
	 * Creates s html string, representing a button opening
	 * the manual page on the query editor.
	 * The editor listens to clicks on elements with these data attributes.
	 *
	 ********************************************************/
	static createManualButton(type, componentName, buttonLabel = "Open Manual") {
		return "<span class=\"badge badge-primary cursor-pointer mr-1 cfwquery-manual-button\""
				+ " data-manual-type=\""+CFW.Security.escapeHTMLAttribute(type.toString())+"\""
				+ " data-manual-name=\""+CFW.Security.escapeHTMLAttribute(componentName)+"\""
				+ ">"+CFW.Security.escapeHTMLAttribute(buttonLabel)+"</span>";
	}


}
