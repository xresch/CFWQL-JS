/**************************************************************************************************************
 * Class contains common functions used over multiple classes.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandFormatField } from "../commands/CFWQueryCommandFormatField.js";
import { EnhancedJsonObject } from "./EnhancedJsonObject.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartGroup } from "../parse/QueryPartGroup.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonArray } from "../runtime/gson/Gson.js";
import { JavaBoolean } from "../runtime/java/JavaNumbers.js";

export class _CFWQueryCommon {

	// All tags of commands and functions. The constant TAGS of a component contains them as text, as this
	// class might not be loaded yet when the component is created.
	static TAG_ANALYTICS = "analytics";
	static TAG_AGGREGATION = "aggregation";
	static TAG_ARRAYS = "arrays";
	static TAG_CODING = "coding";
	static TAG_FORMAT = "format";
	static TAG_FILE = "file";
	static TAG_FILTER = "filter";
	static TAG_GENERAL = "general";
	static TAG_MATH = "math";
	static TAG_OBJECTS = "objects";
	static TAG_STATS = "statistics";
	static TAG_STRINGS = "strings";
	static TAG_TIME = "time";


	/***********************************************************************************************
	 * Used for sorting fields
	 ***********************************************************************************************/
	static compareByFieldname(o1, o2, fieldname, reverseNulls) {
		let compareResult;
		const nullsSmaller = (reverseNulls) ? 1 : -1;
		const nullsBigger = (reverseNulls) ? -1 : 1;

		const value1 = QueryPartValue.newFromJsonElement(o1.get(fieldname));
		const value2 = QueryPartValue.newFromJsonElement(o2.get(fieldname));

		if(value1.isNumberOrNumberString() && value2.isNumberOrNumberString()) {
			compareResult = value1.getAsBigDecimal().compareTo(value2.getAsBigDecimal());
		}else if(value1.isBoolOrBoolString() && value2.isBoolOrBoolString()) {
			compareResult = JavaBoolean.compare(value1.getAsBoolean(), value2.getAsBoolean());
		}else{
			if(value1.isNull()) {
				if(value2.isNull()) { compareResult = 0; }
				else				{ compareResult = nullsSmaller; }
			}else if(value2.isNull()) {
				 compareResult = nullsBigger;
			}else {
				compareResult = CFW.Text.compareStringsAlphanum(value1.getAsString(), value2.getAsString());
			}
		}
		return compareResult;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	static getFilterOperatorDescipriontHTML() {
		return "<li><b>fieldname:&nbsp;</b>The name of the field to evaluate the value against.</li>"
			  +"<li><b>value:&nbsp;</b>The value to check.</li>"
			  +"<li><b>operator:&nbsp;</b>The operator, any of:"
				  +"<ul>"
				  + "	<li><b>'==':&nbsp;</b> Checks if the values are equal.</li>"
				  + "	<li><b>'!=':&nbsp;</b> Checks if the values are not equal.</li>"
				  + "	<li><b>'~=':&nbsp;</b> Checks if the field matches a regular expression.</li>"
				  + "	<li><b>'&lt;=':&nbsp;</b> Checks if the field value is smaller or equals.</li>"
				  + "	<li><b>'&gt;=':&nbsp;</b> Checks if the field value is greater or equals.</li>"
				  + "	<li><b>'&lt;':&nbsp;</b>  Checks if the field value is smaller.</li>"
				  + "	<li><b>'&gt;':&nbsp;</b>  Checks if the field value is greater.</li>"
				  + "	<li><b>AND:&nbsp;</b> Used to combine two or more conditions. Condition matches only if both sides are true.</li>"
				  + "	<li><b>OR:&nbsp;</b>  Used to combine two or more conditions. Condition matches if either side is true.</li>"
				  + "	<li><b>NOT:&nbsp;</b> Used to invert a condition. Condition matches only if the right side is false.</li>"
				  + "</ul>"
			  + "</li>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	static createFilterEvaluatiooGroup(parser, parts, CommandName, evaluationGroup) {


		//------------------------------------------
		// Get Parameters

		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			// BinaryExpressions, Groups and Booleans
			if(QueryPartGroup.partEvaluatesToBoolean(currentPart)) {
				evaluationGroup.add(currentPart);

			}else if(currentPart instanceof QueryPartArray) {

				_CFWQueryCommon.createFilterEvaluatiooGroup(
						parser
						, (currentPart).getAsParts()
						, CommandName
						, evaluationGroup
					);

			}else if(currentPart instanceof QueryPartAssignment) {
				parser.throwParseException(CommandName+": Single equal '=' is not supported. Please use '==' instead.", currentPart);
			}else {
				parser.throwParseException(CommandName+": Only binary expressions allowed.", currentPart);
			}
		}

	}

	/******************************************************************
	 * Retrieves an ID from a QueryPartValue. Either by reading a
	 * number value as an integer, or reading the ID field from
	 * an object value.
	 *
	 * @return id or null of not found
	 ******************************************************************/
	static getIDFromValue(fileValue) {

		let id = null;

		//-----------------------------
		// As Null
		if(fileValue == null || fileValue.isNull() ) 	{
			return null;
		}

		//-----------------------------
		// As Number
		if(fileValue.isNumberOrNumberString()) 	{
			id = fileValue.getAsInteger();
		}

		//-----------------------------
		// As Object
		else if(fileValue.isJsonObject()) {

			const settingsObject = fileValue.getAsJsonObject();

			if(settingsObject.get("id") != null) {
				id = settingsObject.get("id").getAsInt();
			}
		}

		//-----------------------------
		// As Json Object String
		else if(fileValue.isString()) {
			const fileString = fileValue.getAsString();

			if(fileString.startsWith("{")) {
				const settingsObject = CFW.JSON.fromJson(fileString).getAsJsonObject();

				if(settingsObject.get("id") != null) {
					id = settingsObject.get("id").getAsInt();
				}
			}
		}

		//-----------------------------
		// Return value or null
		return id;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	static createHTTPResponseExceptionResult(context, outQueue, response, e) {

		let exceptionObject = new EnhancedJsonObject();
		exceptionObject.addProperty("Key", "Exception" );
		exceptionObject.addProperty("Value", CFW.Text.stacktraceToString(e) );
		outQueue.add( exceptionObject );

		exceptionObject = new EnhancedJsonObject();
		exceptionObject.addProperty("Key", "Status" );
		exceptionObject.addProperty("Value", response.getStatus() );
		outQueue.add( exceptionObject );
		exceptionObject = new EnhancedJsonObject();
		exceptionObject.addProperty("Key", "HTTPHeaders" );
		exceptionObject.add("Value", CFW.JSON.objectToJsonElement(response.getHeaders()) );
		outQueue.add( exceptionObject );

		exceptionObject = new EnhancedJsonObject();
		exceptionObject.addProperty("Key", "ResponseBody" );
		exceptionObject.addProperty("Value", response.getResponseBody() );
		outQueue.add( exceptionObject );

		//-------------------------
		// Value Formatter
		const listFormatterParams = new JsonArray();
		listFormatterParams.add("list");
		listFormatterParams.add("none");
		listFormatterParams.add("0px");
		listFormatterParams.add(true);
		const listFormatter = QueryPartValue.newJson(listFormatterParams);
		CFWQueryCommandFormatField.addFormatter(context, "Value", listFormatter);
	}

}
