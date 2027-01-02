/**************************************************************************************************************
 * Class Representing items in AutocompleteLists.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFW } from "../../runtime/cfw/CFW.js";
import { JsonObject } from "../../runtime/gson/Gson.js";

export class AutocompleteItem {

	_value = null;
	_label = null;
	_description = null;

	//Methods:
	//exchange - fully replaces the current value of the input element (default)
	//append - append the value to the end of the search string
	//replacelast:<stringToReplace> - replaces the last occurrence of the search string with the value of the item
	//replacebeforecursor:<stringToReplace> - replaces the last occurrence of the search string before the cursor with the value of the item
	method = "exchange";

	constructor(value = null, label = value, description = null) {
		this._value = value;
		this._label = label;
		this._description = description;
	}

	value(value) {
		if(value === undefined) { return this._value; }

		this._value = value;
		return this;
	}

	label(label) {
		if(label === undefined) { return this._label; }

		this._label = label;
		return this;
	}

	description(description) {
		if(description === undefined) { return this._description; }

		this._description = description;
		return this;
	}

	setMethodReplaceLast(replaceThis) {
		this.method = "replacelast:"+replaceThis;
		return this;
	}

	setMethodReplaceBeforeCursor(replaceThis) {
		this.method = "replacebeforecursor:"+replaceThis;
		return this;
	}

	setMethodAppend() {
		this.method = "append";
		return this;
	}

	/*************************************************************************
	 * Convert to JSON
	 *************************************************************************/
	toJson() {
		const jsonItem = new JsonObject();

		CFW.JSON.addObject(jsonItem, "value", this._value);
		CFW.JSON.addObject(jsonItem, "label", this._label);
		CFW.JSON.addObject(jsonItem, "description", this._description);
		CFW.JSON.addObject(jsonItem, "method", this.method);
		return jsonItem;
	}

}
