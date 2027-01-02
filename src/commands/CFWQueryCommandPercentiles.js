/**************************************************************************************************************
 * The command percentiles: calculates the percentile of every value, compared with all values of the field.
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
import { CFW } from "../runtime/cfw/CFW.js";
import { BigDecimal, RoundingMode } from "../runtime/java/BigDecimal.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandPercentiles extends CFWQueryCommand {

	static COMMAND_NAME = "percentiles";

	fieldnames = new ArrayList();


	assignmentParts = new ArrayList();

	objectListToSort = new ArrayList();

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
		return [CFWQueryCommandPercentiles.COMMAND_NAME];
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
		return "Calculates percentile values based on the specified fields.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandPercentiles.COMMAND_NAME+" <targetfield>=<valuefield> [ <targetfield>=<valuefield> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>targetfield:&nbsp;</b> Name of the new field.</li>"
		 	  +"<li><b>valuefield:&nbsp;</b> Name of the field containing the values the percentiles should be calculated for.</li>"
		 	  + "</ul>"
			  ;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandPercentiles.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandPercentiles.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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

		for(const assignment of this.assignmentParts) {

				const newName = assignment.getLeftSideAsString(null);

				if(newName == null) {
					throw new ParseException(CFWQueryCommandPercentiles.COMMAND_NAME+": New name cannot be null.", assignment.position());
				}

				if(CFW.Security.containsSequence(newName, "<", ">", "\"", "&")) {
					throw new ParseException(CFWQueryCommandPercentiles.COMMAND_NAME+": New name cannot contain the following characters: < > \" &", assignment.position());
				}

				this.fieldnames.add(newName);

		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-------------------------------------
		// Create Sorted List
		while(this.keepPolling()) {
			this.objectListToSort.add(this.inQueue.poll());
		}

		if(this.isPreviousDone()) {

			for(const assignment of this.assignmentParts) {

				//-------------------------------------
				// Sort the List List
				const fieldname = assignment.getRightSide().determineValue(null).getAsString();

				const comparator = (o1, o2) => {

						return _CFWQueryCommon.compareByFieldname(o1, o2, fieldname, false);

					};

				this.objectListToSort.sort(comparator);

				//-------------------------------------
				// Add percentile value: percentage of the records with the same or a lower value.
				// Starts with the highest value, so that equal values get the position of the last one.
				const targetField = assignment.getLeftSideAsString(null);
				const count = this.objectListToSort.size();
				let position = count;
				for(let i = count-1; i >= 0; i--  ) {

					const record = this.objectListToSort.get(i);

					// compare first, as the target can be the same field
					const isSameAsPrevious = i > 0 && comparator(this.objectListToSort.get(i-1), record) === 0;

					const percentile = new BigDecimal(position * 100).divide(new BigDecimal(count), 3, RoundingMode.HALF_UP);
					record.addProperty(targetField, percentile);

					if(!isSameAsPrevious) { position = i; }
				}
			}

			//-------------------------------------
			// Push to outQueue
			for(const object of this.objectListToSort) {

				//System.out.println("out: "+object.get(fieldnames.get(0)));
				this.outQueue.add(object);
			}

			this.fieldnameAddAll(this.fieldnames);
			this.setDone();
		}

	}


}
