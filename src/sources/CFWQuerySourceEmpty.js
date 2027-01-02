/**************************************************************************************************************
 * The source empty: creates empty records.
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
import { CFWField, CFWObject, FormFieldType } from "../runtime/cfw/CFWObject.js";

export class CFWQuerySourceEmpty extends CFWQuerySource {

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
		return "empty";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionShort() {
		return "Creates empty records.";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionTime() {
		return "Not applicable";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".sources", "source_empty.html");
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
				CFWField.newInteger(FormFieldType.NUMBER, "records")
					.setDescription("Number of records to generate. (Default: 1)")
					.setValue(1)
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

		const records = Math.trunc(parameters.getField("records").getValue());


		for(let i = 0; i < records; i++) {

			const empty = new EnhancedJsonObject();
			outQueue.add(empty);

			if( this.isLimitReached(limit, i)) { break; }
		}


	}

}
