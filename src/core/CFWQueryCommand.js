import { EnhancedJsonObject } from "./EnhancedJsonObject.js";
import { PipelineAction } from "../pipeline/PipelineAction.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonElement } from "../runtime/gson/Gson.js";

/**************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2022
 * @license MIT-License
 **************************************************************************************************************/
export class CFWQueryCommand extends PipelineAction {

	static logger = CFWLog.getLogger(CFWQueryCommand.name);

	_isManipulativeCommand = true;

	previousSource = null;
	isPreviousSourceInitialized = false;

	queryParts = null;
	parent = null;

	// changes of fieldnames made by initializeAction(), and the manager that got them
	initialModifications = [];
	initialFieldmanager = null;
	isExecuting = false;

	constructor(parent) {
		super();
		this.parent = parent;
	}

	/***********************************************************************************************
	 * The fieldnames have to be changed in the order of the commands. Some commands change them in
	 * initializeAction(), others while they are executed. Without the following methods, the changes
	 * of "keep" would be done before the ones of the commands "set" or "mimic" in front of it, and
	 * the result would have columns that do not exist in the records.
	 *
	 * The changes of initializeAction() are only temporary, and are done again when it is the turn
	 * of this command.
	 ***********************************************************************************************/
	runInitialize() {
		this.initialFieldmanager = this.getSourceFieldmanager();
		const count = this.initialFieldmanager.modifications.size();
		super.runInitialize();
		this.initialModifications = [...this.initialFieldmanager.modifications].slice(count);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	prepareExecution() {
		this.initialFieldmanager?.removeModifications(this.initialModifications);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	*run() {
		this.isExecuting = true;
		this.getSourceFieldmanager().addModifications(this.initialModifications);
		yield* super.run();
	}


	/***********************************************************************************************
	 * Return the unique name and aliases of the command.
	 ***********************************************************************************************/
	uniqueNameAndAliases() { throw new Error("CFWQueryCommand.uniqueNameAndAliases() has to be implemented."); }

	/***********************************************************************************************
	 * Return the unique name of the command.
	 ***********************************************************************************************/
	getUniqueName() {
		return this.uniqueNameAndAliases()[0];
	}


	/***********************************************************************************************
	 * Returns true if the parameter is a name or alias of this command(case insensitive).
	 ***********************************************************************************************/
	isCommandName(commandName) {
		const names = this.uniqueNameAndAliases();
		commandName = commandName.trim().toLowerCase();
		for(const name of names) {
			if((name.trim().toLowerCase() === commandName)) {
				return true;
			}
		}

		return false;
	}

	/***********************************************************************************************
	 * Returns true if the parameter is a name or alias of this command(case insensitive).
	 ***********************************************************************************************/
	getQueryContext() {
		if(this.parent != null) {
			return this.parent.getContext();
		}
		return null;
	}

	/***********************************************************************************************
	 * Return an arrayList with Tags
	 ***********************************************************************************************/
	getTags() { throw new Error("CFWQueryCommand.getTags() has to be implemented."); }


	/***********************************************************************************************
	 * Return a short description that can be shown in content assist and will be used as intro text
	 * in the manual. Do not use newlines in this description.
	 ***********************************************************************************************/
	descriptionShort() { throw new Error("CFWQueryCommand.descriptionShort() has to be implemented."); }

	/***********************************************************************************************
	 * Return the syntax as a single line. This will be shown in the manual and in content assist.
	 * Will be added in the manual under the header " <h2>Syntax</h2>" as a "<pre><code>" element.
	 ***********************************************************************************************/
	descriptionSyntax() { throw new Error("CFWQueryCommand.descriptionSyntax() has to be implemented."); }

	/***********************************************************************************************
	 * If you want to add further details to the syntax section.
	 * If you add headers to your description it is recommended to use <h3> or lower headers.
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() { throw new Error("CFWQueryCommand.descriptionSyntaxDetailsHTML() has to be implemented."); }

	/***********************************************************************************************
	 * Return the description for the manual page.
	 * This description will be shown on the manual under the header " <h2>Usage</h2>".
	 * If you add headers to your description it is recommended to use <h3> or lower headers.
	 ***********************************************************************************************/
	descriptionHTML() { throw new Error("CFWQueryCommand.descriptionHTML() has to be implemented."); }

	/***********************************************************************************************
	 * INTERNAL METHOD
	 * Will set the query parts and call the abstract method setAndValidateQueryParts().
	 ***********************************************************************************************/
	setQueryParts(parser, parts) {
		this.queryParts = parts;
		this.setAndValidateQueryParts(parser, parts);
	}


	/***********************************************************************************************
	 * This method receives the query parts associated with this command during parsing.
	 * When implementing this method you want to iterate over the parts array and check if the part
	 * are of the QueryPart Subclasses that are supported by your command.
	 * If you encounter anything you cannot work with you can either ignore it or throw an exception
	 * using parser.throwException().
	 *
	 * IMPORTANT:
	 *   - To make this method work properly when using the command "mimic", the query context should
	 * not be changed in this method.
	 *   - To make this method work properly with function globals() and meta(), no calls to
	 *     QueryPart.determineValue() should be made.
	 *   - If you need to do any of the above you can store the QueryParts in a field and override
	 *     the method initializeAction().
	 *
	 * Following is an example implementation that finds fieldnames and the parameter "customParam":
	 * <pre><code>
	public void setAndValidateQueryParts(CFWQueryParser parser, ArrayList<QueryPart> parts) throws ParseException {
		//------------------------------------------
		// Get Parameters
		for(int i = 0; i < parts.size(); i++) {

			QueryPart currentPart = parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				assignmentParts.add((QueryPartAssignment)currentPart);

			}else {
				parser.throwParseException(COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
			}
		}
	}

	public void initializeAction()  throws Exception {
		//------------------------------------------
		// Get Parameters
		for(QueryPartAssignment assignment : assignmentParts) {

			String assignmentName = assignment.getLeftSideAsString(null);
			QueryPartValue assignmentValue = assignment.determineValue(null);

			if(assignmentName != null) {
				assignmentName = assignmentName.trim().toLowerCase();
				if		 (assignmentName.equals("name")) {		queryName = assignmentValue.getAsString(); }
				else if	 (assignmentName.equals("remove")) {	commandsToRemove = assignmentValue.getAsStringArray(); }

				else {
					throw new ParseException(COMMAND_NAME+": Unsupported argument.", -1);
				}

			}
		}
	}
	 </code></pre>
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) { throw new Error("CFWQueryCommand.setAndValidateQueryParts() has to be implemented."); }


	/***********************************************************************************************
	 * Return the description for the manual page.
	 * This description will be shown on the manual under the header " <h2>Usage</h2>".
	 * If you add headers to your description it is recommended to use <h3> or lower headers.
	 ***********************************************************************************************/
	autocomplete(result, helper) { throw new Error("CFWQueryCommand.autocomplete() has to be implemented."); }

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getParent() {
		return this.parent;
	}

	/***********************************************************************************************
	 * Returns true if this is the command source. Used instead of instanceof, as this class cannot
	 * import one of its own subclasses.
	 ***********************************************************************************************/
	isSourceCommand() {
		return false;
	}

	/***********************************************************************************************
	 * Returns the first Source command found that is preceeding this command. Can be null
	 ***********************************************************************************************/
	getPreviousSourceCommand() {

		let previousAction = this.getPreviousAction();
		if(this.previousSource == null && !this.isPreviousSourceInitialized) {

			while(this.previousSource == null && previousAction != null) {
				if(previousAction.isSourceCommand()) {
					this.previousSource = previousAction;
					break;
				}else {
					previousAction = previousAction.getPreviousAction();
				}
			}

			this.isPreviousSourceInitialized = true;

		}

		return this.previousSource;
	}

	/***********************************************************************************************
	 * Returns the next Source command found that is following this command. Can be null
	 ***********************************************************************************************/
	getNextSourceCommand() {

		let nextAction = this.getNextAction();
		let source = null;
		while(source == null && nextAction != null) {
			if(nextAction instanceof CFWQueryCommand && nextAction.isSourceCommand()) {
				source = nextAction;
				break;
			}else {
				nextAction = nextAction.getNextAction();
			}

		}
		return source;
	}

	/***********************************************************************************************
	 * Returns the query parts of this command.
	 ***********************************************************************************************/
	getQueryParts() {
		return this.queryParts;
	}

	/***********************************************************************************************
	 * Returns the last action in the pipeline of type CFWQueryCommand.
	 * Can return null if the executing command is the last action.
	 ***********************************************************************************************/
	getLastCommand() {

		let lastCommand = null;

		let nextCommand = this.getNextAction();
		while(nextCommand != null) {

			if(nextCommand instanceof CFWQueryCommand) {
				lastCommand = nextCommand;
				break;
			}

			nextCommand = nextCommand.getNextAction();

		}
		return lastCommand;
	}

	/***********************************************************************************************
	 * Internal use to manage changes to fieldnames.
	 ***********************************************************************************************/
	getSourceFieldmanager() {

		// all previous commands are done, so this is the one of the previous source.
		// It can also be a source that was executed by the commands "mimic" or "stored".
		if(this.isExecuting) { return this.parent.getContext().contextFieldnameManager; }

		const localPreviousSource = this.getPreviousSourceCommand();

		if(localPreviousSource == null) { return this.parent.getContext().contextFieldnameManager;}
//		}else {
//			this.parent.getContext()localPreviousSource.contextField
//		}
		return localPreviousSource.getFieldManager();
	}

	/***********************************************************************************************
	 * Add a fieldname
	 * @return
	 ***********************************************************************************************/
	fieldnameGetAll() {

		//-----------------------------------
		// Add Change to source fieldmanager
		const sourceFieldmanager = this.getSourceFieldmanager();


		return sourceFieldmanager.getFinalFieldList();

	}

	/***********************************************************************************************
	 * Add a fieldname
	 ***********************************************************************************************/
	fieldnameAdd(fieldname) {

		//-----------------------------------
		// Add Change to source fieldmanager
		const sourceFieldmanager = this.getSourceFieldmanager();

		if(sourceFieldmanager != null) {
			sourceFieldmanager.add(fieldname);
		}
	}

	/***********************************************************************************************
	 * Add all fieldnames, except for fieldnames that start with an underscore.
	 * @param names a JsonArray, an ArrayList of strings, or an EnhancedJsonObject to add all it's fields
	 ***********************************************************************************************/
	fieldnameAddAll(names) {

		//-----------------------------------
		// Add Change to Source fieldmanager
		const sourceFieldmanager = this.getSourceFieldmanager();

		if(sourceFieldmanager == null) { return; }

		//-----------------------------------
		// Fields of a Record
		if(names instanceof EnhancedJsonObject) {
			sourceFieldmanager.addall(names.keySet());
			return;
		}

		//-----------------------------------
		// List of Names
		for(const e of names) {
			if( !(e instanceof JsonElement) ) {
				sourceFieldmanager.add(e);
			}else if(e.isJsonPrimitive()
			&& e.getAsJsonPrimitive().isString()
			) {
				sourceFieldmanager.add(e.getAsString());
			}
		}

	}
	/***********************************************************************************************
	 * Remove a Fieldname
	 ***********************************************************************************************/
	fieldnameRename(fieldname, newName) {

		//-----------------------------------
		// Add Change to source
		const sourceFieldmanager = this.getSourceFieldmanager();

		if(sourceFieldmanager != null) {
			sourceFieldmanager.rename(fieldname, newName);
		}

	}

	/***********************************************************************************************
	 * Remove a Fieldname
	 ***********************************************************************************************/
	fieldnameRemove(fieldname) {

		//-----------------------------------
		// Add Change to source
		const sourceFieldmanager = this.getSourceFieldmanager();

		if(sourceFieldmanager != null) {
			sourceFieldmanager.remove(fieldname);
		}

	}

	/***********************************************************************************************
	 * Keep the listed Fieldnames
	 ***********************************************************************************************/
	fieldnameKeep(...fieldnames) {

		//-----------------------------------
		// Add Change to source
		const sourceFieldmanager = this.getSourceFieldmanager();

		if(sourceFieldmanager != null) {
			sourceFieldmanager.keep(...fieldnames);
		}

	}

	/***********************************************************************************************
	 * Removes all existing fieldnames
	 ***********************************************************************************************/
	fieldnameClearAll() {

		//-----------------------------------
		// Add Change to source
		const sourceFieldmanager = this.getSourceFieldmanager();

		if(sourceFieldmanager != null) {
			sourceFieldmanager.clear();
		}

	}


	/****************************************************************************
	 * If a command does not manipulate any data in the queue, set this
	 * flag to false in the constructor.
	 * In this case the inQueue and outQueue of the command will be set
	 * the same, what will pass the data directly from the previous command
	 * to the next command.
	 * Returns the current value when called without a parameter.
	 *
	 ****************************************************************************/
	isManipulativeCommand(value) {
		if(value === undefined) { return this._isManipulativeCommand; }

		this._isManipulativeCommand = value;
	}

	/****************************************************************************
	 * Set the inQueue of this command.
	 * If  isManipulativeCommand(true), make the InQueue the same as the out Queue
	 * to directly give the input from the previous command to the next command.
	 *
	 ****************************************************************************/
	setInQueue(inValue) {

		if(this._isManipulativeCommand){
			this.inQueue = inValue;
		}else{
			this.setOutQueue(inValue);
		}
		return this;
	}

	/****************************************************************************
	 * Overridden as this command does not manipulate any data.
	 * Make the InQueue the same as the out Queue to directly give the input
	 * from the previous command to the next command.
	 *
	 ****************************************************************************/
	setOutQueue(out) {

		if(this._isManipulativeCommand){
			this.outQueue = out;
		}else{
			this.inQueue = out;

			const previousAction = this.getPreviousAction();
			if(previousAction != null
			&& (previousAction.getOutQueue() == null
			   || !(previousAction.getOutQueue() === out)) // prevent StackOverflow
		    ){
				previousAction.setOutQueue(out);
			}

			const nextAction = this.getNextAction();
			if(nextAction != null
			&& ( nextAction.getInQueue() == null
			    || !(nextAction.getInQueue() === out)) // prevent StackOverflow
			){
				nextAction.setInQueue(out);
			}
		}

		return this;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	handleException(e) {
		new CFWLog(CFWQueryCommand.logger).severe(e.message, e);
	}

}
