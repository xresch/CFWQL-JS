import { CFWQuerySource } from "../core/CFWQuerySource.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWField, CFWObject, FormFieldType } from "../runtime/cfw/CFWObject.js";
import { JsonTimerangeChecker } from "../runtime/ported/JsonTimerangeChecker.js";

/**************************************************************************************************************
 * Uses the JavaScript data that was passed to the query with the method data():
 *
 *   new CFWQuery("| source direct | filter VALUE > 20").data([ {"NAME": "Juno", "VALUE": 29} ]).execute()
 *
 * This source only exists in JavaScript. It works like the source json, but does not have to parse a string.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWQuerySourceDirect extends CFWQuerySource {

	static FIELDNAME_TIMEFIELD = "timefield";
	static FIELDNAME_TIMEFORMAT = "timeformat";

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
		return "Uses the JavaScript objects that have been passed to the query.";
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
	 *
	 ******************************************************************/
	getParameters() {
		return new CFWObject()
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceDirect.FIELDNAME_TIMEFIELD)
							.setDescription("The field of the object that contains the time")
					)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceDirect.FIELDNAME_TIMEFORMAT)
							.setDescription("The format of the time in the time field. (Default: 'epoch').")
							.setValue("epoch")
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

		const data = CFW.Context.Request.getDirectData();
		if(data == null) {
			this.getParent().getContext().addMessageWarning("source direct: There is no data. Use the method .data(...) of CFWQuery to pass an array or an object.");
			return;
		}

		const timefield = parameters.getField(CFWQuerySourceDirect.FIELDNAME_TIMEFIELD).getValue();
		const timeformat = parameters.getField(CFWQuerySourceDirect.FIELDNAME_TIMEFORMAT).getValue();

		const timerangeChecker =
				new JsonTimerangeChecker(timefield, timeformat, earliestMillis, latestMillis)
					.epochAsNewField("_epoch");

		//------------------------------------
		// A single object is one record
		const elements = data.isJsonArray() ? data.getAsJsonArray() : [data];

		let recordCounter = 0;
		let ignoredCounter = 0;
		for(const current of elements) {

			if(!current.isJsonObject()) { ignoredCounter++; continue; }
			if(this.isLimitReached(limit, recordCounter)) { break; }

			// copy, as the source can be used multiple times and commands change the records
			const record = current.deepCopy();
			if(timefield != null && !timerangeChecker.isInTimerange(record, false)) { continue; }

			outQueue.add( new EnhancedJsonObject(record) );
			recordCounter++;
		}

		if(ignoredCounter > 0) {
			this.getParent().getContext().addMessageWarning("source direct: "+ignoredCounter+" value(s) have been ignored, because only objects can be used as records.");
		}
	}

}
