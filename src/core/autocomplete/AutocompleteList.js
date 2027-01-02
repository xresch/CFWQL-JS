/**************************************************************************************************************
 * A list with suggestions of the editor, and an optional title.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { AutocompleteItem } from "./AutocompleteItem.js";
import { JsonArray, JsonObject } from "../../runtime/gson/Gson.js";
import { ArrayList } from "../../runtime/java/JavaCollections.js";

export class AutocompleteList {

	// value / label pairs
	items = new ArrayList();
	_title = null;


	/*************************************************************************
	 * Add an item to the autocomplete results. The value will also be used
	 * as the label if no label is given.
	 * @param value the value or an AutocompleteItem
	 * @param label (optional)
	 * @param description (optional)
	 * @return
	 *************************************************************************/
	addItem(value, label = value, description = null) {
		if(value instanceof AutocompleteItem) {
			this.items.add(value);
		}else {
			this.items.add(new AutocompleteItem(value, label, description));
		}
		return this;
	}

	/*************************************************************************
	 * Add a title to this list, useful when working with multiple lists.
	 *************************************************************************/
	title(title) {
		this._title = title;
		return this;
	}


	/*************************************************************************
	 * Convert to JSON
	 *************************************************************************/
	toJson() {

		const object = new JsonObject();
		object.addProperty("title", this._title);

		const array = new JsonArray();
		object.add("items", array);
		for(const item of this.items) {
			array.add(item.toJson());
		}

		return object;
	}

	getItems() {
		return this.items;
	}

	size() {
		return this.items.size();
	}

}
