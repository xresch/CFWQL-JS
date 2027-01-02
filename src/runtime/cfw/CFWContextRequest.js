/**************************************************************************************************************
 * Collects the messages for the user that are created while a query is executed.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JsonArray, JsonObject } from "../gson/Gson.js";
import { LinkedHashMap } from "../java/JavaCollections.js";
import { CFWServerData } from "./CFWServerData.js";

/**************************************************************************************************************
 * One message for the user. The equivalent in the Java project is CFWHTMLItemAlertMessage.
 **************************************************************************************************************/
export class AlertMessage {

	constructor(type, message) {
		this.type = type;
		this.message = message;
	}

	getType() { return this.type; }
	getMessage() { return this.message; }
}

/**************************************************************************************************************
 * Holds everything that belongs to one execution: the messages and the data that is passed to source direct.
 *
 * In the Java project this is the HTTP request. Only one query is running at any moment, therefore one active
 * context is enough: the class Steps activates it whenever the query continues. Executions can be nested, for
 * example when a server hook executes a query itself.
 **************************************************************************************************************/
export class CFWContextRequest {

	static current = new CFWContextRequest();

	/** The same message is only shown once, a later one with the same text replaces the type of the first. */
	alertMap = new LinkedHashMap();

	/** Element with the data for source direct, or null if no data has been passed. */
	directData = null;

	/** Set by tests or by CFWQuery.setHooks(). */
	sessionData = null;

	/** Time when the query should let the page do something else, see Steps. */
	pauseAtMillis = Infinity;

	/******************************************************************************************************
	 * Executes the function with a new context and activates the previous one afterwards.
	 ******************************************************************************************************/
	static runWith(context, func) {
		const previous = CFWContextRequest.current;
		CFWContextRequest.current = context;
		try {
			return func();
		}finally {
			CFWContextRequest.current = previous;
		}
	}

	static addAlertMessage(type, message) {
		CFWContextRequest.current.alertMap.put(message, new AlertMessage(type, message));
	}

	static getAlertMap() { return CFWContextRequest.current.alertMap; }
	static clearMessages() { CFWContextRequest.current.alertMap.clear(); }
	static getDirectData() { return CFWContextRequest.current.directData; }

	static getAlertsAsJSONArray() {
		const array = new JsonArray();
		for(const alert of CFWContextRequest.getAlertMap().values()) {
			const object = new JsonObject();
			object.addProperty("type", alert.getType().toString());
			object.addProperty("message", alert.getMessage());
			array.add(object);
		}
		return array;
	}

	static setSessionData(sessionData) { CFWContextRequest.current.sessionData = sessionData; }

	/******************************************************************************************************
	 * The user of the session, or the one provided by the hook.
	 * @param isNeeded false if it is fine when there is no user, true to add an error message in that case
	 ******************************************************************************************************/
	static getUser(isNeeded = true) {
		const session = CFWContextRequest.current.sessionData;
		if(session != null) { return session.getUser(); }
		return (isNeeded || CFWServerData.hooks.user != null) ? CFWServerData.getUser(null) : null;
	}

	static hasPermission(permission) { return CFWServerData.hasPermission(permission); }
}
