/**************************************************************************************************************
 * The command end: ends a block that was started with a command like if.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { _CFWQueryCommandFlowControl } from "./_CFWQueryCommandFlowControl.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandEnd extends _CFWQueryCommandFlowControl {

	static COMMAND_NAME = "end";

	lastRecordReceived = false;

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
		return [CFWQueryCommandEnd.COMMAND_NAME];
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
		return "Ends a flow control section, e.g. for if-statements.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandEnd.COMMAND_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "";

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandEnd.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {
		// ignore all commands
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// no autocomplete

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {
		// none
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	putIntoFlowControlQueue(object) {
		if(object != null) {
			// end command puts all incoming records to the next command
			this.outQueue.put(object);
		}else {
			this.lastRecordReceived = true;
		}
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		while(this.keepPolling()) {
			this.outQueue.add(this.inQueue.poll());
		}

		if(this.inQueue.isEmpty()
		&& this.isPreviousDone()
		&& this.lastRecordReceived) {
			this.setDone();
		}


	}

}
