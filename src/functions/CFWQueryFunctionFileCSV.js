/**************************************************************************************************************
 * The function fileCSV(): returns the content of a CSV file, provided by the website.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionFileCSV extends CFWQueryFunction {


	static FUNCTION_NAME = "fileCSV";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionFileCSV.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		tags.add(_CFWQueryCommon.TAG_FILE);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionFileCSV.FUNCTION_NAME+"(fileID, separator)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the contents of a CSV file stored in the file manager.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>fileID:&nbsp;</b>The id of the file, either an integer or object including field 'id'.</li>"
			  +"<li><b>separator:&nbsp;</b>The separator used in the CSV file. (default: ',')</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionFileCSV.FUNCTION_NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	supportsAggregation() {
		return false;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {
		// not supported
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		CFW.DB.StoredFile.autocompleteFileForQuery(result, helper, null);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return null if there is no parameter
		if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}

		//------------------------------------
		// Get File ID

		const fileID = _CFWQueryCommon.getIDFromValue(parameters.get(0));

		if(fileID == null) {
			CFW.Messages.addWarningMessage("function "+CFWQueryFunctionFileCSV.FUNCTION_NAME+": The ID "+fileID+" could not be resolved to an integer.");
			return QueryPartValue.newNull();
		}

		//------------------------------------
		// Get separator
		// Java uses "" what causes an exception,
		// the documentation says it is ','
		let separator =  ",";
		if(parameters.size() >= 2) {
			separator = parameters.get(1).getAsString();
		}

		//------------------------------------
		// Get File from DB
		const file = CFW.DB.StoredFile.selectByID(fileID);

		if(file == null) {
			CFW.Messages.addWarningMessage("function "+CFWQueryFunctionFileCSV.FUNCTION_NAME+": The file with ID "+fileID+" could not be found.");
			return QueryPartValue.newNull();
		}

		//------------------------------------
		// Read as JSON
		const csvString = CFW.DB.StoredFile.retrieveDataAsString(file);

		const array = CFW.CSV.toJsonArray(
				  csvString
				, separator
				, false
				, true
			);

		return QueryPartValue.newFromJsonElement( array );

	}
}
