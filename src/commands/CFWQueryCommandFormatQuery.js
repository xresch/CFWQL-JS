import { CFWQueryCommandFormatField } from "./CFWQueryCommandFormatField.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, HashSet, TreeSet } from "../runtime/java/JavaCollections.js";
import { IllegalArgumentException } from "../runtime/java/JavaExceptions.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2023
 * @license MIT-License
 ************************************************************************************************************/
export class CFWQueryCommandFormatQuery extends CFWQueryCommand {

	static COMMAND_NAME = "formatquery";

	static logger = CFWLog.getLogger(CFWQueryCommandFormatQuery.name);

	assignmentParts = new ArrayList();
	field = null;
	icon = null;
	label = null;
	query = null;
	//private QueryPart earliest = null;
	//private QueryPart latest = null;
	title = null;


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
		return [CFWQueryCommandFormatQuery.COMMAND_NAME];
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
		return "Formats the specified fields as links.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandFormatQuery.COMMAND_NAME+" <param>=<value> <param>=<value> ...";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return `<ul>
	<li><b>query:&nbsp;</b>The query that should be executed on button click.</li>
	<li><b>field:&nbsp;</b>(Optional) The name of the new field that will contain the button to execute the query.(Default: 'More')</li>
	<li><b>icon:&nbsp;</b>(Optional) The fontawesome icon for the button. (Default: 'fa-plus-circle' if there is a label, otherwise no icon)</li>
	<li><b>label:&nbsp;</b>(Optional) The label for the button. (Default: '+')</li>
	<li><b>title:&nbsp;</b>(Optional) The title of the modal panel.(Default: 'Details')</li>
</ul>
`
			;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandFormatQuery.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandFormatQuery.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
			//QueryPartValue rightSideValue = rightSide.determineValue(null);

			switch(partName) {
				case "field":		this.field = rightSide; 		break;
				case "icon":		this.icon = rightSide; 		break;
				case "label":		this.label = rightSide; 		break;
				case "query":		this.query = rightSide; 		break;
				//case "earliest":	earliest = rightSide; 	break;
				//case "latest":		latest = rightSide; 	break;
				case "title":		this.title = rightSide; 		break;

				default:
					throw new IllegalArgumentException(CFWQueryCommandFormatQuery.COMMAND_NAME+": unknown parameter '"+partName+"'.");

			}

		}

		//------------------------------------------
		// Set Defaults
		//------------------------------------------

		if(this.field == null) {		this.field = QueryPartValue.newString("More"); }
		// Icons are only visible if the website uses Font Awesome, the label "+" is always visible.
		// No default icon together with the default label, would be two plus symbols.
		if(this.icon == null) {		this.icon = QueryPartValue.newString((this.label == null) ? "" : "fa-plus-circle"); }
		if(this.label == null) {		this.label = QueryPartValue.newString("+"); }
		if(this.query == null) {		this.query = QueryPartValue.newString(""); }
		//if(earliest == null){	earliest = QueryPartValue.newNumber( this.getQueryContext().getEarliestMillis() ); }
		//if(latest == null) {	latest = QueryPartValue.newNumber( this.getQueryContext().getLatestMillis() ); }
		if(this.title == null) {		this.title  = QueryPartValue.newString("Details"); }

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		const newFields = new HashSet();

		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			//-------------------------------------
			// Get Fieldname

			let fieldname = null;
			if(this.field != null) {
				fieldname = this.field.determineValue(record).getAsString();
			}else {
				fieldname = "Details";
			}

			newFields.add(fieldname);

			//-------------------------------------
			// Get Values


			//-------------------------------------
			// Create object for Special Formatter
			const specialObject = new JsonObject();

			specialObject.addProperty("format", "subquery");
			specialObject.addProperty("icon", this.icon.determineValue(record).getAsString());
			specialObject.addProperty("label", this.label.determineValue(record).getAsString());
			specialObject.addProperty("query", this.query.determineValue(record).getAsString().trim());
			//specialObject.addProperty("earliest", earliest.determineValue(record).getAsNumber());
			//specialObject.addProperty("latest", latest.determineValue(record).getAsNumber());
			specialObject.addProperty("title", this.title.determineValue(record).getAsString());

			//-------------------------------------
			// Replace Value

			record.add(fieldname, specialObject);

			this.outQueue.add(record);

		}

		//---------------------------------
		// Add new Fields
		if(this.isPreviousDone()) {

			for(const field of newFields) {
				CFWQueryCommandFormatField.addFormatterByName(this.getQueryContext(), field, "special");
				this.fieldnameAdd(field);
			}

			this.setDoneIfPreviousDone();
		}


	}

}
