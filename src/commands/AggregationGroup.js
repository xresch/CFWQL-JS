/**************************************************************************************************************
 * A group of records that is created by commands like stats and aggregate. Holds the values of the group, and
 * the functions that calculate the statistics.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { ArrayList, LinkedHashMap } from "../runtime/java/JavaCollections.js";

export class AggregationGroup {

	initialResultObject = null;
	groupValues = null;
	targetFieldnames = new ArrayList();
	functionMap = new LinkedHashMap();

	aggregatedValues = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(initialResultObject, groupValues) {
		this.initialResultObject = initialResultObject;
		this.groupValues = groupValues;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getGroupValues() {
		return this.groupValues;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	addFunctions(functions) {

		for(const entry of functions.entrySet()) {
			this.addFunction(entry.getKey(), entry.getValue());
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	addFunction(targetFieldname, functionPart) {

		this.targetFieldnames.add(targetFieldname);
		const instanceID = functionPart.createManagedInstance();
		this.functionMap.put(instanceID, functionPart);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	doAggregation(object) {

		for(const entry of this.functionMap.entrySet()) {
			entry.getValue().aggregateFunctionInstance(entry.getKey(), object);
		}
	}

	/***********************************************************************************************
	 * Aggregates the values for this group if not already done and returns a map of the values.
	 ***********************************************************************************************/
	getAggregatedValues() {

		if(this.aggregatedValues == null) {
			this.aggregatedValues = new LinkedHashMap();

			let index = 0;
			for(const entry of this.functionMap.entrySet()) {
				const propertyName = this.targetFieldnames.get(index);

				const instanceID = entry.getKey();
				const functionPart = entry.getValue();
				const aggregationValue = functionPart.executeFunctionInstance(instanceID, null);

				this.aggregatedValues.put(propertyName, aggregationValue);
				index++;
			}
		}

		return this.aggregatedValues;
	}

	/***********************************************************************************************
	 * Converts this group to a record.
	 ***********************************************************************************************/
	toRecord() {

		for(const entry of this.getAggregatedValues().entrySet()) {
			const fieldname = entry.getKey();
			const aggregationValue = entry.getValue();
			aggregationValue.addToJsonObject(fieldname, this.initialResultObject);
		}

		return new EnhancedJsonObject(this.initialResultObject);
	}

	/***********************************************************************************************
	 * Adds the aggregated values to the given record.
	 ***********************************************************************************************/
	addToRecord(record) {

		for(const entry of this.getAggregatedValues().entrySet()) {
			const fieldname = entry.getKey();
			const aggregationValue = entry.getValue();
			aggregationValue.addToJsonObject(fieldname, record);
		}

	}

}
