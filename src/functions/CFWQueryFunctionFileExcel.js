/**************************************************************************************************************
 * The function fileExcel(): returns the content of an Excel file, provided by the website.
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
import { IOException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryFunctionFileExcel extends CFWQueryFunction {


	static FUNCTION_NAME = "fileExcel";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionFileExcel.FUNCTION_NAME;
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
		return CFWQueryFunctionFileExcel.FUNCTION_NAME+"(fileID, sheetName, header)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the contents of a Excel file stored in the file manager.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>fileID:&nbsp;</b>The id of the file, either an integer or object including field 'id'.</li>"
			  +"<li><b>sheetName:&nbsp;</b>(Optional) The name of the Excel sheet that should be read. (default: first sheet in the excel file)</li>"
			  +"<li><b>header:&nbsp;</b>(Optional) Toggle if the first row in the sheet is table a header. (default: true)</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionFileExcel.FUNCTION_NAME+".html");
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
			CFW.Messages.addWarningMessage("function "+CFWQueryFunctionFileExcel.FUNCTION_NAME+": The ID "+fileID+" could not be resolved to an integer.");
			return QueryPartValue.newNull();
		}

		//------------------------------------
		// Get sheetName
		let sheetName =  null;
		if(parameters.size() >= 2) {
			sheetName = parameters.get(1).getAsString();
		}

		//------------------------------------
		// Get header
		let header = true;
		if(parameters.size() >= 3) {

			header = parameters.get(2).getAsBoolean();
		}

		//------------------------------------
		// Get File from DB
		const file = CFW.DB.StoredFile.selectByID(fileID);

		if(file == null) {
			CFW.Messages.addWarningMessage("function "+CFWQueryFunctionFileExcel.FUNCTION_NAME+": The file with ID "+fileID+" could not be found.");
			return QueryPartValue.newNull();
		}

		//----------------------------
		// Excel
		const excelData = CFW.DB.StoredFile.retrieveDataStreamObject(file);

		try {
			const array = CFW.Excel.readExcelSheetAsJsonArray(excelData, sheetName, header);
			return QueryPartValue.newFromJsonElement( array );
		}catch(e) {
			if(e instanceof IOException) {
				CFW.Messages.addErrorMessage("Error while reading Excel file: "+e.message);
			}else {
				throw e;
			}
		}

		return QueryPartValue.newNull();

	}
}
