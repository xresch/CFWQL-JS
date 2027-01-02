/**************************************************************************************************************
 * The command bollbands: calculates the Bollinger bands for the values of a field.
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
import { BigDecimal, RoundingMode } from "../runtime/java/BigDecimal.js";
import { ArrayList, LinkedHashMap } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandBollBands extends CFWQueryCommand {

	static NAME = "bollbands";
	static TAGS = ["analytics"];
	static SUMMARY = "Calculates the bollinger bands for the values of a field.";
	static SYNTAX = this.NAME+" <param>=<value> [<param>=<value> ...]";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
		+"<li><b>field:&nbsp;</b>Name of the field which contains the value.</li>"
		+"<li><b>prefix:&nbsp;</b>The prefix of the target fields to store the bollinger band values(Default: 'BOLL_').</li>"
		+"<li><b>period:&nbsp;</b>(Optional)The number of datapoints used for creating the bollinger bands(Default: 20).</li>"
		+"<li><b>precision:&nbsp;</b>(Optional)The decimal precision of the moving average (Default: 3, Max: 6).</li>"
		+"</ul>";

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	// Group name and vlaues of the group
	valuesMap = new LinkedHashMap();

	fieldname = null;
	prefix = null;
	precision = null;
	period = null;
	stdevMultiplier = 2;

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
				else if	 ((assignmentName === "prefix")) {		this.prefix = assignmentValue.asString(); }
				else if	 ((assignmentName === "precision")) {		this.precision = assignmentValue.asInteger(); }
				else if	 ((assignmentName === "period")) {	this.period = assignmentValue.asInteger(); }

				else {
					throw new ParseException(CFWQueryCommandBollBands.NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		// Set before the multiplier is calculated from it
		if(this.period == null ) { this.period = 20;}

		// Width of the bands, grows evenly between these periods:
		// 10 = 1.5
		// 20 = 2
		// 50 and more = 2.5
		if(this.period <= 20) {
			this.stdevMultiplier = Math.fround( 1.0 + Math.fround(this.period / 20.0) );
		}else {
			this.stdevMultiplier = Math.min(2.5, 2.0 + (this.period - 20) / 60.0);
		}

		//------------------------------------------
		// Sanitize

		if(this.prefix == null) { this.prefix = "boll-";}
		if(this.precision == null) { this.precision = 6;}

		//------------------------------------------
		// Add Detected Fields
		this.fieldnameAdd(this.prefix+"upper");
		this.fieldnameAdd(this.prefix+"movavg");
		this.fieldnameAdd(this.prefix+"lower");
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
			if(!this.valuesMap.containsKey(groupID)) {
				this.valuesMap.put(groupID, new ArrayList());
			}

			const groupedValues = this.valuesMap.get(groupID);
			groupedValues.add(value.asDecimal());

			const movavg = CFW.Math.bigMovAvg(groupedValues, this.period, this.precision);
			const movstdev = CFW.Math.bigMovStdev(groupedValues, this.period, false, this.precision);

			let bollUpper = null;
			let bollLower = null;

			if(movstdev != null) {
				const offset = movstdev.multiply(new BigDecimal(this.stdevMultiplier));
				bollUpper = movavg.add(offset).setScale(this.precision, RoundingMode.HALF_UP);
				bollLower = movavg.subtract(offset).setScale(this.precision, RoundingMode.HALF_UP);
			}

			record.addProp(this.prefix+"upper", bollUpper);
			record.addProp(this.prefix+"movavg", movavg);
			record.addProp(this.prefix+"lower", bollLower);

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
