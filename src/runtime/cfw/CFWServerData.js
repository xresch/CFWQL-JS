/**************************************************************************************************************
 * Data that comes from the server in the Java project: files, credentials, users and stored queries. Here it is
 * provided by the website.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { fromPlainValue, JsonArray, JsonElement, JsonNull, JsonObject } from "../gson/Gson.js";
import { CFWMessages } from "./CFWMessages.js";

/**************************************************************************************************************
 * A user, as returned by the function userdata().
 *
 * Every method returns the value if it is called without a parameter, or sets it and returns the user.
 **************************************************************************************************************/
export class User {

	data = { id: null, username: null, firstname: null, lastname: null, email: null, status: null };

	constructor(data = {}) { Object.assign(this.data, data); }

	access(name, value) {
		if(value === undefined) { return this.data[name] ?? null; }
		this.data[name] = value;
		return this;
	}

	id(value) { return this.access("id", value); }
	username(value) { return this.access("username", value); }
	firstname(value) { return this.access("firstname", value); }
	lastname(value) { return this.access("lastname", value); }
	email(value) { return this.access("email", value); }
	status(value) { return this.access("status", value); }
}

/**************************************************************************************************************
 * Credentials, as returned by the function credentials().
 **************************************************************************************************************/
export class CFWCredentials {

	static FIELDS = ["name", "account", "password", "token", "secret", "domain", "hostname", "port", "url", "data", "custom"];

	constructor(data = {}) { this.data = data; }

	id() { return this.data.id ?? null; }

	createJsonObject() {
		const result = new JsonObject();
		for(const field of CFWCredentials.FIELDS) { result.add(field, fromPlainValue(this.data[field] ?? null)); }
		return result;
	}
}

/**************************************************************************************************************
 * A file. The content is a string, or for Excel files a list of rows.
 **************************************************************************************************************/
export class StoredFile {
	constructor(id, name, content) {
		this.id = id;
		this.name = name;
		this.content = content;
	}
}

/**************************************************************************************************************
 * A stored query.
 **************************************************************************************************************/
export class StoredQuery {
	constructor(data) { this.data = data; }
	id() { return this.data.id ?? null; }
	query() { return this.data.query; }
}

/**************************************************************************************************************
 * The Java application has a database with files, credentials, users and stored queries. A website has to provide
 * this data itself if it should be available in queries:
 *
 *   CFWQuery.setHooks({
 *       file: (id) => "content of the file",
 *       excel: (id, sheetName, hasHeader) => [{NAME: "Aurora", VALUE: 42}],
 *       storedQuery: (id) => "| source random",
 *       credentials: (idOrName) => ({ name: "myCredentials", account: "me", password: "..." }),
 *       user: (usernameOrMail) => ({ id: 42, username: "aurora" }),     // null: the current user
 *       hasPermission: (permission) => true,
 *       listFiles: () => [{ id: 1, name: "people.csv" }],               // for the autocomplete
 *       listStoredQueries: () => [{ id: 1, name: "My Query" }],
 *       listCredentials: () => [{ id: 1, name: "myCredentials" }]
 *   });
 *
 * All hooks have to return the data directly, promises are not supported because queries are executed synchronously.
 * Return null if something does not exist. Using something that needs a hook which is not defined adds an error
 * message to the result.
 *
 * hasPermission() is asked for the needed permission and also for "Query: Admin": like in the Java original,
 * a user with that permission can use everything.
 **************************************************************************************************************/
export class CFWServerData {

	static NAMES = ["file", "excel", "storedQuery", "credentials", "user", "hasPermission"
					, "listFiles", "listStoredQueries", "listCredentials"];

	static hooks = {};

	/******************************************************************************************************
	 * Adds the hooks to the ones already defined. Use null as value to remove a hook.
	 ******************************************************************************************************/
	static setHooks(hooks) {
		for(const [name, hook] of Object.entries(hooks)) {
			if(!CFWServerData.NAMES.includes(name)) {
				throw new Error("Unknown hook '"+name+"'. Available hooks: "+CFWServerData.NAMES.join(", "));
			}
			if(hook != null && typeof hook !== "function") { throw new Error("The hook '"+name+"' has to be a function."); }
			CFWServerData.hooks[name] = hook;
		}
	}

	/******************************************************************************************************
	 * Calls the hook and returns the result. Adds an error message and returns null if it is not available.
	 ******************************************************************************************************/
	static call(name, what, ...parameters) {

		const hook = CFWServerData.hooks[name];
		if(hook == null) {
			CFWMessages.addErrorMessage(what+" are not available on this website. The website has to provide them with the hook '"
								+name+"': CFWQuery.setHooks({ "+name+": ... })");
			return null;
		}

		const result = hook(...parameters);
		if(typeof result?.then === "function") {
			CFWMessages.addErrorMessage("The hook '"+name+"' returned a promise. Hooks have to return the data directly.");
			return null;
		}
		return result ?? null;
	}

	//#####################################################################################################
	// Users & Permissions
	//#####################################################################################################
	static getUser(usernameOrMail) {
		const user = CFWServerData.call("user", "User data", usernameOrMail);
		return (user == null || user instanceof User) ? user : new User(user);
	}

	/** Everything is allowed if there is no hook: there is no server that has to be protected. */
	static hasPermission(permission) {
		const hook = CFWServerData.hooks.hasPermission;
		return (hook == null) ? true : hook(permission) === true;
	}

	//#####################################################################################################
	// Files
	//#####################################################################################################
	static selectFile(id) {
		// Excel files can be provided without the hook for other files
		if(CFWServerData.hooks.file == null && CFWServerData.hooks.excel != null) { return new StoredFile(id, null, null); }

		const file = CFWServerData.call("file", "Files", id);
		if(file == null) { return null; }
		if(typeof file === "object" && file.content !== undefined) { return new StoredFile(id, file.name ?? null, file.content); }
		return new StoredFile(id, null, file);
	}

	static retrieveDataAsString(file) {
		if(file.content == null) { return CFWServerData.call("file", "Files", file.id); }
		return (typeof file.content === "string") ? file.content : JSON.stringify(file.content);
	}

	static readExcel(file, sheetName, hasHeader) {
		const rows = CFWServerData.call("excel", "Excel files", file.id, sheetName, hasHeader);
		return (rows == null) ? JsonNull.INSTANCE : ((rows instanceof JsonElement) ? rows : fromPlainValue(rows));
	}

	//#####################################################################################################
	// Credentials
	//#####################################################################################################
	static selectCredentials(idOrName) {
		const credentials = CFWServerData.call("credentials", "Credentials", idOrName);
		return (credentials == null) ? null : new CFWCredentials(credentials);
	}

	//#####################################################################################################
	// Stored Queries
	//#####################################################################################################
	static selectStoredQuery(id) {
		const query = CFWServerData.call("storedQuery", "Stored queries", id);
		if(query == null) { return null; }
		return new StoredQuery((typeof query === "string") ? { id: id, query: query } : query);
	}

	//#####################################################################################################
	// Lists for the Autocomplete
	//#####################################################################################################

	/** Returns the elements which contain the search text in their name, no more than 50. */
	static list(name, search) {
		const hook = CFWServerData.hooks[name];
		if(hook == null) { return []; }
		const elements = hook() ?? [];
		return elements.filter(element => String(element.name ?? "").toLowerCase().includes(search.toLowerCase())).slice(0, 50);
	}

	/** Used by tests to convert a list of rows. */
	static toArray(rows) {
		const array = new JsonArray();
		for(const row of rows) { array.add(fromPlainValue(row)); }
		return array;
	}
}
