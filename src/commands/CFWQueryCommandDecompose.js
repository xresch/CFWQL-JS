/**************************************************************************************************************
 * The command decompose: splits a time series into trend, seasonality and the rest.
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
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { ArrayList, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandDecompose extends CFWQueryCommand {

	static COMMAND_NAME = "decompose";
	static MINUS_ONE = new BigDecimal(-1);

	assignmentParts = new ArrayList();

	groupByFieldnames = new ArrayList();

	// MUST BE LINKED! following maps contain a groupID plus Record or value
	recordGroupsMap = new LinkedHashMap();
	valueGroupsMap = new LinkedHashMap();

	fieldname = null;
	nameTrend = "trend";
	nameSeason = "seasonal";
	nameResidual = "residual";
	precision = null;
	period = null;
	minLag = null;
	maxLag = null;
	multiplicative = true;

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
		return [CFWQueryCommandDecompose.COMMAND_NAME];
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
		return "Decomposes time series into trend, seasonality and residual components.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandDecompose.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Array of the fieldnames which should be used for grouping.</li>"
			  +"<li><b>field:&nbsp;</b>Name of the field which contains the value changepoints should be detected in.</li>"
			  +"<li><b>name:&nbsp;</b>Prefix for the result fieldnames.</li>"
			  +"<li><b>period:&nbsp;</b>The number of datapoints used for the trend as a moving average. (Default: 10)</li>"
			  +"<li><b>precision:&nbsp;</b>The decimal precision of the moving average (Default: 6).</li>"
			  +"<li><b>minlag:&nbsp;</b>The minimum lag used for extracting the seasonality. (Default: period).</li>"
			  +"<li><b>maxlag:&nbsp;</b>The maximum lag used for extracting the seasonality. (Default: 10 * minlag).</li>"
			  +"<li><b>multiplicative:&nbsp;</b>Set to false to use additive model (Default: true).</li>"
			  +"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandDecompose.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandDecompose.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
		let namePrefix = null;
		for(const assignment of this.assignmentParts) {

			let assignmentName = assignment.getLeftSideAsString(null);
			const assignmentValue = assignment.determineValue(null);

			if(assignmentName != null) {
				assignmentName = assignmentName.trim().toLowerCase();

				if((assignmentName === "by")) {
					const fieldnames = assignmentValue.getAsStringArray();
					this.groupByFieldnames.addAll(fieldnames);
				}
				else if	 ((assignmentName === "field")) {			this.fieldname = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "name")) {			namePrefix = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "precision")) {		this.precision = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "period")) {		this.period = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "minlag")) {		this.minLag = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "maxlag")) {		this.maxLag = assignmentValue.getAsInteger(); }
				else if	 ((assignmentName === "multiplicative")) {	this.multiplicative = assignmentValue.getAsBoolean(); }

				else {
					throw new ParseException(CFWQueryCommandDecompose.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize

		if(namePrefix != null) {
			this.nameTrend = namePrefix+"_trend";
			this.nameSeason = namePrefix+"_season";
			this.nameResidual = namePrefix+"_residual";
		}

		if(this.precision == null) { this.precision = 6;}

		if(this.period == null ) { this.period = 10; }
		if(this.period % 2 > 0 ) { this.period += 1; }
		if(this.period < 2 ) { this.period = 4; }

		if(this.minLag == null ) { this.minLag = this.period; }
		if(this.maxLag == null ) { this.maxLag = this.minLag * 10; }


		//------------------------------------------
		// Add Detected Fields
		this.fieldnameAdd(this.nameTrend);
		this.fieldnameAdd(this.nameSeason);
		this.fieldnameAdd(this.nameResidual);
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
			if(!this.recordGroupsMap.containsKey(groupID)) {
				this.recordGroupsMap.put(groupID, new ArrayList());
				this.valueGroupsMap.put(groupID, new ArrayList());
			}

			const recordGroup = this.recordGroupsMap.get(groupID);
			recordGroup.add(record);

			const valueGroup = this.valueGroupsMap.get(groupID);
			const valuePart = QueryPartValue.newFromJsonElement(record.get(this.fieldname));

			valueGroup.add(valuePart.getAsBigDecimal());

		}

		//------------------------------------
		// Calculate Values
		if(this.isPreviousDone()) {

			//------------------------------------
			// Iterate the Groups
			const recordGroups = new ArrayList(this.recordGroupsMap.values() );
			const valueGroups = new ArrayList(this.valueGroupsMap.values());
			for(let k = 0; k < this.recordGroupsMap.size(); k++) {

				let currentRecords = recordGroups.get(k);
				let currentValues = valueGroups.get(k);

				//------------------------------------
				// Skip Leading Null Values
				for(let i = 0 ; i < currentValues.size(); i++) {

					const value = currentValues.get(i);

					//---------------------------
					// Check Nulls
					if(value == null) {
						const record = currentRecords.get(i);
						record.add(this.nameTrend, JsonNull.INSTANCE);
						record.add(this.nameSeason, JsonNull.INSTANCE);
						record.add(this.nameResidual, JsonNull.INSTANCE);
						this.outQueue.add(record);
						continue;
					}else {
						// skip all leading null values
						currentRecords = currentRecords.subList(i, currentRecords.size());
						currentValues = currentValues.subList(i, currentValues.size());
						break;
					}
				}

				//------------------------------------
				// Calculate Components

				CFW.Math.forwardFill(currentValues);
				const trend = CFW.Math.bigMovAvgArray(currentValues, this.period, this.precision, null);
				const seasonalityResidual = CFW.Math.decomposeSeasonalityResidual(currentValues, trend, this.multiplicative);
				const seasonality = CFW.Math.decomposeSeasonality(currentValues, seasonalityResidual, this.minLag, this.maxLag, this.multiplicative);
				const residual = CFW.Math.decomposeResidual(currentValues, trend, seasonality, this.multiplicative);

				//------------------------------------
				// Add to Records
				for(let r = 0 ; r < currentRecords.size(); r++) {

					const record = currentRecords.get(r);
					// the first records have no trend, because the average needs more values
					record.addProperty(this.nameTrend, trend.get(r) ?? BigDecimal.ZERO);
					record.addProperty(this.nameSeason, seasonality.get(r));
					record.addProperty(this.nameResidual, residual.get(r));

					this.outQueue.add(record);
				}


			}


			this.setDone();
		}


	}


}
