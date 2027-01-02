/**************************************************************************************************************
 * The command movstdev: calculates a moving standard deviation for the values of a field.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, LinkedHashMap } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandMovStdev extends CFWQueryCommand {

	static NAME = "movstdev";
	static TAGS = ["analytics", "statistics"];
	static SUMMARY = "Calculates a moving standard deviation for the values of a field.";
	static SYNTAX = this.NAME+" <param>=<value> [<param>=<value> ...]";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
		+"<li><b>field:&nbsp;</b>Name of the field which contains the value.</li>"
		+"<li><b>name:&nbsp;</b>The name of the target field to store the moving average value (Default: name+'_SMA').</li>"
		+"<li><b>period:&nbsp;</b>The number of datapoints used for creating the moving average (Default: 10).</li>"
		+"<li><b>precision:&nbsp;</b>The decimal precision of the moving average (Default: 6).</li>"
		+"<li><b>population:&nbsp;</b>Set to true to use population instead of sample (Default: false).</li>"
		+"</ul>";

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	// Group name and vlaues of the group
	periodicMap = new LinkedHashMap();

	fieldname = null;
	name = null;
	precision = null;
	period = null;
	population = null;


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {
		this.addAssignments(parser, parts);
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
				else if	 ((assignmentName === "field")) {			this.fieldname = assignmentValue.asString(); }
				else if	 ((assignmentName === "name")) {			this.name = assignmentValue.asString(); }
				else if	 ((assignmentName === "precision")) {		this.precision = assignmentValue.asInteger(); }
				else if	 ((assignmentName === "period")) {	this.period = assignmentValue.asInteger(); }
				else if	 ((assignmentName === "population")) {	this.population = assignmentValue.asBoolean(); }

				else {
					throw new ParseException(CFWQueryCommandMovStdev.NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize

		if(this.precision == null) { this.precision = 6;}
		if(this.period == null ) { this.period = 10;}
		if(this.name == null) { this.name = "stdev"+this.period;}
		if(this.population == null) { this.population = false;}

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
			const value = QueryPartValue.ofJson(record.get(this.fieldname));

			//----------------------------
			// Create Group String
			let groupID = "";

			for(const fieldname of this.groupByFieldnames) {
				const element = record.get(fieldname);
				if(element == null || element.isJsonNull()) {
					groupID += "-cfwNullPlaceholder";
				}else {
					groupID += record.get(fieldname).toString();
				}
			}

			//----------------------------
			// Create and Get Group
			if(!this.periodicMap.containsKey(groupID)) {
				this.periodicMap.put(groupID, CFW.Math.createPeriodic(this.period, this.precision));
			}

			const mathPeriodic = this.periodicMap.get(groupID);
			const big = value.asDecimal();

			const movavg = mathPeriodic.calcMovStdev(big, this.population);

			record.addProp(this.name, movavg);

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
