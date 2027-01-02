/**************************************************************************************************************
 * The result of a single query: its records and fields, and how they are displayed.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { EnhancedJsonObject } from "./EnhancedJsonObject.js";
import { JsonArray, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryResult {

	static RESULTFIELDS_RESULTS = "records";
	static RESULTFIELDS_DISPLAY_SETTINGS = "displaySettings";
	static RESULTFIELDS_METADATA = "metadata";
	static RESULTFIELDS_DETECTED_FIELDS = "detectedFields";
	static RESULTFIELDS_GLOBALS = "globals";
	static RESULTFIELDS_EXEC_TIME_MILLIS = "execTimeMillis";
	static RESULTFIELDS_RESULT_COUNT = "resultCount";

	context = null;
	object = new JsonObject();

	enhancedRecords = new ArrayList();

	/****************************************************
	 *
	 * @param context to take the values from
	 * @param resultObject (optional) object with records
	 ****************************************************/
	constructor(context, resultObject = null) {

		//------------------------
		// Set Values from Context
		this.context = context;
		this.setGlobals(context.getGlobals());
		this.setMetadata(context.getMetadata());
		this.setDisplaySettings(context.getDisplaySettings());
		this.setDetectedFields(context.getFieldnamesAsJsonArray());

		//------------------------
		// Set Default Values
		this.setExecTimeMillis(-1);

		//-------------------------------------
		// Sanitize
		if( resultObject == null
		||  ! resultObject.has(CFWQueryResult.RESULTFIELDS_RESULTS)
		||  ! resultObject.get(CFWQueryResult.RESULTFIELDS_RESULTS).isJsonArray()) {
			return;
		}

		//-------------------------------------
		// Take over Records
		const recordsArray = resultObject.get(CFWQueryResult.RESULTFIELDS_RESULTS).getAsJsonArray();

		for(const record of recordsArray) {
			if(record.isJsonObject()) {
				this.enhancedRecords.add(new EnhancedJsonObject( record.getAsJsonObject() ));
			}
		}

	}

	/****************************************************
	 *
	 ****************************************************/
	toJson() {

		const array = new JsonArray();

		for(const record of this.enhancedRecords) {
			array.add(record.getWrappedObject());
		}

		this.object.add(CFWQueryResult.RESULTFIELDS_RESULTS, array);
		this.updateResultCount();

		return this.object;
	}

	/****************************************************
	 * Clones this result and returns the clone.
	 ****************************************************/
	clone() {
		const json = this.toJson();
		const clone =json.deepCopy();
		this.context.createClone(true);
		return new CFWQueryResult(this.context, clone);
	}

	/****************************************************
	 *
	 ****************************************************/
	updateResultCount() {
		this.object.addProperty(CFWQueryResult.RESULTFIELDS_RESULT_COUNT, this.getRecords().size());
		return this;
	}

	/****************************************************
	 *
	 ****************************************************/
	getRecordCount() {
		return this.getRecords().size();
	}

	/****************************************************
	 *
	 ****************************************************/
	getQueryContext() {
		return this.context;
	}

	/****************************************************
	 *
	 ****************************************************/
	setExecTimeMillis(value) {
		this.object.addProperty(CFWQueryResult.RESULTFIELDS_EXEC_TIME_MILLIS, value);
		return this;
	}

	/****************************************************
	 *
	 ****************************************************/
	getExecTimeMillis() {
		return this.object.get(CFWQueryResult.RESULTFIELDS_EXEC_TIME_MILLIS).getAsLong();
	}


	/****************************************************
	 *
	 ****************************************************/
	setGlobals(value) {
		this.object.add(CFWQueryResult.RESULTFIELDS_GLOBALS, value);
		return this;
	}

	/****************************************************
	 *
	 ****************************************************/
	getGlobals() {
		return this.object.get(CFWQueryResult.RESULTFIELDS_GLOBALS).getAsJsonObject();
	}

	/****************************************************
	 *
	 ****************************************************/
	setMetadata(value) {
		this.object.add(CFWQueryResult.RESULTFIELDS_METADATA, value);
		return this;
	}

	/****************************************************
	 * Returns the metadata object, or the metadata
	 * property if a name is given.
	 ****************************************************/
	getMetadata(memberName) {
		const metadata = this.object.get(CFWQueryResult.RESULTFIELDS_METADATA).getAsJsonObject();

		if(memberName === undefined) { return metadata; }

		return metadata.get(memberName);
	}

	/****************************************************
	 * Returns the metadata property by the given name.
	 ****************************************************/
	isMetadataValueTrue(memberName) {
		const metadata = this.object.get(CFWQueryResult.RESULTFIELDS_METADATA).getAsJsonObject();
		const member = metadata.getAsJsonPrimitive(memberName);
		if(member != null
		&& member.isBoolean()
		&& member.getAsBoolean()) {
			return true;
		}

		return false;
	}

	/****************************************************
	 *
	 ****************************************************/
	setDisplaySettings(value) {
		this.object.add(CFWQueryResult.RESULTFIELDS_DISPLAY_SETTINGS, value);
		return this;
	}

	/****************************************************
	 *
	 ****************************************************/
	getDisplaySettings() {
		return this.object.get(CFWQueryResult.RESULTFIELDS_DISPLAY_SETTINGS).getAsJsonObject();
	}

	/****************************************************
	 * @param fieldnames a JsonArray or a set of strings
	 ****************************************************/
	setDetectedFields(fieldnames) {
		let detectedFieldsArray = fieldnames;

		if( !(fieldnames instanceof JsonArray) ) {
			detectedFieldsArray = new JsonArray();
			for(const entry of fieldnames) {
				detectedFieldsArray.add(entry);
			}
		}

		this.object.add(CFWQueryResult.RESULTFIELDS_DETECTED_FIELDS, detectedFieldsArray);
		return this;
	}

	/****************************************************
	 *
	 ****************************************************/
	getDetectedFields() {
		return this.object.get(CFWQueryResult.RESULTFIELDS_DETECTED_FIELDS).getAsJsonArray();
	}

	/****************************************************
	 * @param records a JsonArray of objects, or an ArrayList
	 * of EnhancedJsonObjects
	 ****************************************************/
	setRecords(records) {
		if(records == null) {
			return this;
		}

		if(records instanceof JsonArray) {
			const newRecords = new ArrayList();
			for(const e of records) {

				if(e.isJsonObject()) {
					newRecords.add(new EnhancedJsonObject(e.getAsJsonObject()) );
				}
			}
			this.enhancedRecords = newRecords;
		}else {
			this.enhancedRecords = records;
		}

		return this;
	}

	/****************************************************
	 *
	 ****************************************************/
	getRecordsAsJsonArray() {

		const array = new JsonArray();

		for(const record of this.enhancedRecords) {
			array.add(record.getWrappedObject());
		}

		return array;
	}

	/****************************************************
	 *
	 ****************************************************/
	getRecords() {
		return this.enhancedRecords;
	}

	/****************************************************
	 *
	 ****************************************************/
	getRecord(index) {
		return this.enhancedRecords.get(index);
	}

	/****************************************************
	 *
	 ****************************************************/
	getRecordAsObject(index) {
		return this.enhancedRecords.get(index).getWrappedObject();
	}


}
