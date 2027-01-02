/**************************************************************************************************************
 * Counterparts of the classes CFWObject and CFWField of the Java project: the parameters of sources and commands
 * with their types, default values and validators.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { LinkedHashMap, ArrayList } from "../java/JavaCollections.js";
import { Integer, JavaBoolean } from "../java/JavaNumbers.js";
import { CFWContextRequest } from "./CFWContextRequest.js";
import { CFWJson } from "./CFWJson.js";
import { CFWLog } from "./CFWLog.js";
import { CFWMessages } from "./CFWMessages.js";
import { CFWSecurity } from "./CFWSecurity.js";

/**************************************************************************************************************
 * Types of form fields. Queries do not have forms, the type is only kept as information.
 **************************************************************************************************************/
export const FormFieldType = Object.freeze({ TEXT: "TEXT", TEXTAREA: "TEXTAREA", NUMBER: "NUMBER", BOOLEAN: "BOOLEAN" });

/**************************************************************************************************************
 * Base class for validators. The method validate(value) returns true if the value is valid.
 **************************************************************************************************************/
export class CustomValidator {

	field = null;
	invalidMessage = "";

	setValidateable(field) { this.field = field; }
	getInvalidMessage() { return this.invalidMessage; }
	setInvalidMessage(message) { this.invalidMessage = message; return this; }
	validate(value) { throw new Error("CustomValidator.validate() has to be implemented."); }
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class NotNullOrEmptyValidator extends CustomValidator {

	validate(value) {
		if(value == null || value === "" || (typeof value.isEmpty === "function" && value.isEmpty())) {
			this.setInvalidMessage("The field "+this.field.getLabel()+" cannot be empty.");
			return false;
		}
		return true;
	}
}

/**************************************************************************************************************
 * One parameter of a source.
 **************************************************************************************************************/
export class CFWField {

	static logger = CFWLog.getLogger("CFWField");

	value = null;
	description = null;
	validators = [];
	invalidMessages = new ArrayList();
	allowHTML = false;
	sanitizeStrings = true;

	constructor(valueType, formFieldType, name) {
		this.valueType = valueType;
		this.formFieldType = formFieldType;
		this.name = name;
	}

	static newString(type, name) { return new CFWField("String", type, name); }
	static newInteger(type, name) { return new CFWField("Integer", type, name); }
	static newBoolean(type, name) { return new CFWField("Boolean", type, name); }

	getName() { return this.name; }

	/** Creates "My Field Name" out of "my_field-name". */
	getLabel() {
		return this.name.split(/[-_]/).map(part => part.charAt(0).toUpperCase() + part.substring(1)).join(" ");
	}

	getDescription() { return this.description; }
	setDescription(description) { this.description = description; return this; }
	getValue() { return this.value; }
	setValue(value) { this.value = value; return this; }

	/** Takes the values exactly as they are. */
	disableSanitization() {
		this.allowHTML = true;
		this.sanitizeStrings = false;
		return this;
	}

	allowHTMLContent(isAllowed) { this.allowHTML = isAllowed; return this; }

	addValidator(validator) {
		validator.setValidateable(this);
		this.validators.push(validator);
		return this;
	}

	getInvalidationMessages() { return this.invalidMessages; }

	/******************************************************************************************************
	 * Validates the value, and sets it when it is valid. Adds an error message for every problem.
	 ******************************************************************************************************/
	setValueValidated(value) {

		this.invalidMessages = new ArrayList();
		for(const validator of this.validators) {
			if(!validator.validate(value)) { this.invalidMessages.add(validator.getInvalidMessage()); }
		}

		if(!this.invalidMessages.isEmpty()) {
			for(const message of this.invalidMessages) { CFWMessages.addErrorMessage(message); }
			return false;
		}
		return this.setValueConvert(value);
	}

	/******************************************************************************************************
	 * Converts the value to the type of the field.
	 ******************************************************************************************************/
	setValueConvert(value) {

		if(value == null || (this.valueType === "String" && String(value) === "")) { this.value = null; return true; }

		const text = String(value);
		if(this.valueType === "String") { this.value = this.sanitizeString(text); return true; }

		if(text.trim() === "") {
			this.value = (this.valueType === "Boolean") ? false : null;
			return true;
		}

		if(this.valueType === "Boolean") { this.value = JavaBoolean.parseBoolean(text.trim()); return true; }

		this.value = Integer.parseInt(text);
		return true;
	}

	sanitizeString(text) {
		if(!this.allowHTML && !CFWContextRequest.hasPermission("Allow HTML")) { return CFWSecurity.escapeHTMLEntities(text); }
		if(this.sanitizeStrings && !CFWContextRequest.hasPermission("Allow Javascript")) { return CFWSecurity.sanitizeHTML(text); }
		return text;
	}
}

/**************************************************************************************************************
 * A list of fields, used for the parameters of a source.
 **************************************************************************************************************/
export class CFWObject {

	static logger = CFWLog.getLogger("CFWObject");

	fields = new LinkedHashMap();

	addField(field) {
		this.fields.put(field.getName(), field);
		return this;
	}

	getField(name) { return this.fields.get(name); }
	getFields() { return this.fields; }

	/******************************************************************************************************
	 * Takes over the values of the JSON object. Returns true if all of them are valid.
	 ******************************************************************************************************/
	mapJsonFields(element) {

		if(!element.isJsonObject()) {
			new CFWLog(CFWObject.logger).severe("JsonElement has to be of the type object.");
			return false;
		}

		let isValid = true;
		for(const entry of element.entrySet()) {

			const field = this.getField(entry.getKey());
			if(field == null) {
				new CFWLog(CFWObject.logger).silent(true).finer("The field with name '"+entry.getKey()+"' is unknown for this type.");
				continue;
			}

			const value = entry.getValue();
			if(value.isJsonNull()) { isValid = field.setValueValidated(null) && isValid; }
			else if(value.isJsonPrimitive()) { isValid = field.setValueValidated(value.getAsString()) && isValid; }
			else { isValid = field.setValueValidated(CFWJson.toJSON(value)) && isValid; }
		}
		return isValid;
	}
}
