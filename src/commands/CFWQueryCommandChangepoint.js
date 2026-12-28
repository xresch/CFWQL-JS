import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonNull } from "../runtime/gson/Gson.js";
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { ArrayList, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2024
 * @license MIT-License
 ************************************************************************************************************/
export class CFWQueryCommandChangepoint extends CFWQueryCommand {

	static COMMAND_NAME = "changepoint";
	static MINUS_ONE = new BigDecimal(-1);

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	groupedRecords = new LinkedHashMap();

	fieldname = null;
	name = null;
	precision = null;
	period = null;
	sensitivity = null;
	windowSize = null;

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
		return [CFWQueryCommandChangepoint.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ANALYTICS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Detects changepoints int time series.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandChangepoint.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
			  +"<li><b>field:&nbsp;</b>Name of the field which contains the value changepoints should be detected in.</li>"
			  +"<li><b>name:&nbsp;</b>The name of the target field to store the detected changepoints. (Default: name+'_changepoint')</li>"
			  +"<li><b>period:&nbsp;</b>The number of datapoints used for the changepoint detection. (Default: 10)</li>"
			  +"<li><b>precision:&nbsp;</b>The decimal precision of the moving average (Default: 6, what is also the maximum).</li>"
			  +"<li><b>sensitivity:&nbsp;</b>A sensitivity multiplier, higher values make the detection less sensitive. (Default: 1.5).</li>"
			  +"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandChangepoint.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandChangepoint.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
				else if	 ((assignmentName === "period")) {	this.period = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "sensitivity")) {	this.sensitivity = assignmentValue.getAsBigDecimal(); }

				else {
					throw new ParseException(CFWQueryCommandChangepoint.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize

		if(this.name == null) { this.name = this.fieldname+"_changepoint";}
		if(this.precision == null) { this.precision = 6;}
		if(this.sensitivity == null ) { this.sensitivity = new BigDecimal(1.5); }

		if(this.period == null ) { this.period = 10; }
		if(this.period % 2 > 0 ) { this.period += 1; }
		if(this.period < 4 ) { this.period = 4; }

		this.windowSize = Math.trunc(this.period / 2);

		//------------------------------------------
		// Add Detected Fields
		this.fieldnameAdd(this.name);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------------
		// Group All Records
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			//----------------------------
			// Create Group String
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			//----------------------------
			// Create and Get Group
			if(!this.groupedRecords.containsKey(groupID)) {
				this.groupedRecords.put(groupID, new ArrayList());
			}

			const group = this.groupedRecords.get(groupID);
			group.add(record);

		}

		//------------------------------------
		// Calculate Values
		if(this.isPreviousDone()) {

			//------------------------------------
			// Iterate the Groups
			for(let group of this.groupedRecords.values()) {

				//------------------------------------
				// Skip Leading Null Values
				for(let i = 0 ; i < group.size(); i++) {

					const record = group.get(i);

					const valuePart = QueryPartValue.newFromJsonElement(record.get(this.fieldname));
					const value = valuePart.getAsBigDecimal();

					//---------------------------
					// Check Nulls
					if(value == null) {
						record.add(this.name, JsonNull.INSTANCE);
						this.outQueue.add(record);
						continue;
					}else {
						// skip all leading null values
						group = group.subList(i, group.size());
						break;
					}
				}

				//------------------------------------
				// Iterate Values in Group
				const values = new ArrayList();
				let lastResult = false;
				for(let k = 0 ; k < group.size(); k++) {

					const record = group.get(k);

					const valuePart = QueryPartValue.newFromJsonElement(record.get(this.fieldname));
					let value = valuePart.getAsBigDecimal();

					//---------------------------
					// Handle Nulls
					if(value == null) {
						value = CFW.Math.ZERO;
					}

					//---------------------------
					// Prepare Data
					values.add(value);

					if(values.size() < this.period ) {
						continue;
					}

					//---------------------------
					// Calculate

					const periodEnd = values.size();
					const periodStart = periodEnd - this.period;
					const windowCenter = periodEnd - this.windowSize;

					const pastWindow = values.subList(periodStart, windowCenter);
					const futureWindow = values.subList(windowCenter, periodEnd);
					const fullWindow = values.subList(periodStart, periodEnd);

					const meanPast = CFW.Math.bigAvg(pastWindow, this.precision, true);
					const meanFuture = CFW.Math.bigAvg(futureWindow, this.precision, true);
					const meanDiffAbs = meanPast.subtract(meanFuture).abs();

					const stdDev = CFW.Math.bigStdev(fullWindow, false, this.precision);
					const stdDevFactor = stdDev.multiply(this.sensitivity);

					let isChangepoint = false;
					if (meanDiffAbs.compareTo(stdDevFactor) > 0) {
						if(lastResult === false) {
							lastResult = true;
							isChangepoint = lastResult;
						}else {
							// only return true once for every changepoint.
							isChangepoint = false;
						}
					}else {
						lastResult = false;
						isChangepoint = lastResult;
					}

					//---------------------------
					// Evaluate
					const recordAtCenter = group.get(windowCenter);
					recordAtCenter.addProperty(this.name, isChangepoint );


				}

				//------------------------------------
				// Send All Records to Out Queue
				for(let k = 0 ; k < group.size(); k++) {
					this.outQueue.add(group.get(k));
				}
			}


			this.setDone();
		}


	}


}
