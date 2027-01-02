/**************************************************************************************************************
 * The source json: reads the records from a text with JSON data.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQuerySource } from "../core/CFWQuerySource.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWField, CFWObject, FormFieldType, NotNullOrEmptyValidator } from "../runtime/cfw/CFWObject.js";
import { JsonTimerangeChecker } from "../runtime/ported/JsonTimerangeChecker.js";

export class CFWQuerySourceJson extends CFWQuerySource {

	static FIELDNAME_DATA = "data";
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
		return "json";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionShort() {
		return "Takes a json string as an input.";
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
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".sources", "source_json.html");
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
					CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceJson.FIELDNAME_DATA)
						.setDescription("The JSON string that should be parsed. Either an array of JSON Objects or a single JSON Object.")
						.addValidator(new NotNullOrEmptyValidator())
						.disableSanitization()
				)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceJson.FIELDNAME_TIMEFIELD)
							.setDescription("The field of the json object that contains the time")
					)

				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceJson.FIELDNAME_TIMEFORMAT)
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

		const data = parameters.getField(CFWQuerySourceJson.FIELDNAME_DATA).getValue();
		const timefield = parameters.getField(CFWQuerySourceJson.FIELDNAME_TIMEFIELD).getValue();
		const timeformat = parameters.getField(CFWQuerySourceJson.FIELDNAME_TIMEFORMAT).getValue();


		const timerangeChecker =
				new JsonTimerangeChecker(timefield, timeformat, earliestMillis, latestMillis)
					.epochAsNewField("_epoch");

		const element = CFW.JSON.fromJson(data);

		if(element.isJsonObject()) {

			if(timefield != null && !timerangeChecker.isInTimerange(element.getAsJsonObject(), false)) {
				return;
			}

			outQueue.add( new EnhancedJsonObject(element.getAsJsonObject()) );
			return;
		}

		if(element.isJsonArray()) {
			let recordCounter = 0;
			for(const current of element.getAsJsonArray()) {
				if(current.isJsonObject()) {

					if( this.isLimitReached(limit, recordCounter)) { break; }

					if(timefield != null && !timerangeChecker.isInTimerange(current.getAsJsonObject(), false)) {
						continue;
					}

					outQueue.add( new EnhancedJsonObject(current.getAsJsonObject()) );
					recordCounter++;
				}

			}
		}

	}

}
