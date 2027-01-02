/**************************************************************************************************************
 * The source text: splits a text into records.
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
import { JavaRegex, Pattern } from "../runtime/java/JavaRegex.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQuerySourceText extends CFWQuerySource {

	static FIELDNAME_TEXT = "text";
	static FIELDNAME_SEPARATOR = "separator";
	static FIELDNAME_COUNT = "count";
	static FIELDNAME_EMPTY = "empty";

	/** Only in JavaScript: second name for the parameter text, so that it is the same as for csv and json. */
	static FIELDNAME_DATA = "data";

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
		return "text";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionShort() {
		return "Takes a plain txt input and splits it up in records.";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionTime() {
		return "Not applicable.";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".sources", "source_text.html");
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
					CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceText.FIELDNAME_TEXT)
						.setDescription("The text that should be splitted into records.")
						.addValidator(new NotNullOrEmptyValidator())
						.disableSanitization()
				)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceText.FIELDNAME_SEPARATOR)
							.setDescription("The separator used for splitting the text, uses regular expressions. (Default: newline)")
							.setValue("\n")
							.disableSanitization()
					)

				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceText.FIELDNAME_COUNT)
							.setDescription("(Optional) A regular expressions who's number of matches should be counted in each record.")
							.setValue(null)
					)
				.addField(
						CFWField.newBoolean(FormFieldType.TEXTAREA, CFWQuerySourceText.FIELDNAME_EMPTY)
						.setDescription("Include empty records in the results.(Default: false)")
						.setValue(false)
						)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceText.FIELDNAME_DATA)
							.setDescription("Same as the parameter 'text', ignored if 'text' is defined.")
							.disableSanitization()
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

		const text = parameters.getField(CFWQuerySourceText.FIELDNAME_TEXT).getValue()
						?? parameters.getField(CFWQuerySourceText.FIELDNAME_DATA).getValue();
		const separator = parameters.getField(CFWQuerySourceText.FIELDNAME_SEPARATOR).getValue();
		const countThis = parameters.getField(CFWQuerySourceText.FIELDNAME_COUNT).getValue();
		const includeEmpty = parameters.getField(CFWQuerySourceText.FIELDNAME_EMPTY).getValue();

		//-------------------------------
		// Handle Text Empty
		if(Strings.isNullOrEmpty(text)) {
			return;
		}

		//-------------------------------
		// Handle Separator Empty
		if(Strings.isNullOrEmpty(separator)) {
			const object = new EnhancedJsonObject();
			object.addProperty("text", text);
			outQueue.add(object);
			return;
		}

		//-------------------------------
		// Handle Text & Separator
		const splittedString = JavaRegex.split(text, separator);
		const hasCount = (countThis != null);
		const regex = (hasCount) ? Pattern.compile(countThis) : null;

		for(const part of splittedString) {
			if(!includeEmpty && Strings.isNullOrEmpty(part.trim())) {
				continue;
			}
			const object = new EnhancedJsonObject();
			object.addProperty("part", part);
			if(hasCount) {
				const matcher = regex.matcher(part);
				let count = 0;
				while(matcher.find()) { count++; }
				object.addProperty("count", count);
			}
			outQueue.add(object);
		}

	}

}
