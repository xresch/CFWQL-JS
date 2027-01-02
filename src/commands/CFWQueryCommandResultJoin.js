/**************************************************************************************************************
 * The command resultjoin: joins the results of two previous queries, based on the values of fields.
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
import { LeftRightEvaluatable } from "../parse/LeftRightEvaluatable.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, HashSet, LinkedHashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaEnum } from "../runtime/java/JavaEnum.js";
import { IllegalStateException, ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandResultJoinType extends JavaEnum {

	  static inner = new CFWQueryCommandResultJoinType("inner", 0, "Returns records that have matching values in both results.");
	 static left = new CFWQueryCommandResultJoinType("left", 1, "Returns all records from the left result, and the matched records from the right result.");
	 static right = new CFWQueryCommandResultJoinType("right", 2, "Returns all records from the right result, and the matched records from the left result.");
	//, full("Returns all records when there is a match in either left or right table")
	;

	//==============================
	// Caches
	static enumNames = null;

	//==============================
	// Fields
	_shortDescription = null;

	constructor(enumName, ordinal, shortDescription) {
	super(enumName, ordinal);
		this._shortDescription = shortDescription;
	}

	/********************************************************************************************
	 * Returns the description used in the manual.
	 ********************************************************************************************/
	shortDescription() { return this._shortDescription; }

	/********************************************************************************************
	 * Returns a set with all names
	 ********************************************************************************************/
	static getNames() {
		if(CFWQueryCommandResultJoinType.enumNames == null) {
			CFWQueryCommandResultJoinType.enumNames = new TreeSet();

			for(const unit of CFWQueryCommandResultJoinType.values()) {
				CFWQueryCommandResultJoinType.enumNames.add(unit.name());
			}
		}
		return CFWQueryCommandResultJoinType.enumNames;
	}

	/********************************************************************************************
	 *
	 ********************************************************************************************/
	static has(enumName) {
		return CFWQueryCommandResultJoinType.getNames().contains(enumName);
	}

}

export class CFWQueryCommandResultJoin extends CFWQueryCommand {

	static METADATA_ISMATCHED = "ResultJoin-matched";

	static COMMAND_NAME = "resultjoin";

	assignmentParts = new ArrayList();

	static logger = CFWLog.getLogger(CFWQueryCommandResultJoin.name);

	source = null;

	onConditionSlow = null;
	onConditionFastLeft = null;
	onConditionFastRight = null;
	remove = true;


	joinType = CFWQueryCommandResultJoinType.left;
	leftName = null;
	rightName = null;

	resultnames = new ArrayList();
	encounters = new HashSet();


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
		return [CFWQueryCommandResultJoin.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Joins two results based on field values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandResultJoin.COMMAND_NAME+" on=<onCondition> [join=<joinType>] [remove=<doRemove>] [left=<resultNameLeft>] [right=<resultNameRight>]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return  "<ul>"
				+"<li><b>onCondition:&nbsp;</b>The condition, if evaluates to true, the records are joined together.</li>"
				+"<li><b>joinType:&nbsp;</b>(Optional) The type of the join, either, 'inner', 'left' or 'right'. (Default: left) </li>"
				+"<li><b>remove:&nbsp;</b>(Optional) Toggle if the the original results should be removed. (Default: true) </li>"
				+"<li><b>resultNameLeft:&nbsp;</b>(Optional) The name of the left result. If this is omitted, the second last result will be used.</li>"
				+"<li><b>resultNameRight:&nbsp;</b>(Optional) The name of the right result. If this is omitted, the last result will be used.</li>"
				+"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandResultJoin.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandResultJoin.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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

		for(let i = 0; i < this.assignmentParts.size(); i++) {

			const currentPart = this.assignmentParts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				//--------------------------------------------------
				// Resolve Fieldname=Function
				const assignment = currentPart;
				let assignmentName = assignment.getLeftSideAsString(null);
				const assignmentValuePart = (currentPart).getRightSide();

				if(assignmentName != null) {

					assignmentName = assignmentName.trim().toLowerCase();
					switch(assignmentName) {

						//-------------------------------------
						//
						//-------------------------------------
						case "on":
							if(assignmentValuePart instanceof QueryPartArray ) {
								const arrayPart = assignmentValuePart;
								const array = arrayPart.getAsParts();
								if(array.size() === 1) {
									this.onConditionFastLeft =  array.get(0).determineValue(null).getAsString();
									this.onConditionFastRight = this.onConditionFastLeft;
								}
								else if(array.size() > 1) {
									this.onConditionFastLeft =  array.get(0).determineValue(null).getAsString();
									this.onConditionFastRight =  array.get(1).determineValue(null).getAsString();
								}
							}else if(assignmentValuePart instanceof LeftRightEvaluatable) {
								this.onConditionSlow = assignmentValuePart;
							}else {
								this.onConditionFastLeft =  assignmentValuePart.determineValue(null).getAsString();
								this.onConditionFastRight = this.onConditionFastLeft;
							}
							break;

						//-------------------------------------
						//
						//-------------------------------------
						case "join":
							let join = currentPart.determineValue(null).getAsString();
							if(join == null) { join = "left"; }
							join = join.trim().toLowerCase();
							if(CFWQueryCommandResultJoinType.has(join)) {
								this.joinType = CFWQueryCommandResultJoinType.valueOf(join);
							}else {
								throw new ParseException(
										CFWQueryCommandResultJoin.COMMAND_NAME
										+": The value '"+this.joinType+"' for parameter 'join' is not supported: "
										+ CFW.JSON.toJSON( CFWQueryCommandResultJoinType.getNames() )
										, -1);
							}
							break;

						//-------------------------------------
						//
						//-------------------------------------
						case "left":
							this.leftName = currentPart.determineValue(null).getAsString();
							break;

						//-------------------------------------
						//
						//-------------------------------------
						case "right":
							this.rightName = currentPart.determineValue(null).getAsString();
							break;

							//-------------------------------------
							//
							//-------------------------------------
						case "remove":
							this.remove = currentPart.determineValue(null).getAsBoolean();
							break;

						default:
							throw new ParseException(CFWQueryCommandResultJoin.COMMAND_NAME+": Unknown parameter: '"+assignmentName+".", -1);
					}

				}else {
					throw new ParseException(CFWQueryCommandResultJoin.COMMAND_NAME+": left side of an assignment cannot be null.", -1);
				}

			}else {
				throw new ParseException(CFWQueryCommandResultJoin.COMMAND_NAME+": Only assignment expressions(key=value) allowed.", -1);
			}
		}

	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------
		// Read Records of current Query
		while(this.keepPolling()) {
			this.outQueue.add(this.inQueue.poll());
		}

		//------------------------------
		// Read Records of current Query
		if(this.isPreviousDone() && this.inQueue.isEmpty()) {
			let left = null;
			let right = null;

			const results = this.getQueryContext().getResultList();
			if(results.size() < 2) {
				throw new IllegalStateException(CFWQueryCommandResultJoin.COMMAND_NAME+": There must be at least two results to be able to join");
			}

			//------------------------------
			// Get Left Result
			if(this.leftName != null) {
				left = this.getQueryContext().getResultByName(this.leftName);
			}else {
				left = results.get(results.size()-2);
			}

			if(left  == null) {
				throw new IllegalStateException(CFWQueryCommandResultJoin.COMMAND_NAME+": Left result could not be found.");
			}

			//------------------------------
			// Get Right Result
			if(this.rightName != null) {
				right = this.getQueryContext().getResultByName(this.rightName);
			}else {
				right = results.get(results.size()-1);
			}

			if(right  == null) {
				throw new IllegalStateException(CFWQueryCommandResultJoin.COMMAND_NAME+": Right result could not be found.");
			}

			//----------------------------
			// Join Results
			this.fieldnameAddAll(left.getDetectedFields());
			this.fieldnameAddAll(right.getDetectedFields());

			if(this.onConditionSlow == null) {
				this.doJoinFast(left, right);
			}else {
				this.doJoinSlow(left, right);
			}

			//----------------------------
			// Remove Merged Results

			if(this.remove) {
				results.removeResult(right);
				results.removeResult(left);
			}

			this.setDone();
		}

	}

	/***********************************************************************************************
	 * Joins records by evaluating the condition, using a HashMap to find respective values.
	 ***********************************************************************************************/
	doJoinFast(left, right) {

		//-------------------------------------------
		// Make sure we have both left and right Condition
		if(this.onConditionFastLeft == null && this.onConditionFastRight == null ) {
			//--------------------------------
			// Get First Column Name of Left Data
			if(left.getRecords().size() > 0) {
				const firstRecord = left.getRecords().get(0);
				for(const entry of firstRecord.entrySet()) {
					this.onConditionFastLeft = entry.getKey();
					break;
				}
			}

			//--------------------------------
			// Get First Column Name of Left Data
			if(right.getRecords().size() > 0) {
				const firstRecord = right.getRecords().get(0);
				for(const entry of firstRecord.entrySet()) {
					this.onConditionFastRight = entry.getKey();
					break;
				}
			}
		}

		if(this.onConditionFastRight == null) {
			this.onConditionFastRight = this.onConditionFastLeft;
		}

		if(this.onConditionFastLeft == null) {
			this.onConditionFastLeft = this.onConditionFastRight;
		}

		//-------------------------------------------
		// Base And Matching
		let baseRecords = left.getRecords();
		let matchingRecords = right.getRecords();
		let keyNameBase = this.onConditionFastLeft;
		let KeyNameMatching = this.onConditionFastRight;

		if((CFWQueryCommandResultJoinType.right === this.joinType) ) {
			baseRecords = right.getRecords();
			matchingRecords = left.getRecords();
			keyNameBase = this.onConditionFastRight;
			KeyNameMatching = this.onConditionFastLeft;
		}

		//----------------------------
		// Create Base Map
		const baseMap = new LinkedHashMap();
		for(let i = 0; i < baseRecords.size() ; i++) {

			const baseObject = baseRecords.get(i);
			const key = CFW.JSON.toString( baseObject.get(keyNameBase) );

			if(!baseMap.containsKey(key)) {
				baseMap.put(key, new ArrayList() );
			}

			baseMap.get(key).add(baseObject);
		}

		//----------------------------
		// Iterate Matching
		for(let k = 0; k < matchingRecords.size() ; k++) {

			const matchObject = matchingRecords.get(k);
			const keyMatch = CFW.JSON.toString( matchObject.get(KeyNameMatching) );

			if(baseMap.containsKey(keyMatch)) {
				for(const current of baseMap.get(keyMatch)) {

					current.addMetadata(CFWQueryCommandResultJoin.METADATA_ISMATCHED, true);

					const clone = current.clone();
					clone.addAll(matchObject);

					this.outQueue.add(clone);
				}
			}
		}

		//----------------------------
		// Handle non Matching Records
		if( !(CFWQueryCommandResultJoinType.inner === this.joinType) ) {

			for(const currentArray of baseMap.values()) {

				for(const currentObject of currentArray) {

					const hasMatched = currentObject.getMetadata(CFWQueryCommandResultJoin.METADATA_ISMATCHED);

					if(hasMatched == null) {
						this.outQueue.add(currentObject);
					}
				}
			}
		}


	}

	/***********************************************************************************************
	 * Joins records by evaluating the condition, each record against any other record.
	 ***********************************************************************************************/
	doJoinSlow(left, right) {

		let baseRecords = left.getRecords();
		let matchingRecords = right.getRecords();
		if((CFWQueryCommandResultJoinType.right === this.joinType) ) {
			baseRecords = right.getRecords();
			matchingRecords = left.getRecords();
		}

		//----------------------------
		// Iterate Base
		for(let i = 0; i < baseRecords.size() ; i++) {

			const baseObject = baseRecords.get(i);

			//----------------------------
			// Iterate Matching
			let hasMatched = false;

			for(let k = 0; k < matchingRecords.size() ; k++) {

				const matchObject = matchingRecords.get(k);
				let evalResult = false;
				switch(this.joinType) {
					case CFWQueryCommandResultJoinType.inner:
					case CFWQueryCommandResultJoinType.left:	evalResult = this.onConditionSlow.evaluateLeftRightValues(baseObject, matchObject).getAsBoolean();
								break;

					case CFWQueryCommandResultJoinType.right: evalResult = this.onConditionSlow.evaluateLeftRightValues(matchObject, baseObject).getAsBoolean();
								break;

					default:	break;
				}

				if(evalResult) {

					hasMatched = true;

					const clone = baseObject.clone();
					clone.addAll(matchObject);
					this.outQueue.add(clone);

				}

			}

			if( !hasMatched
			&& !(CFWQueryCommandResultJoinType.inner === this.joinType)) {
				this.outQueue.add(baseObject);
			}

		}
	}

}
