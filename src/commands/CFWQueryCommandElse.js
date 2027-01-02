/**************************************************************************************************************
 * The command else: starts the block that is used if the condition of the command if is not true.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandEnd } from "./CFWQueryCommandEnd.js";
import { CFWQueryCommandIf } from "./CFWQueryCommandIf.js";
import { _CFWQueryCommandFlowControl } from "./_CFWQueryCommandFlowControl.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartGroup } from "../parse/QueryPartGroup.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { LinkedBlockingQueue, TreeSet } from "../runtime/java/JavaCollections.js";
import { Exception } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandElse extends _CFWQueryCommandFlowControl {

	static COMMAND_NAME = "else";

	targetCommand = null;
	endCommand = null;
	evaluationGroup = null;

	flowControlQueue = new LinkedBlockingQueue();
	lastObjectReceived = false;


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
		return [CFWQueryCommandElse.COMMAND_NAME];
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
		return "Creates an else or elseif block as part of an if-statement.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandElse.COMMAND_NAME+" [<fieldname><operator><value> ...]";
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

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandElse.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		if(this.evaluationGroup == null) {
			this.evaluationGroup = new QueryPartGroup(this.parent.getContext());
		}

		_CFWQueryCommon.createFilterEvaluatiooGroup(parser, parts, CFWQueryCommandElse.COMMAND_NAME, this.evaluationGroup);;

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
		// Find Target elseif / else / end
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

		//----------------------------------------
		// Find end command
		nextAction = this.getNextAction();
		openIfBlockCounter = 0;

		while(nextAction != null) {

			if(nextAction instanceof _CFWQueryCommandFlowControl) {

				if(nextAction instanceof CFWQueryCommandIf) {
					openIfBlockCounter++;
				}else if(openIfBlockCounter > 0
					&& nextAction instanceof CFWQueryCommandEnd) {
					openIfBlockCounter--;
				}else if(openIfBlockCounter === 0
				&& nextAction instanceof CFWQueryCommandEnd) {
					this.endCommand = nextAction;
					break;
				}
			}

			nextAction =  nextAction.getNextAction();

		}

		//----------------------------------------
		// Find end command
		if(this.targetCommand == null && this.endCommand != null) {
			this.targetCommand = this.endCommand;
		}

		//----------------------------------------
		// Check for missing target
		if(this.targetCommand == null) {
			throw new Exception(CFWQueryCommandElse.COMMAND_NAME+": could not find a matching end or target for the elseif-block(else, elseif or end).");
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	putIntoFlowControlQueue(object) {
		if(object != null) {
			this.flowControlQueue.put(object);
		}else {
			this.lastObjectReceived = true;
		}
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//----------------------------------
		// From Previous Command
		while(this.keepPolling()) {
			// already handled, give to end command
			this.endCommand.putIntoFlowControlQueue(this.inQueue.poll());

		}

		//----------------------------------
		// From Previous Flow Control
		while(!this.flowControlQueue.isEmpty()) {

			const record = this.flowControlQueue.poll();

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


		if(this.lastObjectReceived && this.isPreviousDone()) {
			this.targetCommand.putIntoFlowControlQueue(null);
			this.setDone();
		}


	}

}
