/**************************************************************************************************************
 * The command source: reads the records from a source, like json, csv or web.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWInternalQuery } from "../core/CFWInternalQuery.js";
import { CFWQueryAutocompleteHelper } from "../core/CFWQueryAutocompleteHelper.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQuerySource } from "../core/CFWQuerySource.js";
import { CFWQueryComponentType } from "../core/CFWQueryComponentType.js";
import { CFWQueryFieldnameManager } from "../core/CFWQueryFieldnameManager.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { AutocompleteList } from "../core/autocomplete/AutocompleteList.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { Steps } from "../pipeline/Steps.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { ArrayList, LinkedBlockingQueue, TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandSource extends CFWQueryCommand {

	static COMMAND_NAME = "source";

	static get MESSAGE_LIMIT_REACHED() { return CFWQuerySource.MESSAGE_LIMIT_REACHED; }

	static logger = CFWLog.getLogger(CFWQueryCommandSource.name);

	fieldnameManager = new CFWQueryFieldnameManager();

	sourceName = null;
	fetchLimit = 0;
	recordCounter = 0;

	// Cache Source instances
	static sourceMapCached = null;

	source = null;

	paramEach = null;
	currentEachValue = null;

	// Pagination
	doPagination = false;
	pageinitalValue = QueryPartValue.newNumber(0);
	pageValuePart = null;
	pageEndPart = null;
	pagemax = 10;
	currentPageValue = null;

	parts = null;
	assignmentsArray = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isSourceCommand() {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandSource.COMMAND_NAME, "src"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Choose the source to read the data from.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandSource.COMMAND_NAME+" <sourcename> [limit=<limit>] [each=<each>] [param1=abc param2=xyz ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return 	"<ul>"
					+"<li><b>sourcename:&nbsp;</b> The query source to fetch the data from.</li>"
					+"<li><b>limit:&nbsp;</b>(Optional) The max number of records to fetch from the source. The default and max limit is configured by your administrator.</li>"
					+"<li><b>each:&nbsp;</b>(Optional) An array of values the source should be called for. Values are retrieved with the meta-function.</li>"

					+"<li><b>pagination:&nbsp;</b>(Optional) Toggle if pagination is used for this source, default false.</li>"
					+"<li><b>pageinitial:&nbsp;</b>(Optional) The initial page for the pagination, default is 0.</li>"
					+"<li><b>page:&nbsp;</b>(Optional) An expression that should be executed to determine the next page.</li>"
					+"<li><b>pageend:&nbsp;</b>(Optional) An expression returning a boolean to determine if the last page has been reached.</li>"
					+"<li><b>pagemax:&nbsp;</b>(Optional) The maximum amount of pages to fetch, prevents endless loops, default 10.</li>"

					+"<li><b>param1, param2 ...:&nbsp;</b> The parameters that are specific to the source you choose.</li>"
				+"</ul>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandSource.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getLimit() {
		return this.fetchLimit;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getPage() {
		return this.currentPageValue;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getEachValue() {
		return this.currentEachValue;
	}

	/***********************************************************************************************
	 * Returns the instance of the source associated with this command.
	 ***********************************************************************************************/
	getSource() {
		return this.source;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {
		this.parts = parts;
	}

	/********************************************************
	 *
	 ********************************************************/
	static getCachedSources() {
		if(CFWQueryCommandSource.sourceMapCached == null) {
			CFWQueryCommandSource.sourceMapCached = CFW.Registry.Query.createSourceInstances(new CFWInternalQuery());
		}
		return CFWQueryCommandSource.sourceMapCached;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {

		let description =
				 "<b>Description:&nbsp</b>"+this.descriptionShort()
				+"<br><b>Syntax:&nbsp</b>"+CFW.Security.escapeHTMLEntities(this.descriptionSyntax());

		//-------------------------------------
		// Create Autocomplete List

		if( helper.getCommandTokenCount() <= 1 ) {
			description =
					CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.COMMAND, CFWQueryCommandSource.COMMAND_NAME, "Manual: source")
					+ "<br>"
					+ description;

			// Unfiltered list of up to 50 sources
			this.autocompleteAddSources(result, helper, null);

		}else if( helper.getCommandTokenCount() === 2 ) {

			const sourceName = helper.getToken(1).value();
			if(CFWQueryCommandSource.getCachedSources().containsKey(sourceName)) {
				// propagate autocomplete
				const source = CFWQueryCommandSource.getCachedSources().get(sourceName);

				description = CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.COMMAND, CFWQueryCommandSource.COMMAND_NAME, "Manual: source")
						  + CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.SOURCE, sourceName, "Manual: "+sourceName)
						  + "<br>"
						  + description
						  + "<br><b>Parameters of "+sourceName+":&nbsp</b>"+source.getParameterListHTML()
						  ;

				source.autocomplete(result, helper);

			}else {
				//return filtered source list
				this.autocompleteAddSources(result, helper,  sourceName);
			}

		}else {

			const sourceName = helper.getToken(1).value();
			if(CFWQueryCommandSource.getCachedSources().containsKey(sourceName)) {
				// propagate autocomplete
				const source = CFWQueryCommandSource.getCachedSources().get(sourceName);
				description =
						  CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.COMMAND, CFWQueryCommandSource.COMMAND_NAME, "Manual: source")
						+ CFWQueryAutocompleteHelper.createManualButton(CFWQueryComponentType.SOURCE, sourceName, "Manual: "+sourceName)
						+ "<br>"
						+ description
						+ "<br><b>Parameters of "+sourceName+":&nbsp</b>"+source.getParameterListHTML()
						;

				source.autocomplete(result, helper);
			}else {
				CFW.Messages.addWarningMessage("Unknown source: "+sourceName);
			}
		}

		//-------------------------------------
		// Set Description
		result.setHTMLDescription(description);

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocompleteAddSources(result, helper, filter) {

		const sourceMap = CFWQueryCommandSource.getCachedSources();

		let list = new AutocompleteList();
		result.addList(list);
		let i = 0;
		for(const currentName of sourceMap.keySet()) {

			if(filter != null && !currentName.includes(filter)) {
				continue;
			}

			const source = sourceMap.get(currentName);

			list.addItem(
				helper.createAutocompleteItem(
					((filter == null) ? "" : filter)
				  , currentName+" "
				  , currentName
				  , source.descriptionShort()
				)
			);

			i++;

			if((i % 10) === 0) {
				list = new AutocompleteList();
				result.addList(list);
			}
			if(i === 50) { break; }
		}
	}


	/***********************************************************************************************
	 * FOR INTERNAL USE ONLY! Used by the abstract class CFWQueryCommand.
	 * If you want to modify the fieldnames, use the fieldname*()-methods provided by CFWQueryCommand.
	 *
	 ***********************************************************************************************/
	getFieldManager() {
		return this.fieldnameManager;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		//------------------------------------------
		// Default Values
		this.fetchLimit = CFW.DB.Config.getConfigAsInt(FeatureQuery.CONFIG_CATEGORY, FeatureQuery.CONFIG_FETCH_LIMIT_DEFAULT);

		//------------------------------------------
		// Get Name
		const namePart = this.parts.get(0);
		const nameValue = namePart.determineValue(null);

		if( nameValue.isNull() || !nameValue.isString()) {
			throw new ParseException(CFWQueryCommandSource.COMMAND_NAME+": expected source name.", -1);
		}

		this.sourceName = nameValue.getAsString().trim();

		//------------------------------------------
		// Get Source
		if(!CFW.Registry.Query.sourceExists(this.sourceName)) {
			throw new ParseException(CFWQueryCommandSource.COMMAND_NAME+": the source does not exist: '"+this.sourceName+"'", -1);
		}

		// cannot be cached!
		this.source = CFW.Registry.Query.createSourceInstance(this.parent, this.sourceName);

		//------------------------------------------
		// Get Parameters
		for(let i = 1; i < this.parts.size(); i++) {

			const currentPart = this.parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				const assignment = currentPart;

				const paramName = assignment.getLeftSideAsString(null);

				if(paramName == null) { continue; }

				//------------------------------------
				// Param Limit
				if((paramName.toLowerCase() === "limit")) {
					const limitValue = assignment.getRightSide().determineValue(null);
					if(limitValue.isInteger()) {
						const newLimit = limitValue.getAsInteger();
						const maxLimit = CFW.DB.Config.getConfigAsInt(FeatureQuery.CONFIG_CATEGORY, FeatureQuery.CONFIG_FETCH_LIMIT_MAX);
						if(newLimit <= maxLimit) {
							this.fetchLimit = newLimit;
						}else {
							throw new ParseException(CFWQueryCommandSource.COMMAND_NAME+":The value chosen for limit exceeds the maximum of "+maxLimit+".", assignment.position());
						}
					}
					continue;
				}

				//------------------------------------
				// Param Each
				if((paramName.toLowerCase() === "each")) {
					const eachValue = assignment.getRightSide().determineValue(null);
					if(eachValue.isJsonArray()) {
						this.paramEach = eachValue.getAsJsonArray();
					}else {
						throw new ParseException(CFWQueryCommandSource.COMMAND_NAME+": The value specified for the each-parameter must be an array.", assignment.position());
					}
					continue;
				}

				//------------------------------------
				// Param Pagination
				if((paramName.toLowerCase() === "pagination")) {
					const paginationValue = assignment.getRightSide().determineValue(null);
					if(paginationValue.isBoolOrBoolString()) {
						this.doPagination = paginationValue.getAsBoolean();
					}else {
						throw new ParseException(CFWQueryCommandSource.COMMAND_NAME+": The value specified for the each-parameter must be a boolean.", assignment.position());
					}
					continue;
				}

				//------------------------------------
				// Param Page Initial
				if((paramName.toLowerCase() === "pageinitial")) {
					this.pageinitalValue = assignment.getRightSide().determineValue(null);
					continue;
				}

				//------------------------------------
				// Param Page
				if((paramName.toLowerCase() === "page")) {
					this.pageValuePart = assignment.getRightSide();
					continue;
				}

				//------------------------------------
				// Param Page End
				if((paramName.toLowerCase() === "pageend")) {
					this.pageEndPart = assignment.getRightSide();
					continue;
				}

				//------------------------------------
				// Param Page Max
				if((paramName.toLowerCase() === "pagemax")) {
					const pagemaxValue = assignment.getRightSide().determineValue(null);
					if(pagemaxValue.isNumberOrNumberString()) {
						this.pagemax = pagemaxValue.getAsInteger();
					}else {
						throw new ParseException(CFWQueryCommandSource.COMMAND_NAME+": The value specified for the each-parameter must be a number.", assignment.position());
					}
					continue;
				}

				//------------------------------------
				// Other params for the chosen source
				this.assignmentsArray.add(assignment);

			}else {
				throw new ParseException(CFWQueryCommandSource.COMMAND_NAME+": Only source name and parameters(key=value) are allowed.", -1);
			}
		}

		//-------------------------------------------------
		// Add listener either to the next Source, the
		// last command or to self.
		// Push fieldnames to context when done
		let commandToListen = this.getNextSourceCommand();

		if(commandToListen == null) {
			commandToListen = this.getLastAction();

			if(commandToListen == null) {
				commandToListen = this;
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	prepareParamsForSource() {

		const parameters = new EnhancedJsonObject();
		for(const assignment of this.assignmentsArray) {
			assignment.assignToJsonObject(parameters);
		}
		const paramsForSource = this.source.getParameters();

		if(!paramsForSource.mapJsonFields(parameters.getWrappedObject(), true, true)) {

			for(const field of paramsForSource.getFields().values()) {
				const invalidMessages = field.getInvalidationMessages();
				if(!invalidMessages.isEmpty()) {
					throw new ParseException(invalidMessages.get(0), -1);
				}
			}

			throw new ParseException("Unknown error for source command '"+this.uniqueNameAndAliases()+"'", -1);
		}

		//------------------------------------------
		// Check User can use parameter values
		if(this.parent.getContext().checkPermissions()) {
			this.source.parametersPermissionCheck(paramsForSource);
		}

		return paramsForSource;
	}

	/***********************************************************************************************
	 * In the Java original the source is read by a separate thread while this method waits for the
	 * records. Here the records are read first, and then handed over to the next command.
	 ***********************************************************************************************/
	*execute(context) {

		//==================================================
		// Read all Records from Previous Commands
		//==================================================
		while( !this.inQueue.isEmpty() ) {

			const item = this.inQueue.poll();
			if(!item.has("_source")) {
				item.addProperty("_source", this.source.uniqueName());
			}

			//------------------------------------------
			// Throw to next queue
			this.outQueue.add(item);
		}

		//==================================================
		// Take over all detected fields
		//==================================================

		// Apply all field modifications of previous source and
		// add the resulting fields to this fieldmanager.
		// Then use this fieldmanager as the one of the context.
		const namesFromContext = this.parent.getContext().getFinalFieldnames();

		this.fieldnameManager.addSourceFieldnames(namesFromContext);

		// Note: experimental, solved some issues but might also messed up.
		this.parent.getContext().setFieldnames(this.fieldnameManager);

		//==================================================
		// Read all records for this Source
		//==================================================
		const localQueue = new LinkedBlockingQueue();
		yield* this.readFromSource(localQueue);

		let item = null;
		while( !localQueue.isEmpty() && this.keepPollingSource() ) {
			this.recordCounter++;
			if(this.recordCounter % 256 === 0 && Steps.isPauseNeeded()) { yield; }

			//------------------------------------------
			// Check Fetch Limit Reached
			if(this.recordCounter > this.fetchLimit) {
				this.parent.getContext().addMessage(MessageType.INFO, CFWQueryCommandSource.MESSAGE_LIMIT_REACHED);
				this.setDone();
				return;
			}

			//------------------------------------------
			// Poll next item
			item = localQueue.poll();

			//------------------------------------------
			//Sample Fieldnames, first 51 and every 256th
			if( this.recordCounter % 256 === 0 || this.recordCounter <= 51 ) {
				this.fieldnameManager.addSourceFieldnames(item.keySet());
			}

			//------------------------------------------
			// Throw to queue of next Command
			this.outQueue.add(item);

		}

		//------------------------------------------
		//Sample Fieldnames from last record
		if(item != null) {
			this.fieldnameManager.addSourceFieldnames(item.keySet());
		}

		this.setDone();

	}

	/***********************************************************************************************
	 * Reads all the records from the source and adds them to the given queue.
	 * If the parameter each is defined, the source is executed once for every value.
	 ***********************************************************************************************/
	*readFromSource(localQueue) {

		try {
			if(this.paramEach == null) {
				yield* this.executeSource(localQueue);
			}else {
				for(const element of this.paramEach) {
					if(this.isEnoughFetched(localQueue)) { break; }

					this.currentEachValue = QueryPartValue.newFromJsonElement(element);
					yield* this.executeSource(localQueue);
				}
			}
		}catch(e) {
			new CFWLog(CFWQueryCommandSource.logger).severe("Error while reading from source '"+this.source.uniqueName()+"': "+e.message, e);
		}
	}

	/***********************************************************************************************
	 * Executes the source, either once or once for every page. The method execute() of a source can be a
	 * generator function to wait for something, see class Steps.
	 ***********************************************************************************************/
	*executeSource(localQueue) {

		const earliestMillis = this.parent.getContext().getEarliestMillis();
		const latestMillis = this.parent.getContext().getLatestMillis();

		//---------------------------------
		// Pagination or No Pagination
		this.currentPageValue = this.pageinitalValue.determineValue(null).getAsString();

		if( !this.doPagination ) {
			const paramsForSource = this.prepareParamsForSource();
			yield* Steps.from(this.source.execute(paramsForSource, localQueue, earliestMillis, latestMillis, this.fetchLimit));
		}else {
			let lastPageReached = false;
			let pageCounter = 0;

			while(!lastPageReached && pageCounter < this.pagemax) {
				const paramsForSource = this.prepareParamsForSource();
				yield* Steps.from(this.source.execute(paramsForSource, localQueue, earliestMillis, latestMillis, this.fetchLimit));

				//-----------------------------
				// Update Current Page
				this.currentPageValue = this.pageValuePart.determineValue(null).getAsString();
				if(this.currentPageValue == null) {
					break; // stop processing
				}

				//-----------------------------
				// Do not load pages which would
				// be discarded anyway
				if(this.isEnoughFetched(localQueue)) { break; }

				//-----------------------------
				// Check Last Page Reached
				lastPageReached = this.pageEndPart.determineValue(null).getAsBoolean();

				pageCounter++;
			}
		}
	}

	/***********************************************************************************************
	 * Returns true if more records than the fetch limit were read, all further records would be
	 * discarded.
	 ***********************************************************************************************/
	isEnoughFetched(localQueue) {
		return localQueue.size() > this.fetchLimit;
	}

	/***********************************************************************************************
	 * Returns true if this command should continue to read from the source.
	 ***********************************************************************************************/
	keepPollingSource() {
		if(this.recordCounter % 512 === 0) { this.parent.checkTimeLimit(); }

		return !this.isInterrupted();
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	terminateAction() {

		//CFWQueryCommandSource nextSource = this.getNextSourceCommand();

	}


}
