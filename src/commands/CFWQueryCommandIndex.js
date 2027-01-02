/**************************************************************************************************************
 * The command index: calculates an index for the values of a field, relative to the first value.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonNull } from "../runtime/gson/Gson.js";
import { ArrayList, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandIndex extends CFWQueryCommand {

	static COMMAND_NAME = "index";

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	// Group name and the first non null value of the group
	groupsMap = new LinkedHashMap();

	fieldname = null;
	name = null;
	precision = null;
	base = null;


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ANALYTICS);
		tags.add(_CFWQueryCommon.TAG_STATS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandIndex.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Calculates an index for the values of a field.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandIndex.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
			  +"<li><b>field:&nbsp;</b>Name of the field which contains the value.</li>"
			  +"<li><b>name:&nbsp;</b>The name of the target field to store the calculated index value(Default: name+'_index').</li>"
			  +"<li><b>base:&nbsp;</b>The base of the index, e.g 100. By default, percentage will be returned. (Default: null).</li>"
			  +"<li><b>precision:&nbsp;</b>The maximum decimal precision used in the calculation. (Default: 6).</li>"
			  +"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandIndex.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				this.assignmentParts.add(currentPart);

			}else {
				parser.throwParseException(CFWQueryCommandIndex.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
			}
		}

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

		// by=<fieldname>
		// target=GROUP
		// step=10
		// precision=1
		// period=10

		//------------------------------------------
		// Get Parameters
		for(const assignment of this.assignmentParts) {

			let assignmentName = assignment.getLeftSideAsString(null);
			const assignmentValue = assignment.determineValue(null);

			if(assignmentName != null) {
				assignmentName = assignmentName.trim().toLowerCase();

				if((assignmentName.trim() === "by")) {
					const fieldnames = assignmentValue.getAsStringArray();
					this.groupByFieldnames.addAll(fieldnames);
				}
				else if	 ((assignmentName === "field")) {			this.fieldname = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "name")) {			this.name = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "precision")) {		this.precision = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "base")) {	this.base = assignmentValue.getAsBigDecimal(); }

				else {
					throw new ParseException(CFWQueryCommandIndex.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize

		if(this.name == null) { this.name = this.fieldname+"_index";}
		if(this.precision == null) { this.precision = 6;}


		//------------------------------------------
		// Add Detected Fields
		this.fieldnameAdd(this.name);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			const record = this.inQueue.poll();
			const valuePart = QueryPartValue.newFromJsonElement(record.get(this.fieldname));
			const currentValue = valuePart.getAsBigDecimal();

			//----------------------------
			// Create Group String
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			//----------------------------
			// Create Group and Get First Value
			if(!this.groupsMap.containsKey(groupID)) {
				this.groupsMap.put(groupID, currentValue);
			}

			let firstValue = this.groupsMap.get(groupID);

			if(firstValue == null) {
				this.groupsMap.put(groupID, currentValue);
				firstValue = currentValue;
			}

			//----------------------------
			// Calculate Index

			if(currentValue == null || firstValue.signum() === 0) {
				// no index without a value, or if the first value is zero (division by zero)
				record.add(this.name, JsonNull.INSTANCE);

			}else {

				if(this.base == null) {
					// Return Percentages
					const percentageIndex =
							currentValue.subtract(firstValue)
									  .multiply(CFW.Math.BIG_100)
									  .divide(firstValue, this.precision, CFW.Math.ROUND_UP);
					record.addProperty(this.name, percentageIndex);
				}else {
					// Return index
					const percentageIndex =
							currentValue.multiply(this.base)
									  .divide(firstValue, this.precision, CFW.Math.ROUND_UP);
					record.addProperty(this.name, percentageIndex);
				}
			}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}

}
