/**************************************************************************************************************
 * The command crates: puts every record into a 'crate', a group of records with similar values.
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
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";
import { Character } from "../runtime/java/JavaNumbers.js";
import { JavaUtils, Strings } from "../runtime/java/JavaUtils.js";
import { XRTimeUnit } from "../runtime/ported/XRTimeUnit.js";

export class CFWQueryCommandCrates extends CFWQueryCommand {

	static COMMAND_NAME = "crates";
	static MINUS_ONE = new BigDecimal(-1);

	assignmentParts = new ArrayList();

	type = "number";
	byFieldname = null;
	name = "CRATE";
	step = BigDecimal.TEN;
	multiplier = BigDecimal.ONE;
	timeunit = "m";
	maxgroups = 1000;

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
		return [CFWQueryCommandCrates.COMMAND_NAME, "bin"];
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
		return "Adds a field to sort a record into a certain 'crate' or 'bin', which contains items with a similar values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandCrates.COMMAND_NAME+" <param>=<value> [<param>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>by:&nbsp;</b>Name of the field which should be used for determining the crate.</li>"
			  +"<li><b>type:&nbsp;</b>(Optional)The type of the evaluation, one of the following(Default: number):"
				  +"<ul>"
				  +"<li><b>number:&nbsp;</b>Make crates based on number values. Create will be a number range.</li>"
				  +"<li><b>time:&nbsp;</b>Make crates based on time values. Results in epoch milliseconds, not a range.</li>"
				  +"<li><b>alpha:&nbsp;</b>Make creates based on values from A-Z. Crates will be a range in the alphabet(e.g. A-C, D-F etc...)</li>"
				  +"</ul>"
			  +"</li>"
			  +"<li><b>step:&nbsp;</b>(Optional)The steps used for the range of the crate, effect depends on type(Default: 10):"
				  +"<ul>"
					  +"<li><b>number:&nbsp;</b>Step will be the span of consecutive number ranges, e.g. 0-10 / 11-20 / 21-30 / (...).</li>"
					  +"<li><b>time:&nbsp;</b>Step will be the number of units of time which the crate should be rounded too(see also timeunit parameter).</li>"
					  +"<li><b>alpha:&nbsp;</b>Step will be the span in the alphabet, e.g step=4 will result in A-C / D-F / G-I / (...).</li>"
					  +"</ul>"
				  +"</li>"
			  +"<li><b>multiplier:&nbsp;</b>(Optional) When type is number, the end of the range will be multiplied for each successive crate. E.g. step=10 and multiplier=2 will result in creates: 0-10 / 11-20 / 21 - 40 / 41 -80 / ... .</li>"
			  +"<li><b>timeunit:&nbsp;</b>(Optional) The time unit used for type 'time'. Defines the unit for the steps parameter, one of the following(Default: 'm'):"
			  	+ XRTimeUnit.getOptionsHTMLList()
			  + "</li>"
			  +"<li><b>name:&nbsp;</b>The name of the target field to put the crate value(Default: 'CRATE').</li>"
			  +"<li><b>maxgroups:&nbsp;</b>The Maximum number of crates for the type 'number'(Default: 1000).</li>"
			  +"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandCrates.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandCrates.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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

		// type=number|time|alpha
		// by=<fieldname>
		// target=GROUP
		// step=10
		// multiplier=1
		// timeunit=ms

		//------------------------------------------
		// Get Parameters
		for(const assignment of this.assignmentParts) {

			let assignmentName = assignment.getLeftSideAsString(null);
			const assignmentValue = assignment.determineValue(null);

			if(assignmentName != null) {
				assignmentName = assignmentName.trim().toLowerCase();
				if		 ((assignmentName === "type")) {			this.type = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "by")) {			this.byFieldname = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "name")) {			this.name = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "step")) {			this.step = assignmentValue.getAsBigDecimal(); }
				else if	 ((assignmentName === "multiplier")) {	this.multiplier = assignmentValue.getAsBigDecimal(); }
				else if	 ((assignmentName === "timeunit")) {		this.timeunit = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "maxgroups")) {		this.maxgroups = assignmentValue.getAsInteger(); }

				else {
					throw new ParseException(CFWQueryCommandCrates.COMMAND_NAME+": Unsupported argument.", -1);
				}

			}
		}

		//------------------------------------------
		// Sanitize
		if(this.type == null) { this.type = "number";}
		this.type = this.type.trim().toLowerCase();

		if(this.name == null) { this.name = "CRATE";}
		if(this.step == null || this.step.compareTo(BigDecimal.ZERO) === 0 ) { this.step = BigDecimal.TEN; }
		if(this.multiplier == null) { this.multiplier = BigDecimal.ZERO;}
		if(this.timeunit == null || !XRTimeUnit.has(this.timeunit)) { this.timeunit = "m";}

		// the Java original never finishes with such a step
		if(this.type === "alpha" && this.step.intValue() < 1) {
			throw new ParseException(CFWQueryCommandCrates.COMMAND_NAME+": The parameter 'step' has to be 1 or greater for the type 'alpha'.", -1);
		}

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

			if(Strings.isNullOrEmpty(this.byFieldname)) {
				this.outQueue.add(record);
			}else {

				const value = QueryPartValue.newFromJsonElement(record.get(this.byFieldname));

				switch(this.type) {

					case "number": 		record.addProperty(this.name, this.evaluateNumber(value));	break;
					case "alpha": 		record.addProperty(this.name, this.evaluateAlpha(value));	break;
					case "time": 		record.addProperty(this.name,this.evaluateTime(value));	break;

				}

				this.outQueue.add(record);
			}
		}

		this.setDoneIfPreviousDone();

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	evaluateNumber(value) {

		let crateName = null;
		if(value.isNumberOrNumberString()) {

			const number = value.getAsBigDecimal();
			const isPositive = number.compareTo(BigDecimal.ZERO) !== -1;
			let rangeStart = BigDecimal.ZERO;
			let finalStep = this.step;

			if(!isPositive) {
				finalStep = finalStep.multiply(CFWQueryCommandCrates.MINUS_ONE);
				rangeStart = CFWQueryCommandCrates.MINUS_ONE;
			}

			let rangeEnd = finalStep;

			let i = 0;
			while(true) {

				if(
					(isPositive && number.compareTo(rangeStart) >= 0 && number.compareTo(rangeEnd) <= 0)
				|| (!isPositive && number.compareTo(rangeEnd) >= 0 && number.compareTo(rangeStart) <= 0)
				) {
					break;
				}

				rangeStart = (isPositive) ? rangeEnd.add(BigDecimal.ONE) : rangeEnd.subtract(BigDecimal.ONE);
				if(this.multiplier.compareTo(BigDecimal.ONE) === 0) {
					rangeEnd = rangeEnd.add(finalStep);
				}else {
					rangeEnd = rangeEnd.multiply(this.multiplier);
				}

				if(i >= (JavaUtils.unbox(this.maxgroups)-2) ) {
					crateName = ">= " + rangeStart;
					break;
				}

				i++;
			}

			if(crateName == null) {
				crateName = rangeStart + " - " + rangeEnd;
			}
		}

		return crateName;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	evaluateAlpha(value) {

		const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
		let crateName = null;
		if(!value.isNullOrEmptyString()) {

			const stringValue = value.getAsString().toUpperCase();
			const firstChar = stringValue.charAt(0);

			let rangeStart = 0;
			let rangeEnd = this.step.intValue()-1;

			while(true) {

				if(rangeStart >= alpha.length) { crateName = "Other"; break; }
				if(rangeEnd >= alpha.length) { break; }

				if(
					Character.compare(firstChar, alpha.charAt(rangeStart)) >= 0
				 && Character.compare(firstChar, alpha.charAt(rangeEnd)) <= 0
				) {
					break;
				}

				rangeStart = rangeEnd+1;
				rangeEnd = rangeEnd+this.step.intValue();

			}

			if(crateName == null) {
				if(rangeEnd >= alpha.length) { rangeEnd = alpha.length-1; }
				crateName = alpha.charAt(rangeStart) + " - " + alpha.charAt(rangeEnd);
			}
		}

		return crateName;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	evaluateTime(value) {

		let crateValue = null;
		if(value.isNumberOrNumberString()) {

			const timeMillis = value.getAsLong();

			crateValue = XRTimeUnit.valueOf(this.timeunit).round(timeMillis, this.step.intValue());
		}

		return crateValue;
	}


}
