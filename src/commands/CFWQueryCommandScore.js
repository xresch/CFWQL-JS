/**************************************************************************************************************
 * The command score: calculates a score out of multiple weighted values.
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
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { BigDecimal, RoundingMode } from "../runtime/java/BigDecimal.js";
import { ArrayList, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandScore extends CFWQueryCommand {

	static COMMAND_NAME = "score";

	parts = null;

	groupByFieldnames = new ArrayList();

	scoreFieldname = "score";
	detailsFieldname = "scoredetails";
	scoringArrayOriginals = new LinkedHashMap();

	// contains groupID and scoringArrayMap
	groupedScoringArraysMap = new LinkedHashMap();

	assignments = new ArrayList();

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
		return [CFWQueryCommandScore.COMMAND_NAME];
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
		return "Creates a score based on various evaluations.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandScore.COMMAND_NAME+" by=<by> scorefield=<scorefield> detailsfield=<scorefield> scoreA=[<weight>, <value>] scoreB=[<weight>, <value>] ...";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			"</ul>"
				+ "<li><b>by:&nbsp;</b>(Optional)The names of the fields used to group the scores.</li>"
				+ "<li><b>scorefield:&nbsp;</b>(Optional)The name of the field where the total score should be stored. (Default: 'score')</li>"
				+ "<li><b>detailsfield:&nbsp;</b>(Optional)The name of the field where the an object of score details should be stored.(Default: 'scoredetails')</li>"
				+ "<li><b>[weight, value]:&nbsp;</b>A combination of score weight and the value of the score.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandScore.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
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

		for(let i = 0; i < this.parts.size(); i++) {

			const currentPart = this.parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				//--------------------------------------------------
				// Resolve Fieldname=Function
				const assignment = currentPart;
				const assignmentName = assignment.getLeftSideAsString(null);
				const assignmentValuePart = (currentPart).getRightSide();

				if(assignmentName != null) {
					//--------------------------------------------------
					// By Parameter
					if((assignmentName.trim() === "by")) {
						const assignmentValue = currentPart.determineValue(null);
						const fieldnames = assignmentValue.getAsStringArray();
						this.groupByFieldnames.addAll(fieldnames);
					}
					//--------------------------------------------------
					// Parameter: scorefield
					else if((assignmentName.trim() === "scorefield")) {
						const assignmentValue = currentPart.determineValue(null);
						this.scoreFieldname = assignmentValue.getAsString();

					}
					//--------------------------------------------------
					// Parameter: detailsfield
					else if((assignmentName.trim() === "detailsfield")) {
						const assignmentValue = currentPart.determineValue(null);
						this.detailsFieldname = assignmentValue.getAsString();
					}
					//--------------------------------------------------
					// Any other parameter
					else {

						if(assignmentValuePart instanceof QueryPartArray) {
							const array = (assignmentValuePart);

							if(array.size() < 2) {
								throw new ParseException(CFWQueryCommandScore.COMMAND_NAME+": Value must be an array of [<weight>, <value>].", -1);
							}

							this.scoringArrayOriginals.put(assignmentName, array);

						}else {
							throw new ParseException(CFWQueryCommandScore.COMMAND_NAME+": Value must be an array of [<weight>, <value>].", -1);
						}
					}

				}else {
					throw new ParseException(CFWQueryCommandScore.COMMAND_NAME+": left side of an assignment cannot be null.", -1);
				}

				this.assignments.add(currentPart);
			}else {
				throw new ParseException(CFWQueryCommandScore.COMMAND_NAME+": Only assignment expressions(key=value) allowed.", -1);
			}
		}

		this.fieldnameAdd(this.scoreFieldname);
		this.fieldnameAdd(this.detailsFieldname);

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			//----------------------------
			// Create Group String
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			//----------------------------
			// Create and Get Group
			if(!this.groupedScoringArraysMap.containsKey(groupID)) {
				const object = new JsonObject();
				for(const fieldname of this.groupByFieldnames) {

					const element = record.get(fieldname);
					object.add(fieldname, element);
				}

				const newGroup = new LinkedHashMap();

				// The QueryPartArray has to be cloned for grouping and certain functions(e.g. prev ) to work properly.
				for(const entry of this.scoringArrayOriginals.entrySet()) {
					newGroup.put(entry.getKey(), entry.getValue().clone());
				}

				this.groupedScoringArraysMap.put(groupID, newGroup);
			}

			const currentGroup = this.groupedScoringArraysMap.get(groupID);

			//----------------------------
			// Calculate Score
			const scoreDetails = new JsonObject();
			const scoreDetailsWeights = new JsonObject();
			const scoreDetailsScores = new JsonObject();
			scoreDetails.add("scores", scoreDetailsScores);
			scoreDetails.add("weights", scoreDetailsWeights);

			let sumWeightedScores = BigDecimal.ZERO.setScale(2);
			let sumWeights = BigDecimal.ZERO.setScale(2);

			for(const entry of currentGroup.entrySet()) {
				const scoreName = entry.getKey();
				const scoreParts = entry.getValue().getAsParts();

				const scoreWeight = scoreParts.get(0)
												  .determineValue(record)
												  .convertFieldnameToFieldvalue(record)
												  .getAsBigDecimal();
				const scoreValue = scoreParts.get(1)
												  .determineValue(record)
												  .convertFieldnameToFieldvalue(record)
												  .getAsBigDecimal();

				scoreDetailsScores.addProperty(scoreName, scoreValue);
				scoreDetailsWeights.addProperty(scoreName, scoreWeight);

				// like it would not be defined for this record
				if(scoreWeight == null || scoreValue == null) { continue; }

				sumWeights = sumWeights.add(scoreWeight);
				sumWeightedScores = sumWeightedScores.add( scoreValue.multiply(scoreWeight) );
			}

			//----------------------------
			// Add Result to Record
			const scale = Math.max(CFW.Math.GLOBAL_SCALE, sumWeightedScores.scale());
			const score = (sumWeights.signum() !== 0)
								? sumWeightedScores.divide(sumWeights, scale, RoundingMode.HALF_UP)
								: null;
			scoreDetails.addProperty("_sumWeights",sumWeights);
			scoreDetails.addProperty("_sumWeightedScores",sumWeightedScores);
			scoreDetails.addProperty("_score", score);

			record.addProperty(this.scoreFieldname, score);
			record.add(this.detailsFieldname, scoreDetails);

			this.outQueue.add(record);
		}


		this.setDoneIfPreviousDone();

	}

}
