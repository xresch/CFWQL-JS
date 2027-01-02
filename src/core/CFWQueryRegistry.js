/**************************************************************************************************************
 * Knows all sources, commands and functions. New ones have to be registered here before they can be used in a query.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWInternalQuery } from "./CFWInternalQuery.js";
import { FeatureQuery } from "./FeatureQuery.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, TreeMap } from "../runtime/java/JavaCollections.js";

export class CFWQueryRegistry {

	static logger = CFWLog.getLogger(CFWQueryRegistry.name);

	// source name and class
	static querySourceMap = new TreeMap();

	// command name and class
	static queryCommandMap = new TreeMap();

	// function name and class
	static queryFunctionMap = new TreeMap();

	// Cache source instances for internal checks
	static sourceInstanceCache = new TreeMap();

	//############################################################################################
	// SOURCE RELATED METHODS
	//############################################################################################

	/***********************************************************************
	 * Adds a CFWObject class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static registerSource(source) {
		const lowercaseName = source.uniqueName().trim().toLowerCase();
		if( CFWQueryRegistry.querySourceMap.containsKey(lowercaseName) ) {
			new CFWLog(CFWQueryRegistry.logger).severe("A source with the name '"+source.uniqueName()+"' has already been registered. Please change the name or prevent multiple registration attempts.");
			return;
		}

		CFWQueryRegistry.querySourceMap.put(lowercaseName, source.constructor);
	}


	/***********************************************************************
	 * Removes a CFWObject class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static removeSource(sourceName) {
		CFWQueryRegistry.querySourceMap.remove(sourceName.trim().toLowerCase());
	}

	/***********************************************************************
	 * Return true if the user can use the selected source
	 *
	 ***********************************************************************/
	static checkSourcePermission(sourceName, user) {

		if(!CFWQueryRegistry.sourceExists(sourceName)) { return false; }

		if(!CFWQueryRegistry.sourceInstanceCache.containsKey(sourceName)) {
			CFWQueryRegistry.sourceInstanceCache.put(sourceName, CFWQueryRegistry.createSourceInstance(new CFWInternalQuery(), sourceName));
		}

		const sourceToCheck = CFWQueryRegistry.sourceInstanceCache.get(sourceName);

		if(CFW.Context.Request.hasPermission(FeatureQuery.PERMISSION_QUERY_ADMIN)) {
			return true;
		}
		return sourceToCheck.hasPermission(user);
	}

	/***********************************************************************
	 * Removes a CFWObject class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static getSourceList() {
		return CFWQueryRegistry.querySourceMap;
	}

	/***********************************************************************
	 * Get a list of Environment instances.
	 *
	 ***********************************************************************/
	static createSourceInstances(parent) {

		const instanceMap = new TreeMap();

		for(const entry of CFWQueryRegistry.querySourceMap.entrySet()) {
			try {
				const sourceName = entry.getKey();
				const clazz = entry.getValue();
				const instance = new clazz(parent);
				instanceMap.put(sourceName, instance);
			}catch(e) {
				new CFWLog(CFWQueryRegistry.logger).severe("Issue creating instance for Command: "+e.message, e);
			}
		}
		return instanceMap;

	}

	/***********************************************************************
	 * Get a new instance for the specified QuerySource.
	 * Returns null if the  is undefined.
	 ***********************************************************************/
	static createSourceInstance(parent, sourceName) {

		let instance = null;
		const clazz =  CFWQueryRegistry.querySourceMap.get(sourceName.trim().toLowerCase());
		try {
			if(clazz != null) {
				instance = new clazz(parent);
			}
		}catch(e) {
			new CFWLog(CFWQueryRegistry.logger).severe("Issue creating instance for Class '"+clazz.name+"': "+e.message, e);
		}

		return instance;
	}


	/***********************************************************************
	 * Get a list of all registered QuerySource s.
	 *
	 ***********************************************************************/
	static getSourceNames() {
		const names = new ArrayList();
		names.addAll(CFWQueryRegistry.querySourceMap.keySet());

		return names;
	}

	/***********************************************************************
	 * Return true if a source with the specified name is registered, false
	 * otherwise.
	 *
	 ***********************************************************************/
	static sourceExists(sourceName) {
		return CFWQueryRegistry.querySourceMap.containsKey(sourceName.trim().toLowerCase());
	}

	//############################################################################################
	// COMMAND RELATED METHODS
	//############################################################################################

	/***********************************************************************
	 * Adds a CFWObject class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static registerCommand(command) {

		for(const name of command.uniqueNameAndAliases()) {
			const lowercaseName = name.trim().toLowerCase();

			if( CFWQueryRegistry.queryCommandMap.containsKey(lowercaseName) ) {
				new CFWLog(CFWQueryRegistry.logger).severe("A Command with the name '"+command.uniqueNameAndAliases()+"' has already been registered. Please change the name or prevent multiple registration attempts.");
				return;
			}

			CFWQueryRegistry.queryCommandMap.put(lowercaseName, command.constructor);
		}

	}

	/***********************************************************************
	 * Removes a CFWObject class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static removeCommand(commandName) {
		CFWQueryRegistry.queryCommandMap.remove(commandName.trim().toLowerCase());
	}

	/***********************************************************************
	 * Removes a CFWObject class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static getCommandList() {
		return CFWQueryRegistry.queryCommandMap;
	}

	/***********************************************************************
	 * Returns a list of commands by tags without aliases.
	 * @param objectClass
	 ***********************************************************************/
	static getCommandsByTags() {
		const commandsByTags = new TreeMap();
		const pseudoQuery = new CFWInternalQuery();

		for(const entry of CFWQueryRegistry.queryCommandMap.entrySet()) {
			const current = CFWQueryRegistry.createCommandInstance(pseudoQuery, entry.getKey());

			// skip aliases
			if( !(entry.getKey() === current.getUniqueName())) { continue; }

			for(const tag of current.getTags()) {
				if( !commandsByTags.containsKey(tag) ){
					commandsByTags.put(tag, new ArrayList() );
				}
				commandsByTags.get(tag).add(current);
			}
		}

		return commandsByTags;
	}

	/***********************************************************************
	 * Get a Map with lower case command names as keys and the instances
	 * as values.
	 *
	 ***********************************************************************/
	static createCommandInstances(parent) {
		const instanceMap = new TreeMap();

		for(const entry of CFWQueryRegistry.queryCommandMap.entrySet()) {
			try {
				const commandName = entry.getKey();
				const clazz = entry.getValue();
				const instance = new clazz(parent);
				instanceMap.put(commandName.toLowerCase(), instance);
			}catch(e) {
				new CFWLog(CFWQueryRegistry.logger).severe("Issue creating instance for Command: "+e.message, e);
			}
		}
		return instanceMap;
	}

	/***********************************************************************
	 * Get a new instance for the specified QueryCommand.
	 * Returns null if the  is undefined.
	 ***********************************************************************/
	static createCommandInstance(parent, commandName) {

		let instance = null;
		const clazz =  CFWQueryRegistry.queryCommandMap.get(commandName.trim().toLowerCase());
		try {
			if(clazz != null) {
				instance = new clazz(parent);
			}
		}catch(e) {
			new CFWLog(CFWQueryRegistry.logger).severe("Issue creating instance for Class '"+clazz.name+"': "+e.message, e);
		}

		return instance;
	}


	/***********************************************************************
	 * Get a list of all registered QueryCommand s.
	 *
	 ***********************************************************************/
	static getCommandNames() {
		const names = new ArrayList();
		names.addAll(CFWQueryRegistry.queryCommandMap.keySet());

		return names;
	}

	/***********************************************************************
	 * Return true if a command with the specified name is registered, false
	 * otherwise.
	 *
	 ***********************************************************************/
	static commandExists(commandName) {
		return CFWQueryRegistry.queryCommandMap.containsKey(commandName.trim().toLowerCase());
	}

	//############################################################################################
	// FUNCTION RELATED METHODS
	//############################################################################################

	/***********************************************************************
	 * Adds a CFWQueryFunction class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static registerFunction(func) {

		const lowercaseName = func.uniqueName().trim().toLowerCase();
		if( CFWQueryRegistry.queryFunctionMap.containsKey(lowercaseName) ) {
			new CFWLog(CFWQueryRegistry.logger).severe("A function with the name '"+func.uniqueName()+"' has already been registered. Please change the name or prevent multiple registration attempts.");
			return;
		}

		CFWQueryRegistry.queryFunctionMap.put(lowercaseName, func.constructor);

	}

	/***********************************************************************
	 * Removes a CFWQueryFunction class to the registry.
	 * @param objectClass
	 ***********************************************************************/
	static removeFunction(functionName) {
		CFWQueryRegistry.queryFunctionMap.remove(functionName.trim().toLowerCase());
	}

	/***********************************************************************
	 * Returns the map of function names and function classes.
	 * @param objectClass
	 ***********************************************************************/
	static getFunctionList() {
		return CFWQueryRegistry.queryFunctionMap;
	}


	/***********************************************************************
	 *
	 * @param objectClass
	 ***********************************************************************/
	static getFunctionsByTags() {
		const functionsByTags = new TreeMap();
		const pseudoQuery = new CFWInternalQuery();

		for(const entry of CFWQueryRegistry.queryFunctionMap.entrySet()) {
			const current = CFWQueryRegistry.createFunctionInstance(pseudoQuery.getContext(), entry.getKey());

			for(const tag of current.getTags()) {
				if( !functionsByTags.containsKey(tag) ){
					functionsByTags.put(tag, new ArrayList() );
				}
				functionsByTags.get(tag).add(current);
			}
		}

		return functionsByTags;
	}

	/***********************************************************************
	 * Get a list of Environment instances.
	 *
	 ***********************************************************************/
	static createFunctionInstances(parent) {
		const instanceMap = new TreeMap();

		for(const entry of CFWQueryRegistry.queryFunctionMap.entrySet()) {
			try {
				const functionName = entry.getKey();
				const clazz = entry.getValue();
				const instance = new clazz(parent);
				instanceMap.put(functionName, instance);
			}catch(e) {
				new CFWLog(CFWQueryRegistry.logger).severe("Issue creating instance for Function: "+e.message, e);
			}
		}
		return instanceMap;
	}

	/***********************************************************************
	 * Get a new instance for the specified QueryFunction.
	 * Returns null if the  is undefined.
	 ***********************************************************************/
	static createFunctionInstance(context, functionName) {

		let instance = null;
		const clazz =  CFWQueryRegistry.queryFunctionMap.get(functionName.trim().toLowerCase());
		try {
			if(clazz != null) {
				instance = new clazz(context);
			}
		}catch(e) {
			new CFWLog(CFWQueryRegistry.logger).severe("Issue creating instance for Class '"+clazz.name+"': "+e.message, e);
		}

		return instance;
	}


	/***********************************************************************
	 * Get a list of all registered QueryFunctions.
	 *
	 ***********************************************************************/
	static getFunctionNames() {
		const names = new ArrayList();
		names.addAll(CFWQueryRegistry.queryFunctionMap.keySet());

		return names;
	}

	/***********************************************************************
	 * Return true if a function with the specified name is registered, false
	 * otherwise.
	 *
	 ***********************************************************************/
	static functionExists(functionName) {
		return CFWQueryRegistry.queryFunctionMap.containsKey(functionName.trim().toLowerCase());
	}

}
