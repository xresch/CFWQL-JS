/**************************************************************************************************************
 * Uses the data that was passed to the query with the method data(), either JavaScript objects or a text:
 *
 *   new CFWQuery("| source direct | filter VALUE > 20").data([ {"NAME": "Juno", "VALUE": 29} ]).execute()
 *   new CFWQuery("| source direct as=csv").data("NAME,VALUE\nJuno,29").execute()
 *
 * This source only exists in JavaScript. A text is parsed the same way as the response of the source web.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQuerySource } from "../core/CFWQuerySource.js";
import { CFWQueryStringParserType, _CFWQueryCommonStringParser } from "../core/_CFWQueryCommonStringParser.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { InputTypeDetector } from "../core/InputTypeDetector.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWField, CFWObject, FormFieldType, NotNullOrEmptyValidator } from "../runtime/cfw/CFWObject.js";
import { Strings } from "../runtime/java/JavaUtils.js";
import { JsonTimerangeChecker } from "../runtime/ported/JsonTimerangeChecker.js";

export class CFWQuerySourceDirect extends CFWQuerySource {

	static FIELDNAME_AS = "as";
	static FIELDNAME_TIMEFIELD = "timefield";
	static FIELDNAME_TIMEFORMAT = "timeformat";
	static FIELDNAME_CSVSEPARATOR = "csvSeparator";

	/** Option for the parameter as: determine the type of the text. */
	static AS_AUTO = "auto";

	/******************************************************************
	 *
	 ******************************************************************/
	constructor(parent) {
		super(parent);
	}

	/******************************************************************
	 *
	 ******************************************************************/
	uniqueName() {
		return "direct";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionShort() {
		return "Uses the JavaScript objects or the text that have been passed to the query.";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionTime() {
		return "Use the parameters timefield and timeformat to specify the time filtering.(Default: no filtering by time)";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".sources", "source_direct.html");
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionRequiredPermission() {
		return "None";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	hasPermission(user) {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// do nothing
	}

	/******************************************************************
	 * Returns a sorted set with all options for the parameter as.
	 ******************************************************************/
	static getAsOptions() {
		const options = CFWQueryStringParserType.getNames();
		options.add(CFWQuerySourceDirect.AS_AUTO);
		return options;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	getParameters() {
		return new CFWObject()
				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceDirect.FIELDNAME_AS)
							.setDescription("(Optional)Define how a text should be parsed, options: "
												+CFW.JSON.toJSON( CFWQuerySourceDirect.getAsOptions() )
												+" (Default: 'auto').")
							.addValidator(new NotNullOrEmptyValidator())
							.disableSanitization()
							.setValue(CFWQuerySourceDirect.AS_AUTO)
					)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceDirect.FIELDNAME_TIMEFIELD)
							.setDescription("The field of the object that contains the time")
					)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceDirect.FIELDNAME_TIMEFORMAT)
							.setDescription("The format of the time in the time field. (Default: 'epoch').")
							.setValue("epoch")
					)
				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceDirect.FIELDNAME_CSVSEPARATOR)
							.setDescription("(Optional)The separator used in case a text is parsed as CSV. (Default: ',').")
							.disableSanitization()
							.setValue(",")
					)
			;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	parametersPermissionCheck(parameters) {
		//do nothing
	}

	/******************************************************************
	 *
	 ******************************************************************/
	execute(parameters, outQueue, earliestMillis, latestMillis, limit) {

		const context = this.getParent().getContext();

		//------------------------------------
		// Get As
		let parseAs = parameters.getField(CFWQuerySourceDirect.FIELDNAME_AS).getValue();
		if(Strings.isNullOrEmpty(parseAs)) { parseAs = CFWQuerySourceDirect.AS_AUTO; }
		parseAs = parseAs.trim().toLowerCase();

		const options = CFWQuerySourceDirect.getAsOptions();
		if(!options.contains(parseAs)) {
			context.addMessageError("source direct: value as='"+parseAs+"' is not supported. Available options: "+CFW.JSON.toJSON(options));
			return;
		}

		//------------------------------------
		// Get Data
		const data = CFW.Context.Request.getDirectData();
		const isText = (data != null && data.isJsonPrimitive() && data.isString());

		if(data == null || (isText && Strings.isBlank(data.getAsString())) ) {
			context.addMessageWarning("source direct: There is no data. Use the method .data(...) of CFWQuery to pass an array, an object or a text.");
			return;
		}

		//------------------------------------
		// Get Elements
		let elements;
		if(isText) {
			const csvSeparator = parameters.getField(CFWQuerySourceDirect.FIELDNAME_CSVSEPARATOR).getValue();
			elements = this.parseText(data.getAsString(), parseAs, csvSeparator);
		}else {
			if(![CFWQuerySourceDirect.AS_AUTO, "json", "jsonlines"].includes(parseAs)) {
				context.addMessageInfo("source direct: as='"+parseAs+"' has been ignored, because the data is not a text. JavaScript objects and arrays are used as they are.");
			}
			elements = CFWQuerySourceDirect.toElements(data);
		}

		//------------------------------------
		// Create Records
		const timefield = parameters.getField(CFWQuerySourceDirect.FIELDNAME_TIMEFIELD).getValue();
		const timeformat = parameters.getField(CFWQuerySourceDirect.FIELDNAME_TIMEFORMAT).getValue();

		const timerangeChecker =
				new JsonTimerangeChecker(timefield, timeformat, earliestMillis, latestMillis)
					.epochAsNewField("_epoch");

		let recordCounter = 0;
		let ignoredCounter = 0;
		for(const current of elements) {

			if(!current.isJsonObject()) { ignoredCounter++; continue; }
			if(this.isLimitReached(limit, recordCounter)) { break; }

			// copy, as the source can be used multiple times and commands change the records
			const record = isText ? current : current.deepCopy();
			if(timefield != null && !timerangeChecker.isInTimerange(record, false)) { continue; }

			outQueue.add( new EnhancedJsonObject(record) );
			recordCounter++;
		}

		if(ignoredCounter > 0) {
			context.addMessageWarning("source direct: "+ignoredCounter+" value(s) have been ignored, because only objects can be used as records.");
		}
	}

	/******************************************************************
	 * A single object is one record.
	 ******************************************************************/
	static toElements(data) {
		return data.isJsonArray() ? data.getAsJsonArray() : [data];
	}

	/******************************************************************
	 * Parses the text and returns the elements for the records.
	 * Adds a message if the text can't be parsed.
	 ******************************************************************/
	parseText(text, parseAs, csvSeparator) {

		const context = this.getParent().getContext();

		// files can start with a byte order mark, it does not belong to the text
		text = text.replace(/^\uFEFF/, "");

		//------------------------------------
		// Determine Type
		let type;
		if(parseAs === CFWQuerySourceDirect.AS_AUTO) {
			type = InputTypeDetector.detect(text, csvSeparator);
			if(type == null) {
				type = CFWQueryStringParserType.plain;
				context.addMessageWarning("source direct: The format of the data could not be determined (JSON, CSV or XML), it has been parsed as 'plain'.");
				context.addMessageInfo("source direct: Set the parameter 'as' to define how the data should be parsed, for example: | source direct as=lines. Available options: "
										+CFW.JSON.toJSON( CFWQuerySourceDirect.getAsOptions() ));
			}
		}else {
			type = CFWQueryStringParserType.valueOf(parseAs);
		}

		//------------------------------------
		// Parse
		try {
			// not done with parse(), to be able to tell how many values have been ignored
			if(type === CFWQueryStringParserType.json) {
				return CFWQuerySourceDirect.toElements(CFW.JSON.fromJson(text));
			}

			// the parser would keep the \r of line breaks from Windows
			if(type === CFWQueryStringParserType.lines) { text = text.replaceAll("\r\n", "\n"); }

			return [..._CFWQueryCommonStringParser.parse(type, text, csvSeparator)].map(record => record.getWrappedObject());

		}catch(e) {
			context.addMessageError("source direct: The data could not be parsed as '"+type.name()+"': "+e.message);
			return [];
		}
	}

}
