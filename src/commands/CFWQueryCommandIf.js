/**************************************************************************************************************
 * The command if: executes a block of commands only for the records that fulfill a condition.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandEnd } from "./CFWQueryCommandEnd.js";
import { _CFWQueryCommandFlowControl } from "./_CFWQueryCommandFlowControl.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartGroup } from "../parse/QueryPartGroup.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { Exception } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandIf extends _CFWQueryCommandFlowControl {

	static COMMAND_NAME = "if";

	targetCommand = null;
	evaluationGroup = null;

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
		return [CFWQueryCommandIf.COMMAND_NAME];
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
		return "Executes or skips a block of commands based on conditions.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandIf.COMMAND_NAME+" <fieldname><operator><value> [<fieldname><operator><value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return _CFWQueryCommon.getFilterOperatorDescipriontHTML();

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandIf.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		if(this.evaluationGroup == null) {
			this.evaluationGroup = new QueryPartGroup(this.parent.getContext());
		}

		_CFWQueryCommon.createFilterEvaluatiooGroup(parser, parts, CFWQueryCommandIf.COMMAND_NAME, this.evaluationGroup);;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// TODO Auto-generated method stub

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		//----------------------------------------
		// Find Target Command
		let nextAction = this.getNextAction();

		// used to skip nested if-statement blocks
		let openIfBlockCounter = 0;

		while(nextAction != null) {

			if(nextAction instanceof _CFWQueryCommandFlowControl) {

				if(nextAction instanceof CFWQueryCommandIf) {
					openIfBlockCounter++;
				}else if(openIfBlockCounter > 0
					&& nextAction instanceof CFWQueryCommandEnd) {
					openIfBlockCounter--;
				}else if(openIfBlockCounter === 0) {
					// else, elseif, or end
					this.targetCommand = nextAction;
					break;
				}
			}

			nextAction =  nextAction.getNextAction();
		}


		if(this.targetCommand == null) {
			throw new Exception(CFWQueryCommandIf.COMMAND_NAME+": could not find a matching end or target for the if command(else, elseif or end).");
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	putIntoFlowControlQueue(object) {
		// if statement will just take anything into
		this.inQueue.put(object);
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			if(this.evaluationGroup == null || this.evaluationGroup.size() === 0) {
				this.outQueue.add(record);
			}else {

				const evalResult = this.evaluationGroup.determineValue(record);

				if(evalResult.getAsBoolean()) {
					//if matches give to next command in pipeline
					this.outQueue.add(record);
				}else {
					// if not matched give to else, elseif or end
					this.targetCommand.putIntoFlowControlQueue(record);
				}

			}
		}

		if(this.isPreviousDone()) {
			this.targetCommand.putIntoFlowControlQueue(null);
			this.setDone();
		}

	}

}
