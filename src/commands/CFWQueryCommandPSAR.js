/**************************************************************************************************************
 * The command psar: calculates the parabolic SAR (stop and reverse) for the values of a field.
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
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { ArrayList, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandPSAR extends CFWQueryCommand {

	static COMMAND_NAME = "psar";

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	// Group name and vlaues of the group
	periodicMap = new LinkedHashMap();

	highFieldname = null;
	lowFieldname = null;
	name = null;
	precision = null;
	acceleration = null;
	accelerationMax = null;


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
		return [CFWQueryCommandPSAR.COMMAND_NAME];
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
		return "Calculates parabolic SAR (stop and reverse) for the values of a field.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandPSAR.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
			  +"<li><b>high:&nbsp;</b>Name of the field which contains the high value.</li>"
			  +"<li><b>low:&nbsp;</b>Name of the field which contains the low value.</li>"
			  +"<li><b>name:&nbsp;</b>The name of the target field to store the moving average value(Default: 'psar').</li>"
			  +"<li><b>acceleration:&nbsp;</b>The acceleration for the calculation (Default: 0.02).</li>"
			  +"<li><b>accelerationMax:&nbsp;</b>The maximum acceleration for the calculation (Default: 0.2).</li>"
			  +"<li><b>precision:&nbsp;</b>The decimal precision of the moving average (Default: 6, what is also the maximum).</li>"
			  +"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandPSAR.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandPSAR.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
				else if	 ((assignmentName === "high")) {			this.highFieldname = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "low")) {			this.lowFieldname = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "name")) {			this.name = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "precision")) {		this.precision = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "acceleration")) {	this.acceleration = assignmentValue.getAsDouble(); }
				else if	 ((assignmentName === "accelerationmax")) {	this.accelerationMax = assignmentValue.getAsDouble(); }

				else {
					throw new ParseException(CFWQueryCommandPSAR.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize

		if(this.name == null) { this.name = "psar";}
		if(this.precision == null) { this.precision = 6;}
		if(this.acceleration == null ) { this.acceleration = 0.02;}
		if(this.accelerationMax == null ) { this.accelerationMax = 0.2;}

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
			const high = QueryPartValue.newFromJsonElement(record.get(this.highFieldname));
			const low = QueryPartValue.newFromJsonElement(record.get(this.lowFieldname));

			//----------------------------
			// Create Group String
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			//----------------------------
			// Create and Get Group
			if(!this.periodicMap.containsKey(groupID)) {
				this.periodicMap.put(groupID, CFW.Math.createParabolicSAR(this.acceleration, this.accelerationMax, this.precision) );
			}

			const mathPeriodic = this.periodicMap.get(groupID);
			let bigHigh = high.getAsBigDecimal();
			let bigLow = low.getAsBigDecimal();
			if(bigHigh == null) { bigHigh = BigDecimal.ZERO; }
			if(bigLow == null) { bigLow = BigDecimal.ZERO; }

			const psar = mathPeriodic.calcPSAR(bigHigh, bigLow);

			record.addProperty(this.name, psar);

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}

}
