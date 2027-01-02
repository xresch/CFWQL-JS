/**************************************************************************************************************
 * The command formatquery: shows the values of fields as buttons that execute another query.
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
import { ArrayList, HashSet } from "../runtime/java/JavaCollections.js";
import { IllegalArgumentException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandFormatQuery extends CFWQueryCommand {

	static NAME = "formatquery";
	static TAGS = ["format"];
	static SUMMARY = "Formats the specified fields as links.";
	static SYNTAX = this.NAME+" <param>=<value> <param>=<value> ...";
	static SYNTAX_DETAILS =
		`<ul>
	<li><b>query:&nbsp;</b>The query that should be executed on button click.</li>
	<li><b>field:&nbsp;</b>(Optional) The name of the new field that will contain the button to execute the query.(Default: 'More')</li>
	<li><b>label:&nbsp;</b>(Optional) The label for the button. (Default: '+')</li>
	<li><b>title:&nbsp;</b>(Optional) The title of the modal panel.(Default: 'Details')</li>
</ul>
`;

	assignmentParts = new ArrayList();
	field = null;
	label = null;
	query = null;
	//private QueryPart earliest = null;
	//private QueryPart latest = null;
	title = null;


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
			//QueryPartValue rightSideValue = rightSide.determineValue(null);

			switch(partName) {
				case "field":		this.field = rightSide; 		break;
				case "label":		this.label = rightSide; 		break;
				case "query":		this.query = rightSide; 		break;
				//case "earliest":	earliest = rightSide; 	break;
				//case "latest":		latest = rightSide; 	break;
				case "title":		this.title = rightSide; 		break;

				default:
					throw new IllegalArgumentException(CFWQueryCommandFormatQuery.NAME+": unknown parameter '"+partName+"'.");

			}

		}

		//------------------------------------------
		// Set Defaults
		//------------------------------------------

		if(this.field == null) {		this.field = QueryPartValue.newString("More"); }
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
				fieldname = this.field.determineValue(record).asString();
			}else {
				fieldname = "Details";
			}

			newFields.add(fieldname);

			//-------------------------------------
			// Get Values


			//-------------------------------------
			// Create object for Special Formatter
			const specialObject = new JsonObject();

			specialObject.addProp("format", "subquery");
			specialObject.addProp("label", this.label.determineValue(record).asString());
			specialObject.addProp("query", this.query.determineValue(record).asString().trim());
			//specialObject.addProp("earliest", earliest.determineValue(record).getAsNumber());
			//specialObject.addProp("latest", latest.determineValue(record).getAsNumber());
			specialObject.addProp("title", this.title.determineValue(record).asString());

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
