/**************************************************************************************************************
 * The command parsecsv: converts fields that contain CSV data into records.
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
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartFunction } from "../parse/QueryPartFunction.js";
import { QueryPartJsonMemberAccess } from "../parse/QueryPartJsonMemberAccess.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { HashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { IllegalArgumentException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandParseCSV extends CFWQueryCommand {

	static COMMAND_NAME = "parsecsv";

	static logger = CFWLog.getLogger(CFWQueryCommandParseCSV.name);

	fieldsToParse = null;

	parts = null;

	separator = ",";
	header = null;

	isFirstRecord = true;
	customHeadersArray = null;

	// Contains fieldname and the headers for the field
	fieldHeadersMap = new HashMap();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandParseCSV.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Replaces records by unboxing one or more of their fields. Uses the value of the fields as new records.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandParseCSV.COMMAND_NAME+" <fieldnameOrPath> [separator=<separator>] [header=<header>] ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				  +"<li><b>fieldnameOrPath:&nbsp;</b> Fieldnames or JSON paths that should be used as replacement.</li>"
			 	  +"<li><b>separator:&nbsp;</b>(Optional) The separator used in the CSV data.(Default: ',')</li>"
			 	  +"<li><b>header:&nbsp;</b> (Optional) A custom header line for the data (Default: null)</li>"
		 	  +"</ul>"
		 	  ;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandParseCSV.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		this.parts = parts;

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

		const queryContext = this.parent.getContext();
		this.fieldsToParse = new QueryPartArray(queryContext);

		//------------------------------------------
		// Get Fieldnames
		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).getAsString();
				if(paramName != null && (paramName === "separator")) {
					const paramValue = parameter.getRightSide().determineValue(null);
					if(paramValue.isString()) {
						this.separator = paramValue.getAsString();
					}
				}

				const partName = (part).getLeftSideAsString(null).toLowerCase();
				const rightSide = (part).getRightSide();
				//QueryPartValue rightSideValue = rightSide.determineValue(null);

				switch(partName) {
					case "separator":	this.separator = rightSide.determineValue(null).getAsString(); 	break;
					case "header":		this.header = rightSide.determineValue(null).getAsString();  	break;
					default:
						throw new IllegalArgumentException(CFWQueryCommandParseCSV.COMMAND_NAME+": unknown parameter '"+partName+"'.");

				}

			}else if(part instanceof QueryPartArray) {

				for(const element of (part).getAsParts()) {

					if(element instanceof QueryPartValue
					|| element instanceof QueryPartJsonMemberAccess) {
						this.fieldsToParse.add(element);
					}else { /* ignore */ }

				}

			}else if(part instanceof QueryPartValue
				  || part instanceof QueryPartJsonMemberAccess) {
				this.fieldsToParse.add(part);
			}else if(part instanceof QueryPartFunction) {
				this.fieldsToParse.add(part.determineValue(null));

			}else {
				/* ignore */
			}
		}

		//------------------------------------
		// getCustomHeaders
		if(this.header != null && this.header.trim() !== "") {
			this.customHeadersArray = CFW.CSV.splitCSVQuotesAware(this.separator, this.header);
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------------
		// Get Headers from First Record
		if(this.isFirstRecord) {

			if(this.keepPolling()) {

				this.isFirstRecord = false;

				if(this.customHeadersArray != null) {
					//------------------------------------
					// Use Custom Header For All
					const record = this.inQueue.peek(); // do not remove
					for(const part of this.fieldsToParse.getAsParts()) {

						const fieldname = part.determineValue(record).getAsString();

						this.fieldHeadersMap.put(fieldname, this.customHeadersArray);
					}
				}else {

					//------------------------------------
					// Parse for everyValue
					const record = this.inQueue.peek(); // do not remove, yet
					let isHeader = false;
					for(const part of this.fieldsToParse.getAsParts()) {
						const fieldname = part.determineValue(record).getAsString();

						if(record.has(fieldname)) {

							const value = QueryPartValue.newFromJsonElement( record.get(fieldname) );
							const headersString = value.getAsString();
							if(headersString != null
							&& ! headersString.includes("\n")) { //ignore multiline
								isHeader = true;
								const fieldHeaders = CFW.CSV.splitCSVQuotesAware(this.separator, headersString);
								this.fieldHeadersMap.put(fieldname, fieldHeaders);
							}

						}
					}
					// remove record as it is a header. Only once, the original also loses a record for every further field
					if(isHeader) { this.inQueue.poll(); }
				}
			}else {
				// there was no record at all
				this.setDoneIfPreviousDone();
			}

			return;
		}

		//------------------------------------
		// Iterate Data
		while(this.keepPolling()) {

			//------------------------------------
			// Get Original Record
			const record = this.inQueue.poll();

			//------------------------------------
			// Parse for everyValue
			for(const part of this.fieldsToParse.getAsParts()) {
				const fieldname = part.determineValue(record).getAsString();

				if(record.has(fieldname)) {

					const value = QueryPartValue.newFromJsonElement( record.get(fieldname) );
					const fieldHeaders = this.fieldHeadersMap.get(fieldname);
					if(value.isString()) {
						const csvString = value.getAsString();

						let parsedValue = null;
						const headers = fieldHeaders ?? this.customHeadersArray; // might be null when multiline
						if(headers != null) {
							parsedValue = CFW.CSV.toJsonElementWithHeader(csvString, this.separator, headers, true);
						}else if(csvString.trim() === "" || csvString.includes("\n") ) {
							// use headers from multiline CSV
							parsedValue = CFW.CSV.toJsonElement(csvString, this.separator, false, true);
						}else {
							throw new IllegalArgumentException(CFWQueryCommandParseCSV.COMMAND_NAME+": there is no header for the field '"+fieldname+"'."
									+" Define it with the parameter 'header', or as the value of the first record.");
						}

						record.add(fieldname, parsedValue);
					}
				}

			}

			this.outQueue.add(record);

		}


		this.setDoneIfPreviousDone();
	}


}
