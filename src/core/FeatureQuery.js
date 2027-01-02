/**************************************************************************************************************
 * Constants of the feature Query, and the registration of all sources, commands and functions.
 *
 * The lists with the components are set by FeatureQueryComponents.js. This file does not import them itself,
 * because all of them need the constants of this class.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryRegistry } from "./CFWQueryRegistry.js";

export class FeatureQuery {

	static PACKAGE_RESOURCES = "com.xresch.cfw.features.query.resources";
	static PACKAGE_MANUAL = "com.xresch.cfw.features.query.manual";

	static PERMISSION_QUERY_USER = "Query: User";
	static PERMISSION_QUERY_ADMIN = "Query: Admin";

	static CONFIG_CATEGORY = "Query";
	static CONFIG_FETCH_LIMIT_DEFAULT = "Fetch Limit Default";
	static CONFIG_FETCH_LIMIT_MAX = "Fetch Limit Max";
	static CONFIG_QUERY_RECORD_LIMIT = "Query Record Limit";
	static CONFIG_QUERY_COMMAND_LIMIT = "Query Command Limit";
	static CONFIG_QUERY_EXEC_LIMIT = "Query Time Limit";

	static components = { commands: [], functions: [], sources: [] };
	static isRegistered = false;

	/******************************************************************************************************
	 * Registers all components. Does nothing if this was already done.
	 ******************************************************************************************************/
	register() {

		if(FeatureQuery.isRegistered) { return; }
		FeatureQuery.isRegistered = true;

		for(const command of FeatureQuery.components.commands) { CFWQueryRegistry.registerCommand(new command(null)); }
		for(const func of FeatureQuery.components.functions) { CFWQueryRegistry.registerFunction(new func(null)); }
		for(const source of FeatureQuery.components.sources) { CFWQueryRegistry.registerSource(new source(null)); }
	}
}
