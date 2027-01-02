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

	static COMMAND_NAME = "movdiff";
	static TAGS = ["analytics", "statistics"];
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
	descriptionShort() {
		return "Calculates a moving difference in percent for the values of a field.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandMovDiff.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
			  +"<li><b>field:&nbsp;</b>Name of the field which contains the value.</li>"
			  +"<li><b>name:&nbsp;</b>The name of the target field to store the moving average value (Default: name+'_movdiff').</li>"
			  +"<li><b>period:&nbsp;</b>The number of datapoints used for creating the moving difference (Default: 10).</li>"
			  +"<li><b>precision:&nbsp;</b>The decimal precision of the moving average (Default: 6, what is also the maximum).</li>"
			  +"</ul>"
				;
	}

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
				else if	 ((assignmentName === "field")) {			this.fieldname = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "name")) {			this.name = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "precision")) {		this.precision = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "period")) {	this.period = assignmentValue.getAsInteger(); }

				else {
					throw new ParseException(CFWQueryCommandMovDiff.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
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
			const value = QueryPartValue.newFromJsonElement(record.get(this.fieldname));

			//----------------------------
			// Create Group String
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			//----------------------------
			// Create and Get Group
			if(!this.periodicMap.containsKey(groupID)) {
				this.periodicMap.put(groupID, CFW.Math.createPeriodic(this.period, this.precision));
			}

			const mathPeriodic = this.periodicMap.get(groupID);
			const big = value.getAsBigDecimal();

			const movdiff = mathPeriodic.calcMovDiff(big);

			record.addProperty(this.name, movdiff);

			this.outQueue.add(record);


		}

		this.setDoneIfPreviousDone();

	}
}
