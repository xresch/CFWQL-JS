/**************************************************************************************************************
 * The command formatboxplot: shows values as a box plot.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandFormatCSS } from "./CFWQueryCommandFormatCSS.js";
import { CFWQueryCommandFormatField } from "./CFWQueryCommandFormatField.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, HashSet, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { IllegalArgumentException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandFormatBoxplot extends CFWQueryCommand {

	static GROUP_ID = "groupID";

	static COMMAND_NAME = "formatboxplot";

	static logger = CFWLog.getLogger(CFWQueryCommandFormatCSS.name);

	assignmentParts = new ArrayList();
	colorPart = null;

	groupByFieldnames = new ArrayList();

	// Maps with GroupID and value
	smallestMinMap = new LinkedHashMap();
	biggestMaxMap = new LinkedHashMap();

	// These all represent fieldnames
	fieldPart = null;
	minPart = null;
	lowPart = null;
	medianPart = null;
	highPart = null;
	maxPart = null;

	width = "100%";
	height = "20px";
	relative = true;
	epoch = false;

	objectList = new ArrayList();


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
		return [CFWQueryCommandFormatBoxplot.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_FORMAT);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Formats the specified fields with the defined css style.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandFormatBoxplot.COMMAND_NAME+" field=<field> min=<min> low=<low> median=<median> high=<high> max=<max> ...";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return ` <ul>
 	<li><b>by:&nbsp;</b>The name of fields that should be used to group. Groups will have the same 'start' and 'end' values of the box plot.</li>
 	<li><b>field:&nbsp;</b>The name of the new field that will contain the boxplot.</li>
 	<li><b>color:&nbsp;</b>(Optional)The CSS color that should be applied to the boxplot.</li>
 	<li><b>relative:&nbsp;</b>(Optional)Toggle if the boxplots should be positioned relative to the overall min and max values. (Default: true)</li>
 	<li><b>epoch:&nbsp;</b>(Optional)Set to true if the values are milliseconds in epoch time. Will format values to timestamp in popovers. (Default: false)</li>
 	<li><b>min:&nbsp;</b>The name of the field that contains the min value.</li>
 	<li><b>low:&nbsp;</b>The name of the field that contains the low value.</li>
 	<li><b>median:&nbsp;</b>(Optional)The name of the field that contains the median value.</li>
 	<li><b>high:&nbsp;</b>The name of the field that contains the high value.</li>
 	<li><b>max:&nbsp;</b>The name of the field that contains the max value.</li>
<li><b>width:&nbsp;</b>(Optional) CSS width attribute to control the size of the display. (Default: 100%)</li>
 	<li><b>height:&nbsp;</b>(Optional) CSS height attribute to control the size of the display. (Default: 20px)</li>
 </ul>
`
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandFormatBoxplot.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandFormatBoxplot.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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

		//------------------------------------------
		// Get Parameters
		//------------------------------------------
		for(const zePart of this.assignmentParts) {
			const partName = zePart.getLeftSideAsString(null).toLowerCase();
			const rightSide = zePart.getRightSide();
			const rightSideValue = rightSide.determineValue(null);

			switch(partName) {
				case "by":
					const fieldnames = rightSideValue.getAsStringArray();
					this.groupByFieldnames.addAll(fieldnames);
				break;
				case "field":		this.fieldPart = rightSide; break;
				case "relative":	this.relative = rightSideValue.getAsBoolean(); break;
				case "epoch":		this.epoch = rightSideValue.getAsBoolean(); break;
				case "width":		this.width = rightSideValue.getAsString(); break;
				case "height":		this.height = rightSideValue.getAsString(); break;
				case "color":		this.colorPart = zePart; break;
				case "min":			this.minPart = rightSide; break;
				case "low":			this.lowPart = rightSide; break;
				case "median":		this.medianPart = rightSide; break;
				case "high":		this.highPart = rightSide; break;
				case "max":			this.maxPart = rightSide; break;
				default:
					throw new IllegalArgumentException(CFWQueryCommandFormatBoxplot.COMMAND_NAME+": unknown parameter '"+partName+"'.");

			}

		}

		//------------------------------------------
		// Sanitize
		//------------------------------------------
		if(this.relative == null) { 	this.relative = false; }

		//------------------------
		// Check min is set
		if(this.minPart == null
		&& this.lowPart == null ) {
			throw new IllegalArgumentException(CFWQueryCommandFormatBoxplot.COMMAND_NAME+": Please specify either of the parameters 'min' or 'low'.");
		}
		if(this.minPart == null) { this.minPart = this.lowPart; }
		else if(this.lowPart == null) { this.lowPart = this.minPart; }

		//------------------------
		// Check max is set
		if(this.maxPart == null
		&& this.highPart == null ) {
			throw new IllegalArgumentException(CFWQueryCommandFormatBoxplot.COMMAND_NAME+": Please specify either of the parameters 'max' or 'high'.");
		}
		if(this.maxPart == null) { this.maxPart = this.highPart; }
		else if(this.highPart == null) { this.highPart = this.maxPart; }

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-------------------------------------
		// Fetch All Before Processing
		while(this.keepPolling()) {

			//--------------------------
			// Get Record
			const record = this.inQueue.poll();
			this.objectList.add(record);

			//--------------------------
			// Process Relative
			if(this.relative) {

				//----------------------------
				// Create Group String
				const groupID = record.createGroupIDString(this.groupByFieldnames);
				record.addMetadata(CFWQueryCommandFormatBoxplot.GROUP_ID, groupID); // store it to not have to generate it twice

				//----------------------------
				// Create and Get Group
				if(!this.smallestMinMap.containsKey(groupID)) {
					this.smallestMinMap.put(groupID, null);
					this.biggestMaxMap.put(groupID, null);
				}

				const smallestMin = this.smallestMinMap.get(groupID);
				const biggestMax = this.biggestMaxMap.get(groupID);

				//--------------------------
				// Find the smallest Min Value
				let minValue = this.minPart.determineValue(record);
				if(!minValue.isNumberOrNumberString()) {
					const minElement = record.get(minValue.getAsString());
					minValue = QueryPartValue.newFromJsonElement(minElement);

				}

				if(minValue.isNumberOrNumberString()){
					const minDecimal = minValue.getAsBigDecimal();
					if(smallestMin == null
					|| smallestMin.compareTo(minDecimal) > 0) {
						this.smallestMinMap.put(groupID, minDecimal);
					}
				}

				//--------------------------
				// Find the smallest max Value
				let maxValue = this.maxPart.determineValue(record);
				if(!maxValue.isNumberOrNumberString()) {
					const maxElement = record.get(maxValue.getAsString());
					maxValue = QueryPartValue.newFromJsonElement(maxElement);
				}

				if(maxValue.isNumberOrNumberString()){
					const maxDecimal = maxValue.getAsBigDecimal();
					if(biggestMax == null
					|| biggestMax.compareTo(maxDecimal) < 0) {
						this.biggestMaxMap.put(groupID, maxDecimal);
					}
				}
			}
		}


		if(this.isPreviousDone()) {

			const newFields = new HashSet();

			for(const record of this.objectList) {

				//-------------------------------------
				// Get Fieldname

				let field = null;
				if(this.fieldPart != null) {
				 field = this.fieldPart.determineValue(record).getAsString();
				}

				if(field == null) {
					field = "Boxplot";
				}

				newFields.add(field);


				//-------------------------------------
				// Get Values
				let color = "";
				if(this.colorPart != null) {
					color = this.colorPart.determineValue(record).getAsString();
				}

				//-------------------------------------
				// Create object for Special Formatter
				const specialObject = new JsonObject();

				specialObject.addProperty("format", "boxplot");
				specialObject.addProperty("color", color);
				specialObject.addProperty("epoch", this.epoch);
				specialObject.addProperty("width", this.width);
				specialObject.addProperty("height", this.height);

				const valuesObject = new JsonObject();
				specialObject.add("values", valuesObject);

				if(this.relative) {
					const smallestMin = this.smallestMinMap.get(record.getMetadata(CFWQueryCommandFormatBoxplot.GROUP_ID));
					valuesObject.addProperty("start", smallestMin);
				}

				valuesObject.addProperty("min", this.minPart.convertFieldnameToFieldvalue(record).getAsBigDecimal() );
				valuesObject.addProperty("low", this.lowPart.convertFieldnameToFieldvalue(record).getAsBigDecimal() );
				if(this.medianPart != null) { valuesObject.addProperty("median", this.medianPart.convertFieldnameToFieldvalue(record).getAsBigDecimal() ); }
				valuesObject.addProperty("high", this.highPart.convertFieldnameToFieldvalue(record).getAsBigDecimal() );
				valuesObject.addProperty("max", this.maxPart.convertFieldnameToFieldvalue(record).getAsBigDecimal() );

				if(this.relative) {
					const biggestMax = this.biggestMaxMap.get(record.getMetadata(CFWQueryCommandFormatBoxplot.GROUP_ID));
					valuesObject.addProperty("end", biggestMax);
				}

				//-------------------------------------
				// Replace Value
				record.add(field, specialObject);

				this.outQueue.add(record);

			}

			//---------------------------------
			// Add new Fields
			for(const field of newFields) {
				CFWQueryCommandFormatField.addFormatterByName(this.getQueryContext(), field, "special");
				this.fieldnameAdd(field);
			}

			this.setDoneIfPreviousDone();
		}
	}


}
