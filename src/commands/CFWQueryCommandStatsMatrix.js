/**************************************************************************************************************
 * The command statsmatrix: calculates statistics as a matrix, with the values of one field as columns and of others as rows.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { AggregationGroup } from "./AggregationGroup.js";
import { CFWQueryCommandFormatField } from "./CFWQueryCommandFormatField.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartFunction } from "../parse/QueryPartFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonArray, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, LinkedHashMap, LinkedHashSet, TreeMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandStatsMatrix extends CFWQueryCommand {

	static COMMAND_NAME = "statsmatrix";

	parts = null;

	rowFieldnames = new ArrayList();
	functionMap = new LinkedHashMap();

	// contains row plus columnMaps
	rowMap = new TreeMap();

	columnFieldname = null;

	detectedFieldnames = new LinkedHashSet();
	assignments = new ArrayList();

	listFormatter = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
		const listFormatterParams = new JsonArray();
		listFormatterParams.add("list");
		listFormatterParams.add("none");
		listFormatterParams.add("0px");
		listFormatterParams.add(true);
		this.listFormatter = QueryPartValue.newJson(listFormatterParams);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandStatsMatrix.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_STATS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Creates statistics based on two fields used for columns, rows and an aggregation of values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandStatsMatrix.COMMAND_NAME+" column=<columnFieldname> row=<rowFieldnames> <targetFieldname>=<function(params)> [<targetFieldname>=<function(params)> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			   "<p><b>columnFieldname:&nbsp;</b>The name of the field used as the identifier for the columns.</p>"
			  +"<p><b>rowFieldname:&nbsp;</b>The name of the field(s) used as the identifier for the rows as a string or array of strings.</p>"
			  +"<p><b>targetFieldname:&nbsp;</b>Name of the field to assign the resulting aggregation value.</p>"
			  +"<p><b>function(params):&nbsp;</b>Call of an aggregation function.</p>"
			  +"</p>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandStatsMatrix.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		this.parts = parts;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// keep default
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		for(let i = 0; i < this.parts.size(); i++) {

			const currentPart = this.parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				//--------------------------------------------------
				// Resolve Fieldname=Function
				const assignment = currentPart;
				let assignmentName = assignment.getLeftSideAsString(null);
				const assignmentValuePart = (currentPart).getRightSide();

				if(assignmentName != null) {
					assignmentName = assignmentName.trim();
					//--------------------------------------------------
					// By Parameter
					if((assignmentName.toLowerCase() === "column")) {
						const assignmentValue = currentPart.determineValue(null);
						this.columnFieldname = assignmentValue.getAsString();
					} else if((assignmentName.toLowerCase() === "row")) {
						const assignmentValue = currentPart.determineValue(null);
						this.rowFieldnames = assignmentValue.getAsStringArray();
						this.detectedFieldnames.addAll(this.rowFieldnames);

					//--------------------------------------------------
					// Any other parameter
					} else {

						if(assignmentValuePart instanceof QueryPartFunction) {
							const func = (assignmentValuePart);
							const functionInstance = func.getFunctionInstance();
							if(functionInstance.supportsAggregation()) {
								this.functionMap.put(assignmentName, func);
							}else {
								throw new ParseException(CFWQueryCommandStatsMatrix.COMMAND_NAME+": Function '"+functionInstance.uniqueName()+"' does not support aggregations.", -1);
							}
						}else {
							throw new ParseException(CFWQueryCommandStatsMatrix.COMMAND_NAME+": Value must be an aggregation function.", -1);
						}
					}

				}else {
					throw new ParseException(CFWQueryCommandStatsMatrix.COMMAND_NAME+": left side of an assignment cannot be null.", -1);
				}

				this.assignments.add(currentPart);
			}else {
				throw new ParseException(CFWQueryCommandStatsMatrix.COMMAND_NAME+": Only assignment expressions(key=value) allowed.", -1);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			//----------------------------
			// Create Group String
			let columnValue =
					QueryPartValue.newFromJsonElement(
							record.get(this.columnFieldname)
						).getAsString();
			columnValue = (columnValue == null) ? "null" : columnValue;
			this.detectedFieldnames.add(columnValue);

			//----------------------------
			// Create Row Group String
			const rowID = record.createGroupIDString(this.rowFieldnames);


			//----------------------------
			// Create and Get Group
			if(!this.rowMap.containsKey(rowID)) {
				const newColumnMap = new TreeMap();
				this.rowMap.put(rowID, newColumnMap);
			}

			const columnMap = this.rowMap.get(rowID);

			if(!columnMap.containsKey(columnValue)) {

				const objectWithValues = new JsonObject();
				for(const fieldname of this.rowFieldnames) {

					const element = record.get(fieldname);
					objectWithValues.add(fieldname, element);
				}
				const newGroup = new AggregationGroup(new JsonObject(), objectWithValues);
				newGroup.addFunctions(this.functionMap);
				columnMap.put(columnValue, newGroup);
			}

			const currentGroup = columnMap.get(columnValue);

			//----------------------------
			// CreateGrouping
			currentGroup.doAggregation(record);

		}

		//----------------------------
		// Create Result Records
		if(this.isPreviousDone() && this.getInQueue().isEmpty()) {

			for(const rowEntry of this.rowMap.entrySet()) {
				const newRecord = new EnhancedJsonObject();
				let isGroupAdded = false;
				for(const columnsEntry of rowEntry.getValue().entrySet()) {

					if(!isGroupAdded) {
						newRecord.addAll(columnsEntry.getValue().getGroupValues());
						isGroupAdded = true;
					}

					const value = columnsEntry.getValue().toRecord();
					if(value.size() === 1) {
						let unboxedValue = null;
						for(const onlyKey of value.keySet()) { unboxedValue = value.get(onlyKey); }
						newRecord.add(columnsEntry.getKey(), unboxedValue);
					}else {
						newRecord.add(columnsEntry.getKey(), value.getWrappedObject());
					}

				}
				this.outQueue.add(newRecord);
			}

			//----------------------------
			// Handle Fields
			for(const fieldname of this.detectedFieldnames) {
				CFWQueryCommandFormatField.addFormatter(this.parent.getContext(), fieldname, this.listFormatter);
			}
			this.fieldnameKeep(...this.detectedFieldnames.toArray([]));

			this.setDone();
		}

	}

}
