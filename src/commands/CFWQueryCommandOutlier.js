/**************************************************************************************************************
 * The command outlier: finds outliers with the interquartile range (IQR).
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

export class CFWQueryCommandOutlier extends CFWQueryCommand {

	static COMMAND_NAME = "outlier";

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	groupedRecords = new LinkedHashMap();

	fieldname = null;
	name = null;
	sensitivity = null;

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
		return [CFWQueryCommandOutlier.COMMAND_NAME];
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
		return "Detects outliers int time series based on Inter-Quantile-Range(IQR).";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandOutlier.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
			  +"<li><b>field:&nbsp;</b>Name of the field which contains the value outliers should be detected in.</li>"
			  +"<li><b>name:&nbsp;</b>The name of the target field to store the detected outliers. (Default: name+'_outlier')</li>"
			  +"<li><b>sensitivity:&nbsp;</b>A sensitivity multiplier, higher values make the detection less sensitive. (Default: 1.5).</li>"
			  +"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandOutlier.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandOutlier.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
				else if	 ((assignmentName === "sensitivity")) {	this.sensitivity = assignmentValue.getAsBigDecimal(); }

				else {
					throw new ParseException(CFWQueryCommandOutlier.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize

		if(this.name == null) { this.name = this.fieldname+"_outlier";}
		if(this.sensitivity == null ) { this.sensitivity = new BigDecimal(1.5); }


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
			for(const group of this.groupedRecords.values()) {

				//------------------------------------
				// Create List of Values
				const values = new ArrayList();

				for(let i = 0 ; i < group.size(); i++) {

					const record = group.get(i);

					const valuePart = QueryPartValue.newFromJsonElement(record.get(this.fieldname));
					const value = valuePart.getAsBigDecimal();

					values.add(value);
				}

				//------------------------------------
				// Calculate Outliers
				const outliersArray = CFW.Math.bigOutlier(values, this.sensitivity);

				//------------------------------------
				// Send All Records to Out Queue
				for(let k = 0 ; k < group.size(); k++) {
					const record = group.get(k);
					record.addProperty(this.name, outliersArray.get(k));
					this.outQueue.add(record);
				}
			}


			this.setDone();
		}


	}


}
