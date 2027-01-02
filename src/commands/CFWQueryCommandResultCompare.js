/**************************************************************************************************************
 * The command resultcompare: compares the results of previous queries.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandFormatField } from "./CFWQueryCommandFormatField.js";
import { CFWQueryCommandResultCompareMethods } from "./CFWQueryCommandResultCompareMethods.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQueryResult } from "../core/CFWQueryResult.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";
import { IllegalArgumentException, ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandResultCompare extends CFWQueryCommand {

	static COMMAND_NAME = "resultcompare";

	static logger = CFWLog.getLogger(CFWQueryCommandResultCompare.name);

	assignmentParts = new ArrayList();

	resultNames = new ArrayList();
	groupByFieldnames = new ArrayList();

	percentColumnsFormatter = QueryPartValue.newString("percent");
	labelOld = "_A";
	labelYoung = "_B";
	labelDiff = "_Diff";
	labelDiffPercent = "_%";
	compareAbsolutes = true;
	comparePercent = true;
	compareStrings = true;
	compareArrays = true;
	compareObjects = true;
	compareBooleans = true;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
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
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandResultCompare.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Compares completed results of previous queries.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandResultCompare.COMMAND_NAME+" by=<identifierFields> results=<resultnamesArray> [otherParam=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			  "<ul>"
			+ "<li><b>byFieldnames:&nbsp;</b>(Optional) Names of the fields which are used to identify a record. Records with same identifier will be compared with each other. (Default: First fieldname of first record)</li>"
			+ "<li><b>resultnamesArray:&nbsp;</b>(Optional) Names of the results that should be compared. (Default: 2 preceeding query results, or if current query has records use those plus preceeding result)</li>"
			+ "<li><b>labelOld:&nbsp;</b>(Optional) A string used as a postfix to label columns of the older/first result in the comparison.(Default: '"+this.labelOld+"')</li>"
			+ "<li><b>labelYoung:&nbsp;</b>(Optional) A string used as a postfix to label columns of the younger/second result in the comparison.(Default: '"+this.labelYoung+"')</li>"
			+ "<li><b>labelDiff:&nbsp;</b>(Optional) A string used as a postfix to label columns containing the result of comparison.(Default: '"+this.labelDiff+"')</li>"
			+ "<li><b>labelDiffPercent:&nbsp;</b>(Optional) A string used as a postfix to label columns containing the result of percentage comparison.(Default: '"+this.labelDiffPercent+"')</li>"
			+ "<li><b>percentFormat:&nbsp;</b>(Optional) A name of a formatter or an array of formatters, see command 'formatfield' to find a list of formatters.(Default: 'percent')</li>"
			+ "<li><b>absolute:&nbsp;</b>(Optional) Toogle if comparison should include absolute difference for number values.(Default: '"+this.compareAbsolutes+"')</li>"
			+ "<li><b>percent:&nbsp;</b>(Optional) Toogle if comparison should include percentage difference for number values. This will be added in a separate field.(Default: '"+this.comparePercent+"')</li>"
			+ "<li><b>booleans:&nbsp;</b>(Optional) Toogle if booleans should be compared.(Default: '"+this.compareBooleans+"')</li>"
			+ "<li><b>strings:&nbsp;</b>(Optional) Toogle if strings should be compared.(Default: '"+this.compareStrings+"')</li>"
			+ "<li><b>arrays:&nbsp;</b>(Optional) Toogle if arrays should be compared.(Default: '"+this.compareArrays+"')</li>"
			+ "<li><b>objects:&nbsp;</b>(Optional) Toogle if objects should be compared.(Default: '"+this.compareObjects+"')</li>"
			+ "</ul>"
		);
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandResultCompare.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandResultCompare.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
		for(const assignment of this.assignmentParts) {
			//--------------------------------------------------
			// Resolve Fieldname=Function
			let assignmentName = assignment.getLeftSideAsString(null);
			const assignmentValue = assignment.determineValue(null);

			if(assignmentName != null) {
				assignmentName = assignmentName.trim().toLowerCase();
				if		 ((assignmentName === "results")) {			this.resultNames.addAll( assignmentValue.getAsStringArray() ); }
				else if	 ((assignmentName === "by")) {				this.groupByFieldnames.addAll( assignmentValue.getAsStringArray() ); }
				else if	 ((assignmentName === "labelold")) {			this.labelOld =  assignmentValue.getAsString(); }
				else if	 ((assignmentName === "labelyoung")) {		this.labelYoung =  assignmentValue.getAsString(); }
				else if	 ((assignmentName === "labeldiff")) {			this.labelDiff =  assignmentValue.getAsString(); }
				else if	 ((assignmentName === "labeldiffpercent")) {	this.labelDiffPercent =  assignmentValue.getAsString(); }
				else if	 (assignmentName.startsWith("percentformat")) { this.percentColumnsFormatter =  assignmentValue; }
				else if	 (assignmentName.startsWith("absolute")) { 		this.compareAbsolutes =  assignmentValue.getAsBoolean(); }
				else if	 (assignmentName.startsWith("percent")) { 		this.comparePercent =  assignmentValue.getAsBoolean(); }
				else if	 (assignmentName.startsWith("strings")) { 		this.compareStrings =  assignmentValue.getAsBoolean(); }
				else if	 (assignmentName.startsWith("booleans")) { 		this.compareBooleans =  assignmentValue.getAsBoolean(); }
				else if	 (assignmentName.startsWith("arrays")) { 		this.compareArrays =  assignmentValue.getAsBoolean(); }
				else if	 (assignmentName.startsWith("objects")) { 		this.compareObjects =  assignmentValue.getAsBoolean(); }
				else {
					throw new ParseException(CFWQueryCommandResultCompare.COMMAND_NAME+": Unsupported parameter: "+assignmentName, -1);
				}
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------
		// Read Records of current Query
//		while(keepPolling()) {
//			outQueue.add(inQueue.poll());
//		}

		//------------------------------
		// Read Records of current Query
		if(this.isPreviousDone()) {

			//------------------------------
			// Find Results to Compare
			const queryContext = this.parent.getContext();
			const previousResults = queryContext.getResultList();

			let youngerResult = null;
			let olderResult = null;
			if(this.resultNames.isEmpty()
			&& this.inQueue.isEmpty()
			&& previousResults.size() >= 2) {
				olderResult = previousResults.get(previousResults.size()-2);
				youngerResult = previousResults.get(previousResults.size()-1);
			}else if(this.resultNames.size() >= 2
				  && previousResults.size() >= 2) {
				olderResult = queryContext.getResultByName(this.resultNames.get(0));
				youngerResult = queryContext.getResultByName(this.resultNames.get(1));
			}else if(!this.inQueue.isEmpty()
				&& previousResults.size() >= 1) {

				if(this.resultNames.size() >= 1) {
					olderResult = queryContext.getResultByName(this.resultNames.get(0));
				}else {
					olderResult = previousResults.get(previousResults.size()-1);
				}

				//JsonArray queueResultArray = new JsonArray();
				const resultArray = new ArrayList();
				resultArray.addAll(this.inQueue);

				youngerResult = new CFWQueryResult(queryContext);
				youngerResult.setRecords(resultArray);
			}

			//------------------------------
			// Check if any is null
			if(youngerResult == null || olderResult == null) {
				throw new IllegalArgumentException(CFWQueryCommandResultCompare.COMMAND_NAME+": Please provide at least 2 results to compare.");
			}

			//------------------------------
			// Remove from ResultList
			previousResults.removeResult(olderResult);
			previousResults.removeResult(youngerResult);

			//------------------------------
			// Compare
			const compared =
					new CFWQueryCommandResultCompareMethods()
						.identifierFields(this.groupByFieldnames)
						.labelOld(this.labelOld)
						.labelYoung(this.labelYoung)
						.labelDiff(this.labelDiff)
						.labelDiffPercent(this.labelDiffPercent)
						.doCompareNumbersAbsolute(this.compareAbsolutes)
						.doCompareNumbersDiffPercent(this.comparePercent)
						.doCompareBooleans(this.compareBooleans)
						.doCompareStrings(this.compareStrings)
						.doCompareArrays(this.compareArrays)
						.doCompareObjects(this.compareObjects)
						.compareQueryResults(olderResult, youngerResult);
						;

			//----------------------------
			// Set Detected Fields
			this.fieldnameClearAll();
			this.fieldnameAddAll(compared.getDetectedFields());

			//----------------------------
			// Set Field Formats
			for(const element of compared.getDetectedFields()) {
				const fieldname = element.getAsString();
				if(fieldname.endsWith(this.labelDiffPercent)) {
					CFWQueryCommandFormatField.addFormatter(this.parent.getContext(), fieldname, this.percentColumnsFormatter);
				}
			}

			//----------------------------
			// Add to Queue
			for(const record of compared.getRecords()) {
				this.outQueue.add(record);
			}

			this.setDone();
		}

	}

}
