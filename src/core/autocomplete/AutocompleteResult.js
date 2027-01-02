/**************************************************************************************************************
 * The suggestions of the editor: one or multiple lists, and a description that is displayed next to them.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { AutocompleteList } from "./AutocompleteList.js";
import { CFW } from "../../runtime/cfw/CFW.js";
import { JsonArray, JsonObject } from "../../runtime/gson/Gson.js";
import { ArrayList } from "../../runtime/java/JavaCollections.js";

export class AutocompleteResult {

	listArray = new ArrayList();

	htmlDescription = null;

	constructor(listOrMap = null) {
		if(listOrMap != null) {
			this.addList(listOrMap);
		}
	}


	addList(listOrMap) {

		let list = listOrMap;

		if( !(listOrMap instanceof AutocompleteList) ) {
			list = new AutocompleteList();
			for(const entry of listOrMap.entrySet()) {
				list.addItem(entry.getKey(), entry.getValue());
			}
		}

		this.listArray.add(list);
		return this;
	}

	getLists() {
		return this.listArray;
	}

	getHTMLDescription() {
		return this.htmlDescription;
	}

	setHTMLDescription(htmlDescription) {
		this.htmlDescription = htmlDescription;
		return this;
	}

	/*************************************************************************
	 * Convert to JSON
	 *************************************************************************/
	toJson() {
		const array = new JsonArray();

		for(const list of this.listArray) {
			array.add(list.toJson());
		}

		const resultObject = new JsonObject();

		CFW.JSON.addObject(resultObject, "lists", array);
		CFW.JSON.addObject(resultObject, "description", this.htmlDescription);

		return resultObject;
	}

}
