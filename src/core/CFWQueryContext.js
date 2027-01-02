/**************************************************************************************************************
 * Everything that is known while queries are executed: time frame, parameters, metadata, globals, field names and
 * the results of the previous queries.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFieldnameManager } from "./CFWQueryFieldnameManager.js";
import { CFWQueryResultList } from "./CFWQueryResultList.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonElement, JsonObject } from "../runtime/gson/Gson.js";
import { Properties } from "../runtime/java/JavaCollections.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryContext {
	// used for history, fully query string, all queries
	fullQueryString = "";

	// used for mimic command, part of a full query separated with ;
	originalQueryString = "";

	earliest = 0;
	latest = 0;
	timezoneOffsetMinutes = null; // null for the time zone of the browser
	_checkPermissions = true;
	resultArray = null;

	// set with query command 'metadata', get with the query function 'metadata()'
	metadata = new JsonObject();
	// set with query command 'paramdefaults', get with the query function 'param()'
	parameters = new JsonObject();
	// set with query command 'globals', get with the query function 'globals()'
	globals = new JsonObject();
	// set with the query command 'display'
	displaySettings = new JsonObject();
	// set with the query command 'formatfield'
	fieldFormats = new JsonObject();

	// used internally by query sources, commands and functions
	metaObjects = new Properties();

	contextFieldnameManager = new CFWQueryFieldnameManager();

	/***********************************************************************************************
	 * Constructs a Context with a shared CFWQueryResultList.
	 * This is needed for commands which operate on existing results.
	 * @param sharedResults (optional) if not given, a new CFWQueryResultList is created
	 ***********************************************************************************************/
	constructor(sharedResults = new CFWQueryResultList()) {
		this.resultArray = sharedResults;
		this.displaySettings.add("fieldFormats", this.fieldFormats);
	}

	/***********************************************************************************************
	 * Clones the context to make a new base context that can be shared between multiple queries.
	 * (queries split up by ';')
	 * @param isSharedContext if set to false gets it's own result list. (used for subquery function)
	 ***********************************************************************************************/
	createClone(isSharedContext) {

		//-----------------------------
		// ResultList to user
		let resultList = this.resultArray;
		if(!isSharedContext) {
			resultList = new CFWQueryResultList();
		}

		//-----------------------------
		// Clone
		const clonedContext = new CFWQueryContext(resultList);
		clonedContext.setFullQueryString(this.getFullQueryString());
		clonedContext.checkPermissions(this.checkPermissions());
		clonedContext.setEarliest(this.getEarliestMillis());
		clonedContext.setLatest(this.getLatestMillis());
		clonedContext.setTimezoneOffsetMinutes(this.getTimezoneOffsetMinutes());
		clonedContext.setParameters(this.getParameters());
		clonedContext.setGlobals(this.getGlobals());
		//clonedContext.setFieldnames(contextFieldnameManager);

		return clonedContext;
	}

	/***********************************************************************************************
	 * Get the earliest time for this query.
	 ***********************************************************************************************/
	getEarliestMillis() {
		return this.earliest;
	}

	/***********************************************************************************************
	 * Set the earliest time for this query.
	 ***********************************************************************************************/
	setEarliest(earliest) {
		this.earliest = earliest;
		return this;
	}

	/***********************************************************************************************
	 * Get the full query string containing all query parts.
	 ***********************************************************************************************/
	getFullQueryString() {
		return this.fullQueryString;
	}

	/***********************************************************************************************
	 * Set the original query string if not already set.
	 ***********************************************************************************************/
	setFullQueryString(fullQueryString) {
		if(Strings.isNullOrEmpty(this.fullQueryString)) {
			this.fullQueryString = fullQueryString;
		}
		return this;
	}

	/***********************************************************************************************
	 * Get the query part(separated with ';') of the full query string that caused the current query.
	 ***********************************************************************************************/
	getOriginalQueryString() {
		return this.originalQueryString;
	}

	/***********************************************************************************************
	 * Set the original query string if not already set.
	 ***********************************************************************************************/
	setOriginalQueryString(originalQueryString) {

		// !!!!!!!!!!!! IMPORTANT !!!!!!!!!!!!!!!
		// Only set the original query string if not already set.
		// If query string is overridden, CFWQueryCommandMimic will not work when calling itself.
		if(Strings.isNullOrEmpty(this.originalQueryString)) {
			this.originalQueryString = originalQueryString;
		}
		return this;
	}

	/***********************************************************************************************
	 * Get the latest time for this query.
	 ***********************************************************************************************/
	getLatestMillis() {
		return this.latest;
	}

	/***********************************************************************************************
	 * Set the latest time for this query.
	 ***********************************************************************************************/
	setLatest(latest) {
		this.latest = latest;
		return this;
	}
	/***********************************************************************************************
	 * Get the timezoneoffsetMinutes time for this query, null for the time zone of the browser.
	 ***********************************************************************************************/
	getTimezoneOffsetMinutes() {
		return this.timezoneOffsetMinutes;
	}

	/***********************************************************************************************
	 * Set the timezoneoffsetMinutes time for this query.
	 ***********************************************************************************************/
	setTimezoneOffsetMinutes(timezoneOffsetMinutes) {
		this.timezoneOffsetMinutes = timezoneOffsetMinutes;
		return this;
	}

	/****************************************************************
	 * Enable or disable if the users permissions should be
	 * verified or not.
	 * Returns if the permissions should be checked, when called
	 * without a parameter.
	 ****************************************************************/
	checkPermissions(checkPermissions) {
		if(checkPermissions === undefined) { return this._checkPermissions; }

		this._checkPermissions = checkPermissions;
		return this;
	}

	/***********************************************************************************************
	 * Returns the array containing all the results of already completed queries(splitted by ';').
	 ***********************************************************************************************/
	getResultList() {
		return this.resultArray;
	}

	/***********************************************************************************************
	 * Returns the result with the given name, or null.
	 ***********************************************************************************************/
	getResultByName(resultName) {

		if(resultName == null) {
			return null;
		}

		for(let i = 0; i < this.resultArray.size(); i++) {

			const current = this.resultArray.get(i);
			const name = current.getMetadata().get("name");
			const nameString = (name != null && !name.isJsonNull()) ? name.getAsString() : null;

			if(nameString != null && (resultName === nameString)
			) {
				return current;
			}
		}

		return null;
	}

	/***********************************************************************************************
	 * Returns the object stored in the meta objects.
	 ***********************************************************************************************/
	getMetaObject(key) {
		return this.metaObjects.get(key);
	}

	/***********************************************************************************************
	 * Add the object to the meta objects.
	 ***********************************************************************************************/
	addMetaObject(key, value) {
		this.metaObjects.put(key, value);
	}

	/***********************************************************************************************
	 * Returns the object containing the metadata of the query.
	 * @param propertyName (optional) if given, returns the metadata for the given key
	 ***********************************************************************************************/
	getMetadata(propertyName) {
		if(propertyName === undefined) { return this.metadata; }

		return this.metadata.get(propertyName);
	}

	/***********************************************************************************************
	 * Add the value to the metadata.
	 * @param value a QueryPartValue, a JsonElement, a string, a number or a boolean
	 ***********************************************************************************************/
	addMetadata(propertyName, value) {
		if(value instanceof QueryPartValue) {
			value.addToJsonObject(propertyName, this.metadata);
		}else if(value instanceof JsonElement) {
			this.metadata.add(propertyName, value);
		}else {
			this.metadata.addProperty(propertyName, value);
		}
	}

	/***********************************************************************************************
	 * Checks if the metadata exists for the given key.
	 ***********************************************************************************************/
	hasMetadata(propertyName) {
		return this.metadata.has(propertyName);
	}

	/***********************************************************************************************
	 * Returns the object containing the globals defined by this query.
	 ***********************************************************************************************/
	getGlobals() {
		return this.globals;
	}

	/***********************************************************************************************
	 * Adds a global value.
	 * @param value a QueryPartValue or a string
	 ***********************************************************************************************/
	addGlobal(propertyName, value) {
		if(value instanceof QueryPartValue) {
			value.addToJsonObject(propertyName, this.globals);
		}else {
			this.globals.addProperty(propertyName, value);
		}
	}

	/***********************************************************************************************
	 * Sets the globals object that is shared by various queries.
	 ***********************************************************************************************/
	setGlobals(globalsObject) {
		this.globals = globalsObject;
	}

	/***********************************************************************************************
	 * Returns the object containing the parameters defined by this query.
	 ***********************************************************************************************/
	getParameters() {
		return this.parameters;
	}

	/***********************************************************************************************
	 * Sets a parameter default value.
	 * If a parameter is already present, this method does nothing.
	 ***********************************************************************************************/
	setParameterDefaultValue(paramName, value) {
		if(!this.parameters.has(paramName)) {
			this.parameters.addProperty(paramName, value);
		}
	}

	/***********************************************************************************************
	 * Sets the parameters object that is shared by various queries.
	 * Must have the format
	 * 	{
	 * 		"paramName1": "paramValue2",
	 * 		"paramName2": "paramValue2",
	 * 		...
	 *  }
	 ***********************************************************************************************/
	setParameters(parametersObject) {
		if(parametersObject == null) { return; }

		this.parameters = parametersObject;
	}


	/***********************************************************************************************
	 * Returns the object containing the metadata of the query.
	 ***********************************************************************************************/
	getDisplaySettings() {
		return this.displaySettings;
	}


	/***********************************************************************************************
	 * Returns the object containing the metadata of the query.
	 ***********************************************************************************************/
	addDisplaySetting(propertyName, value) {
		this.displaySettings.addProperty(propertyName, value);
	}

	/***********************************************************************************************
	 * Returns the object containing the metadata of the query.
	 ***********************************************************************************************/
	getFieldFormats() {
		return this.fieldFormats;
	}


	/***********************************************************************************************
	 * Returns the detected Fieldnames
	 ***********************************************************************************************/
	getFinalFieldnames() {
		return this.contextFieldnameManager.getFinalFieldList();
	}

	/***********************************************************************************************
	 * Returns the detected Fieldnames
	 ***********************************************************************************************/
	getFieldnamesAsJsonArray() {
		return this.contextFieldnameManager.getFinalFieldListAsJsonArray();
	}

	/***********************************************************************************************
	 * Override the current fieldnames.
	 ***********************************************************************************************/
	setFieldnames(fieldnameManager) {

		this.contextFieldnameManager = fieldnameManager;
	}

	/***********************************************************************************************
	 * Add a message for the user.
	 ***********************************************************************************************/
	addMessage(type, message) {

		CFW.Messages.addMessage(type, message);
//		if(alertMap != null) {
//			alertMap.put(message, new AlertMessage(type, message));
//		}
		return this;
	}

	/***********************************************************************************************
	 * Add a info message for the user.
	 ***********************************************************************************************/
	addMessageInfo(message) {
		return this.addMessage(MessageType.INFO, message);
	}

	/***********************************************************************************************
	 * Add a success message for the user.
	 ***********************************************************************************************/
	addMessageSuccess(message) {
		return this.addMessage(MessageType.SUCCESS, message);
	}

	/***********************************************************************************************
	 * Add a warning message for the user.
	 ***********************************************************************************************/
	addMessageWarning(message) {
		return this.addMessage(MessageType.WARNING, message);
	}

	/***********************************************************************************************
	 * Add a error message for the user.
	 ***********************************************************************************************/
	addMessageError(message) {
		return this.addMessage(MessageType.ERROR, message);
	}


}
