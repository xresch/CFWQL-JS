/**************************************************************************************************************
 * Class for Autocompleting Query inputs.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWInternalQuery } from "./CFWInternalQuery.js";
import { CFWQueryAutocompleteHelper } from "./CFWQueryAutocompleteHelper.js";
import { CFWQueryComponentType } from "./CFWQueryComponentType.js";
import { CFWQueryContext } from "./CFWQueryContext.js";
import { AutocompleteList } from "./autocomplete/AutocompleteList.js";
import { AutocompleteResult } from "./autocomplete/AutocompleteResult.js";
import { CFWAutocompleteHandler } from "./autocomplete/CFWAutocompleteHandler.js";
import { CFWQueryTokenType } from "../parse/CFWQueryToken.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class CFWQueryAutocompleteHandler extends CFWAutocompleteHandler {

	// Cached for Autocomplete, the keys are all lowercase
	static commandMapCached = null;

	/********************************************************
	 *
	 ********************************************************/
	static getCachedCommands() {
		if(CFWQueryAutocompleteHandler.commandMapCached == null) {
			CFWQueryAutocompleteHandler.commandMapCached = CFW.Registry.Query.createCommandInstances(new CFWInternalQuery());
		}
		return CFWQueryAutocompleteHandler.commandMapCached;
	}

	/********************************************************
	 *
	 ********************************************************/
	getAutocompleteData(request, searchValue, cursorPosition) {

		const result = new AutocompleteResult();

		const helper = new CFWQueryAutocompleteHelper(request, searchValue, cursorPosition);

		const commandMap = CFWQueryAutocompleteHandler.getCachedCommands();
		//----------------------------------------
		// Handle empty search
		if(helper.isEmptyQuery()) {
			const list = new AutocompleteList();

			const sourceCommand = CFWQueryAutocompleteHandler.getCachedCommands().get("source");

			list.addItem(
					helper.createAutocompleteItem(
						""
					  , sourceCommand.getUniqueName()
					  , sourceCommand.getUniqueName()
					  , sourceCommand.descriptionShort()
					)
			 );
			CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.COMMAND, "source");
			result.addList(list);
			return result;
		}


		//----------------------------------------
		// Handle empty command
		if( helper.isEmptyCommand() ) {
			const list = new AutocompleteList();

			let i = 0;
			for(const entry of commandMap.entrySet()) {

				const commandName = entry.getKey();
				const command = entry.getValue();
				list.addItem(
						helper.createAutocompleteItem(
								""
							  , commandName
							  , commandName
							  , command.descriptionShort()
							)
					);

				i++;
				if(i === 10) { break; }
			}

			result.addList(list);
			return result;

		}

		//----------------------------------------
		// Handle Function Autocomplete "f:"
		if( helper.isBeforeCursor("f:") ) {
			this.addListOfFunctions(result, helper, null);
			return result;
		}


		//----------------------------------------
		// Handle Function "f:xxx"
		const checkIsColon = helper.getTokenBeforeCursor(-1);
		const checkIsCharF = helper.getTokenBeforeCursor(-2);

		if( checkIsColon != null && checkIsColon.type() === CFWQueryTokenType.SIGN_COLON
		&& checkIsCharF != null && JavaUtils.equalsIgnoreCase(checkIsCharF.value(), "f") ) {
			const partialFunctionNameToken = helper.getTokenBeforeCursor(0);

			this.addListOfFunctions(result, helper, partialFunctionNameToken.value());
			return result;
		}

		//----------------------------------------
		// Handle Function "xxx("
		const checkIsBrace = helper.getTokenBeforeCursor(0);

		if( checkIsBrace != null
		&& checkIsBrace.type() === CFWQueryTokenType.SIGN_BRACE_ROUND_OPEN) {
			const partialFunctionNameToken = helper.getTokenBeforeCursor(-1);

			if(partialFunctionNameToken != null) {
				const functionName = partialFunctionNameToken.value();
				if(CFW.Registry.Query.functionExists(functionName)) {
					const func = CFW.Registry.Query.createFunctionInstance(new CFWQueryContext(), functionName);
					result.setHTMLDescription(
							CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.FUNCTION, func.uniqueName())
							+ "<br><b>Description:&nbsp</b>"+func.descriptionShort()
							+ "<br><b>Syntax:&nbsp</b>"+CFW.Security.escapeHTMLEntities(func.descriptionSyntax())
							+ func.descriptionSyntaxDetailsHTML()
						);

					func.autocomplete(result, helper);

					return result;
				}else {
					// do nothing, not a function, so try other autocompletes below
				}
			}

		}

		//----------------------------------------
		// Handle File Autocomplete "file:"
		if( helper.isBeforeCursor("file:") ) {
			CFW.DB.StoredFile.autocompleteFileForQuery(result, helper, null);
			return result;
		}


		//----------------------------------------
		// Handle File with search "file:xxx"
		const checkIsColonFile = helper.getTokenBeforeCursor(-1);
		const checkIsStringFile = helper.getTokenBeforeCursor(-2);

		if( checkIsColonFile != null && checkIsColonFile.type() === CFWQueryTokenType.SIGN_COLON
		&& checkIsStringFile != null && JavaUtils.equalsIgnoreCase(checkIsStringFile.value(), "file") ) {
			CFW.DB.StoredFile.autocompleteFileForQuery(result, helper, null);
			return result;
		}

		//----------------------------------------
		// Handle File Autocomplete "creds:"
		if( helper.isBeforeCursor("creds:") ) {
			CFW.DB.Credentials.autocompleteCredentialsForQuery(result, helper, null);
			return result;
		}


		//----------------------------------------
		// Handle File with search "creds:xxx"
		const checkIsColonCreds = helper.getTokenBeforeCursor(-1);
		const checkIsStringCreds = helper.getTokenBeforeCursor(-2);

		if( checkIsColonCreds != null && checkIsColonCreds.type() === CFWQueryTokenType.SIGN_COLON
		&& checkIsStringCreds != null && JavaUtils.equalsIgnoreCase(checkIsStringCreds.value(), "creds") ) {
			CFW.DB.Credentials.autocompleteCredentialsForQuery(result, helper, null);
			return result;
		}

		//----------------------------------------
		// Handle Command with or without params
		if( helper.getCommandTokenCount() >= 1 ) {
			const commandNameToken = helper.getToken(0);

			if(commandNameToken.type() === CFWQueryTokenType.LITERAL_STRING) {
				let partialOrFullCommandName = commandNameToken.value();

				if(partialOrFullCommandName != null) {
					partialOrFullCommandName = partialOrFullCommandName.toLowerCase();
				}

				if(commandMap.containsKey(partialOrFullCommandName)) {
					//--------------------------------
					// Full Command Name already entered
					const command = commandMap.get(partialOrFullCommandName);
					result.setHTMLDescription(
						CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.COMMAND, command.getUniqueName())
						+ "<br><b>Description:&nbsp</b>"+command.descriptionShort()
						+ "<br><b>Syntax:&nbsp</b>"+CFW.Security.escapeHTMLEntities(command.descriptionSyntax())
						+ command.descriptionSyntaxDetailsHTML()
					);

					command.autocomplete(result, helper);

				}else {
					//--------------------------------
					// Partial Command name Entered
					const list = this.createListOfCommands(helper, commandMap, partialOrFullCommandName);

					result.addList(list);
				}

			}else {
				// The original adds the text of the query without escaping. A query can come from somebody else,
				// for example with a link, therefore it must never be used as HTML.
				result.setHTMLDescription("Command has to start with a literal string:"+CFW.Security.escapeHTMLEntities(commandNameToken.value()));
				return result;
			}

		}

		return result;
	}

	/********************************************************
	 *
	 ********************************************************/
	createListOfCommands(helper, commandMap, partialOrFullCommandName) {
		const list = new AutocompleteList();
		let i = 0;
		for(const currentName of commandMap.keySet()) {

			if(currentName.includes(partialOrFullCommandName)) {

				const command = commandMap.get(currentName);

				list.addItem(
					helper.createAutocompleteItem(
						partialOrFullCommandName
					  , currentName
					  , currentName
					  , command.descriptionShort()
					)
				);

				i++;
				if(i === 10) { break; }
			}
		}
		return list;
	}

	/********************************************************
	 *
	 ********************************************************/
	addListOfFunctions(result, helper, filter) {

		const isFullList = (filter == null);
		let list = new AutocompleteList();
		result.addList(list);
		let i = 0;
		const functionMap = CFW.Registry.Query.getFunctionList();

		for(const currentName of functionMap.keySet()) {

			if(isFullList || currentName.includes(filter)) {

				const command =
						CFW.Registry.Query.createFunctionInstance(new CFWQueryContext(), currentName);

				const replaceThis = (isFullList) ? "f:" : "f:"+filter;

				list.addItem(
						helper.createAutocompleteItem(
								replaceThis
								, currentName+"("
								, currentName+"()"
								, command.descriptionShort()
								)
						);

				i++;

				if((i % 10) === 0) {
					if(!isFullList) { break; }
					list = new AutocompleteList();
					result.addList(list);
				}
				if(i === 50) { break; }
			}
		}

	}

}
