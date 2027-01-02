/**************************************************************************************************************
 * The list with the results of all queries that have been executed together.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JsonArray } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryResultList {


	resultList = new ArrayList();


	/****************************************************
	 *
	 ****************************************************/
	constructor() {

	}

	/****************************************************
	 * Returns an array of resultObjects.
	 * Use toJsonRecords() to get all records of all
	 * results in a single array.
	 ****************************************************/
	toJson() {

		const array = new JsonArray();

		for(const result of this.resultList) {
			array.add(result.toJson());
		}
		return array;
	}

	/****************************************************
	 * Returns an array of records
	 ****************************************************/
	toJsonRecords() {

		const array = new JsonArray();

		for(const result of this.resultList) {
			array.addAll(result.getRecordsAsJsonArray());
		}
		return array;
	}

	/****************************************************
	 *
	 ****************************************************/
	size() {
		return this.resultList.size();
	}

	/****************************************************
	 * Returns the result at the specified position in this list.
	 ****************************************************/
	get(index) {
		return this.resultList.get(index);
	}

	/****************************************************
	 *
	 ****************************************************/
	addResult(result) {
		if(result == null) {
			return this;
		}

		this.resultList.add(result);
		return this;
	}

	/****************************************************
	 * Return true if the list contained the specified element
	 ****************************************************/
	removeResult(result) {
		if(result == null) {
			return false;
		}

		return this.resultList.remove(result);
	}

	/****************************************************
	 *
	 ****************************************************/
	getResultList() {
		return this.resultList;
	}


}
