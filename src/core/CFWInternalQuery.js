/**************************************************************************************************************
 * <CFWQuery> ::= <CFWCommand>+
 *
 * This is the port of the Java class CFWQuery. It has another name, as "CFWQuery" is the name of the public
 * class of this library (see src/api/CFWQuery.js).
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryContext } from "./CFWQueryContext.js";
import { FeatureQuery } from "./FeatureQuery.js";
import { Pipeline } from "../pipeline/Pipeline.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWInternalQuery extends Pipeline {

	commandList = new ArrayList();

	context = null;

	/***********************************************************************************************
	 * Create a new query.
	 * @param contextToUse (optional) the context of the query, default is a new context
	 * @param doCloneContext if true, creates a clone of the original, if false uses as is
	 ***********************************************************************************************/
	constructor(contextToUse = new CFWQueryContext(), doCloneContext = false) {
		super();
		if(doCloneContext) {
			this.context = contextToUse.createClone(true);
		}else {
			this.context = contextToUse;
		}
	}


	/***********************************************************************************************
	 * Add a query command to the query.
	 ***********************************************************************************************/
	addCommand(command) {
		this.commandList.add(command);

		this.add(command);
	}

	/***********************************************************************************************
	 * Removes commands by name.
	 ***********************************************************************************************/
	removeCommandsByName(commandName) {

		// avoid java.util.ConcurrentModificationException
		const removeList = new ArrayList();

		for(const command of this.commandList) {

			if(command.isCommandName(commandName)) {
				removeList.add(command);
			}
		}

		for(const command of removeList) {
			this.remove(command);
			this.commandList.remove(command);
		}

	}

	/***********************************************************************************************
	 * Checks if the query has reached the configured record limit by summarizing all source limits.
	 ***********************************************************************************************/
	isSourceLimitReached() {

		let sumOfSourceLimits = 0;

		for(const command of this.commandList) {
			if(command.isSourceCommand()) {
				sumOfSourceLimits += command.getLimit();
			}
		}


		const maxRecords = CFW.DB.Config.getConfigAsInt(FeatureQuery.CONFIG_CATEGORY, FeatureQuery.CONFIG_QUERY_RECORD_LIMIT);
		if(sumOfSourceLimits > maxRecords) {
			this.context.addMessage(MessageType.ERROR, "Sum of all source limits cannot exceed "+maxRecords+" per query.");
			return true;
		}

		return false;
	}

	/***********************************************************************************************
	 * Checks if the query has reached the configured commands limit per query.
	 ***********************************************************************************************/
	isCommandLimitReached() {

		let count = 0;

		for(const command of this.commandList) {
			// by name instead of instanceof, this class cannot import commands (cyclic imports)
			if( !command.isCommandName("comment")
			&&  !command.isCommandName("metadata")) {
				count++;
			}
		}


		const maxCommands = CFW.DB.Config.getConfigAsInt(FeatureQuery.CONFIG_CATEGORY, FeatureQuery.CONFIG_QUERY_COMMAND_LIMIT);
		if(count > maxCommands) {
			this.context.addMessage(MessageType.ERROR, "Number of commands is limited to "+maxCommands+" per query.");
			return true;
		}

		return false;
	}

	/***********************************************************************************************
	 * Get the context of this query
	 ***********************************************************************************************/
	getContext() {
		return this.context;
	}

	/***********************************************************************************************
	 * Set the context of this query
	 ***********************************************************************************************/
	setContext(context) {
		this.context = context;
		return this;
	}

	/***********************************************************************************************
	 * Returns a copy of the list of commands of this query.
	 * Copy is returned to prevent modifications to the original list.
	 * Us the methods addCommand() and removeCommand() to manipulate the list.
	 * The instances of the commands are originals and not copies and can be modified.
	 ***********************************************************************************************/
	getCopyOfCommandList() {
		const copy = new ArrayList();
		copy.addAll(this.commandList);
		return copy;
	}


}
