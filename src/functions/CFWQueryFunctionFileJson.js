/**************************************************************************************************************
 * The function fileJson(): returns the content of a JSON file, provided by the website.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";

export class CFWQueryFunctionFileJson extends CFWQueryFunction {


	static FUNCTION_NAME = "fileJson";
	static TAGS = ["coding", "file"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionFileJson.FUNCTION_NAME+"(fileID)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the contents of a JSON file stored in the file manager.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>fileID:&nbsp;</b>The id of the file, either an integer or object including field 'id'.</li>"
			  +"</ul>"
			;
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
			CFW.Messages.addWarningMessage("function "+CFWQueryFunctionFileJson.FUNCTION_NAME+": The ID "+fileID+" could not be resolved to an integer.");
			return QueryPartValue.newNull();
		}

		//------------------------------------
		// Get File from DB
		const file = CFW.DB.StoredFile.selectByID(fileID);

		if(file == null) {
			CFW.Messages.addWarningMessage("function "+CFWQueryFunctionFileJson.FUNCTION_NAME+": The file with ID "+fileID+" could not be found.");
			return QueryPartValue.newNull();
		}

		//------------------------------------
		// Read as JSON
		const dataString = CFW.DB.StoredFile.retrieveDataAsString(file);

		return QueryPartValue.newFromJsonElement( CFW.JSON.fromJson(dataString) );

	}
}
