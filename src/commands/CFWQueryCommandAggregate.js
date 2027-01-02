/**************************************************************************************************************
 * The command aggregate: calculates statistics over all records or per group, and adds them to every record.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { AggregationGroup } from "./AggregationGroup.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartFunction } from "../parse/QueryPartFunction.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandAggregate extends CFWQueryCommand {

	static COMMAND_NAME = "aggregate";

	parts = null;

	groupByFieldnames = new ArrayList();
	functionMap = new LinkedHashMap();

	// contains groupID and aggregationGroup
	groupMap = new LinkedHashMap();

	detectedFieldnames = new ArrayList();
	assignments = new ArrayList();

	recordsArray = new ArrayList();


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandAggregate.COMMAND_NAME];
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
		return "Creates statistics based on field values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandAggregate.COMMAND_NAME+" by=<arrayOfFieldnames> <targetFieldname>=function(params) [<targetFieldname>=function(params) ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>arrayOfFieldnames:&nbsp;</b>The names of the fields used to group the statistics.</p>"
			  +"<p><b>targetFieldname:&nbsp;</b>Name of the field to assign the resulting aggregation value.</p>"
			  +"<p><b>function(params):&nbsp;</b>Call of an aggregation function.</p>"
			  +"</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandAggregate.COMMAND_NAME+".html");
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
				const assignmentName = assignment.getLeftSideAsString(null);
				const assignmentValuePart = (currentPart).getRightSide();

				if(assignmentName != null) {
					//--------------------------------------------------
					// By Parameter
					if((assignmentName.trim() === "by")) {
						const assignmentValue = currentPart.determineValue(null);
						const fieldnames = assignmentValue.getAsStringArray();
						this.groupByFieldnames.addAll(fieldnames);
						this.detectedFieldnames.addAll(fieldnames);
					}
					//--------------------------------------------------
					// Any other parameter
					else {

						this.detectedFieldnames.add(assignmentName);

						if(assignmentValuePart instanceof QueryPartFunction) {
							const func = (assignmentValuePart);
							const functionInstance = func.getFunctionInstance();
							if(functionInstance.supportsAggregation()) {
								this.functionMap.put(assignmentName, func);
							}else {
								throw new ParseException(CFWQueryCommandAggregate.COMMAND_NAME+": Function '"+functionInstance.uniqueName()+"' does not support aggregations.", -1);
							}
						}else {
							throw new ParseException(CFWQueryCommandAggregate.COMMAND_NAME+": Value must be an aggregation function.", -1);
						}
					}

				}else {
					throw new ParseException(CFWQueryCommandAggregate.COMMAND_NAME+": left side of an assignment cannot be null.", -1);
				}

				this.assignments.add(currentPart);
			}else if(currentPart instanceof QueryPartFunction) {
				//--------------------------------------------------
				// Resolve Function only
				const func = (currentPart);
				const functionInstance = func.getFunctionInstance();
				const fieldname=func.getDefaultLabel();

				this.detectedFieldnames.add(fieldname);

				if(functionInstance.supportsAggregation()) {
					this.functionMap.put(fieldname, func);
				}else {
					throw new ParseException(CFWQueryCommandAggregate.COMMAND_NAME+": Function '"+functionInstance.uniqueName()+"' does not support aggregations.", -1);
				}

			}else {
				throw new ParseException(CFWQueryCommandAggregate.COMMAND_NAME+": Only assignment expressions(key=value) allowed.", -1);
			}
		}


		this.fieldnameAddAll(this.detectedFieldnames);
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
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			record.addMetadata("groupID", groupID);
			this.recordsArray.add(record);
			//----------------------------
			// Create and Get Group

			if(!this.groupMap.containsKey(groupID)) {
				const object = new JsonObject();
				for(const fieldname of this.groupByFieldnames) {

					const element = record.get(fieldname);
					object.add(fieldname, element);
				}

				const newGroup = new AggregationGroup(object, null);

				newGroup.addFunctions(this.functionMap);
				this.groupMap.put(groupID, newGroup);
			}

			const currentGroup = this.groupMap.get(groupID);

			//----------------------------
			// CreateGrouping
			currentGroup.doAggregation(record);

		}

		//----------------------------
		// Add records to group
		if(this.isPreviousDone()) {
			for(const record of this.recordsArray) {
				const group = this.groupMap.get(record.getMetadata("groupID"));
				group.addToRecord(record);
				this.outQueue.add(record);
			}

			this.setDone();
		}

	}

}
