/**************************************************************************************************************
 * Counterpart of the class XRJson of the library XRUtils, in the Java project available as CFW.JSON.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { fromPlainValue, JsonArray, JsonElement, JsonNull, JsonObject, JsonPrimitive, parseJson, writeJson } from "../gson/Gson.js";
import { BigDecimal } from "../java/BigDecimal.js";
import { ArrayList, LinkedHashMap } from "../java/JavaCollections.js";
import { JavaDouble } from "../java/JavaDouble.js";
import { JavaEnum } from "../java/JavaEnum.js";
import { JavaUtils, NumberUtils } from "../java/JavaUtils.js";
import { CFWLog } from "./CFWLog.js";

export class CFWJson {

	static logger = CFWLog.getLogger("CFWJson");

	static ESCAPES = [
		  ["\\", "\\\\"]
		, ["\"", "\\\""]
		, ["\n", "\\n"]
		, ["\r", "\\r"]
		, ["\b", "\\b"]
		, ["\f", "\\f"]
		, ["\t", "\\t"]
	];

	//#####################################################################################################
	// To String
	//#####################################################################################################

	/** Creates JSON that can also be used inside of HTML: characters like < are escaped as \u003c. */
	static toJSON(object) { return writeJson(CFWJson.toTree(object), true); }
	static toJSONPretty(object) { return writeJson(CFWJson.toTree(object), true, "  "); }
	static toJSONPrettyDebugOnly(object) { return CFWJson.toJSONPretty(object).replaceAll("  ", "\t"); }

	/** Returns strings, numbers and booleans as plain text, everything else as JSON. */
	static toString(element) {
		if(element == null || element.isJsonNull()) { return "null"; }
		if(element.isJsonPrimitive()) { return element.getAsString(); }
		return CFWJson.toJSON(element);
	}

	/** Returns the text for every type, null stays null. */
	static elementValueAsString(element) {
		if(element.isJsonNull()) { return null; }
		return element.isJsonPrimitive() ? element.getAsString() : element.toString();
	}

	static escapeString(string) {
		if(string != null) {
			for(const [char, escaped] of CFWJson.ESCAPES) { string = string.replaceAll(char, () => escaped); }
		}
		return string;
	}

	static unescapeString(string) {
		if(string != null) {
			for(const [char, escaped] of CFWJson.ESCAPES) { string = string.replaceAll(escaped, () => char); }
		}
		return string;
	}

	//#####################################################################################################
	// To Element
	//#####################################################################################################

	/******************************************************************************************************
	 * Converts any object to an element: collections, maps, enums, numbers and so on.
	 ******************************************************************************************************/
	static toTree(object) {

		if(object == null) { return JsonNull.INSTANCE; }
		if(object instanceof JsonElement) { return object; }

		// BigDecimals are written without exponent and without zeros at the end
		if(object instanceof BigDecimal) { return new JsonPrimitive(new BigDecimal(object.stripTrailingZeros().toPlainString())); }
		if(["string", "number", "boolean", "bigint"].includes(typeof object) || JavaUtils.isNumber(object)) { return new JsonPrimitive(object); }
		if(object instanceof JavaEnum) { return new JsonPrimitive(object.name()); }

		if(object instanceof LinkedHashMap) {
			const result = new JsonObject();
			for(const entry of object.entrySet()) { result.add(String(entry.getKey()), CFWJson.toTree(entry.getValue())); }
			return result;
		}

		if(typeof object[Symbol.iterator] === "function") {
			const result = new JsonArray();
			for(const element of object) { result.add(CFWJson.toTree(element)); }
			return result;
		}

		return fromPlainValue(object);
	}

	static objectToJsonElement(object) { return CFWJson.toTree(object); }

	/** Parses the text, empty text is null. Throws an exception if it is not valid. */
	static fromJson(jsonString) {
		if(jsonString == null || jsonString.trim() === "") { return JsonNull.INSTANCE; }
		return parseJson(jsonString);
	}

	/** Like fromJson(), but returns an empty object if the text is empty or not valid. */
	static stringToJsonElement(jsonString) {
		if(jsonString == null || jsonString === "") { return new JsonObject(); }
		try {
			return parseJson(jsonString);
		}catch(e) {
			new CFWLog(CFWJson.logger).silent(true).severe("Error parsing jsonString: "+jsonString, e);
			return new JsonObject();
		}
	}

	static valueToJson(object) {
		if(object != null && typeof object.getTime === "function") { return new JsonPrimitive(object.getTime()); }
		if(object instanceof ArrayList || Array.isArray(object)) { return CFWJson.arrayToJsonArray(object); }
		return (object == null || object instanceof JsonElement || typeof object !== "object") ? CFWJson.toTree(object)
				: (JavaUtils.isNumber(object) ? new JsonPrimitive(object) : CFWJson.toTree(object));
	}

	static addObject(target, propertyName, object) { target.add(propertyName, CFWJson.valueToJson(object)); }

	/** Texts that are numbers become numbers. */
	static arrayToJsonArray(array) {
		const result = new JsonArray();
		for(const element of array ?? []) {
			if(typeof element === "string" && NumberUtils.isParsable(element)) { result.add(JavaDouble.box(Number(element))); }
			else { result.add((element == null) ? null : CFWJson.valueToJson(element)); }
		}
		return result;
	}

	/** Strings, numbers and booleans as text, null stays null. */
	static jsonToStringArrayList(jsonArray) {
		const list = new ArrayList();
		for(const element of jsonArray) { list.add( element.isJsonNull() ? null : element.getAsString() ); }
		return list;
	}

	static isNull(element) { return element == null || element.isJsonNull(); }
}
