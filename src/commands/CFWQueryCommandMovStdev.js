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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandMovStdev extends CFWQueryCommand {

	static COMMAND_NAME = "movstdev";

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
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandMovStdev.COMMAND_NAME];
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
	descriptionShort() {
		return "Calculates a moving standard deviation for the values of a field.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandMovStdev.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
			  +"<li><b>field:&nbsp;</b>Name of the field which contains the value.</li>"
			  +"<li><b>name:&nbsp;</b>The name of the target field to store the moving average value (Default: name+'_SMA').</li>"
			  +"<li><b>period:&nbsp;</b>The number of datapoints used for creating the moving average (Default: 10).</li>"
			  +"<li><b>precision:&nbsp;</b>The decimal precision of the moving average (Default: 6).</li>"
			  +"<li><b>population:&nbsp;</b>Set to true to use population instead of sample (Default: false).</li>"
			  +"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandMovStdev.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandMovStdev.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
				else if	 ((assignmentName === "population")) {	this.population = assignmentValue.getAsBoolean(); }

				else {
					throw new ParseException(CFWQueryCommandMovStdev.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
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
			const value = QueryPartValue.newFromJsonElement(record.get(this.fieldname));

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
			const big = value.getAsBigDecimal();

			const movavg = mathPeriodic.calcMovStdev(big, this.population);

			record.addProperty(this.name, movavg);

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}

}
