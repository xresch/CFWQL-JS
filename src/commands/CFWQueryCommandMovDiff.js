/**************************************************************************************************************
 * The command movdiff: calculates a moving difference in percent for the values of a field.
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
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { ArrayList, LinkedHashMap } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandMovDiff extends CFWQueryCommand {

	static NAME = "movdiff";
	static TAGS = ["analytics", "statistics"];
	static SUMMARY = "Calculates a moving difference in percent for the values of a field.";
	static SYNTAX = this.NAME+" <param>=<value> [<param>=<value> ...]";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
		+"<li><b>field:&nbsp;</b>Name of the field which contains the value.</li>"
		+"<li><b>name:&nbsp;</b>The name of the target field to store the moving average value (Default: name+'_movdiff').</li>"
		+"<li><b>period:&nbsp;</b>The number of datapoints used for creating the moving difference (Default: 10).</li>"
		+"<li><b>precision:&nbsp;</b>The decimal precision of the moving average (Default: 6, what is also the maximum).</li>"
		+"</ul>";

	static MINUS_ONE = new BigDecimal(-1);

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	// Group name and vlaues of the group
	periodicMap = new LinkedHashMap();


	fieldname = null;
	name = null;
	precision = null;
	period = null;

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

				else {
					throw new ParseException(CFWQueryCommandMovDiff.NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize

		if(this.name == null) { this.name = this.fieldname+"_movdiff";}
		if(this.precision == null) { this.precision = 6;}
		if(this.period == null ) { this.period = 10;}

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
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			//----------------------------
			// Create and Get Group
			if(!this.periodicMap.containsKey(groupID)) {
				this.periodicMap.put(groupID, CFW.Math.createPeriodic(this.period, this.precision));
			}

			const mathPeriodic = this.periodicMap.get(groupID);
			const big = value.asDecimal();

			const movdiff = mathPeriodic.calcMovDiff(big);

			record.addProp(this.name, movdiff);

			this.outQueue.add(record);


		}

		this.setDoneIfPreviousDone();

	}
}
