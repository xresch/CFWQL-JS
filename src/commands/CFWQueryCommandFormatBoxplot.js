/**************************************************************************************************************
 * The command formatboxplot: shows values as a box plot.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandFormatField } from "./CFWQueryCommandFormatField.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, HashSet, LinkedHashMap } from "../runtime/java/JavaCollections.js";
import { IllegalArgumentException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandFormatBoxplot extends CFWQueryCommand {

	static GROUP_ID = "groupID";

	static NAME = "formatboxplot";
	static TAGS = ["format"];
	static SUMMARY = "Formats the specified fields with the defined css style.";
	static SYNTAX = this.NAME+" field=<field> min=<min> low=<low> median=<median> high=<high> max=<max> ...";
	static SYNTAX_DETAILS =
		` <ul>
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
`;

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
	setAndValidateQueryParts(parser, parts) {
		this.addAssignments(parser, parts);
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
				case "relative":	this.relative = rightSideValue.asBoolean(); break;
				case "epoch":		this.epoch = rightSideValue.asBoolean(); break;
				case "width":		this.width = rightSideValue.asString(); break;
				case "height":		this.height = rightSideValue.asString(); break;
				case "color":		this.colorPart = zePart; break;
				case "min":			this.minPart = rightSide; break;
				case "low":			this.lowPart = rightSide; break;
				case "median":		this.medianPart = rightSide; break;
				case "high":		this.highPart = rightSide; break;
				case "max":			this.maxPart = rightSide; break;
				default:
					throw new IllegalArgumentException(CFWQueryCommandFormatBoxplot.NAME+": unknown parameter '"+partName+"'.");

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
			throw new IllegalArgumentException(CFWQueryCommandFormatBoxplot.NAME+": Please specify either of the parameters 'min' or 'low'.");
		}
		if(this.minPart == null) { this.minPart = this.lowPart; }
		else if(this.lowPart == null) { this.lowPart = this.minPart; }

		//------------------------
		// Check max is set
		if(this.maxPart == null
		&& this.highPart == null ) {
			throw new IllegalArgumentException(CFWQueryCommandFormatBoxplot.NAME+": Please specify either of the parameters 'max' or 'high'.");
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
				if(!minValue.isNumeric()) {
					const minElement = record.get(minValue.asString());
					minValue = QueryPartValue.ofJson(minElement);

				}

				if(minValue.isNumeric()){
					const minDecimal = minValue.asDecimal();
					if(smallestMin == null
					|| smallestMin.compareTo(minDecimal) > 0) {
						this.smallestMinMap.put(groupID, minDecimal);
					}
				}

				//--------------------------
				// Find the smallest max Value
				let maxValue = this.maxPart.determineValue(record);
				if(!maxValue.isNumeric()) {
					const maxElement = record.get(maxValue.asString());
					maxValue = QueryPartValue.ofJson(maxElement);
				}

				if(maxValue.isNumeric()){
					const maxDecimal = maxValue.asDecimal();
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
				 field = this.fieldPart.determineValue(record).asString();
				}

				if(field == null) {
					field = "Boxplot";
				}

				newFields.add(field);


				//-------------------------------------
				// Get Values
				let color = "";
				if(this.colorPart != null) {
					color = this.colorPart.determineValue(record).asString();
				}

				//-------------------------------------
				// Create object for Special Formatter
				const specialObject = new JsonObject();

				specialObject.addProp("format", "boxplot");
				specialObject.addProp("color", color);
				specialObject.addProp("epoch", this.epoch);
				specialObject.addProp("width", this.width);
				specialObject.addProp("height", this.height);

				const valuesObject = new JsonObject();
				specialObject.add("values", valuesObject);

				if(this.relative) {
					const smallestMin = this.smallestMinMap.get(record.getMetadata(CFWQueryCommandFormatBoxplot.GROUP_ID));
					valuesObject.addProp("start", smallestMin);
				}

				valuesObject.addProp("min", this.minPart.convertFieldnameToFieldvalue(record).asDecimal() );
				valuesObject.addProp("low", this.lowPart.convertFieldnameToFieldvalue(record).asDecimal() );
				if(this.medianPart != null) { valuesObject.addProp("median", this.medianPart.convertFieldnameToFieldvalue(record).asDecimal() ); }
				valuesObject.addProp("high", this.highPart.convertFieldnameToFieldvalue(record).asDecimal() );
				valuesObject.addProp("max", this.maxPart.convertFieldnameToFieldvalue(record).asDecimal() );

				if(this.relative) {
					const biggestMax = this.biggestMaxMap.get(record.getMetadata(CFWQueryCommandFormatBoxplot.GROUP_ID));
					valuesObject.addProp("end", biggestMax);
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
