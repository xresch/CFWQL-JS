/**************************************************************************************************************
 * Limits for queries. In the Java project these are settings stored in the database, the default values are
 * the same.
 *
 * Can be changed with CFWQuery.setConfig("Fetch Limit Default", 1000).
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { Integer } from "../java/JavaNumbers.js";

export class CFWConfig {

	static values = {
		  "Fetch Limit Default": 50000		// records that every source reads if there is no parameter "limit"
		, "Fetch Limit Max": 250000			// maximum for the parameter "limit"
		, "Query Record Limit": 500000		// maximum for the sum of all limits of a query
		, "Query Command Limit": 30			// maximum number of commands for each query
		, "Query Time Limit": 180			// seconds until the execution is stopped
	};

	static setValue(name, value) {
		if(!Object.hasOwn(CFWConfig.values, name)) {
			throw new Error("Unknown setting '"+name+"'. Available settings: "+Object.keys(CFWConfig.values).join(", "));
		}
		if(!Number.isInteger(value) || value < 1 || value > Integer.MAX_VALUE) {
			throw new Error("The setting '"+name+"' has to be a whole number greater than 0.");
		}
		CFWConfig.values[name] = value;
	}

	static getConfigAsInt(category, name) { return CFWConfig.values[name]; }
	static getConfigAsLong(category, name) { return CFWConfig.values[name]; }
}
