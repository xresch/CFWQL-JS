/**************************************************************************************************************
 * The function credentials(): returns an object with the selected credentials.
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
import { CFWCredentials } from "../runtime/cfw/CFWServerData.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryFunctionCredentials extends CFWQueryFunction {


	static FUNCTION_NAME = "credentials";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionCredentials.FUNCTION_NAME;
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
	descriptionSyntax() {
		return CFWQueryFunctionCredentials.FUNCTION_NAME+"(credentialsID)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns an object containing the values of the selected credentials.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			"<ul>"
				+"<li><b>credentialsID:&nbsp;</b>The id, name or object {&quot;id&quot;: 123, ...} to select the credentials.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionCredentials.FUNCTION_NAME+".html");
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


	/*************************************************************************
	 * Override this method to validate if only QueryParts of a certain type
	 * are passed to this method.
	 * For example only allowing literal string values.
	 * This method is responsible to throw a ParseException in case something
	 * is not right.
	 *
	 * @param partsArray the queryParts passed to this function
	 * @param doCheckPermissions toggle if permissions should be checked if
	 * the user has the required permissions to execute the function with the
	 * given parameters.
	 *************************************************************************/
	validateQueryParts(partsArray, doCheckPermissions) {

		//-------------------------------------------------
		// Check Params are a static value and not dynamic
		for(const current of partsArray) {
			if( !(current instanceof QueryPartValue) ) {
				throw new ParseException("function credentials(): For security reasons, parameter must be a static value and cannot be dynamic.", current.position());
			}
		}

		//-------------------------------------------------
		// Check Params are a static value and not dynamic
		if(doCheckPermissions) {

			if(partsArray.size() > 0){
				const first = partsArray.get(0);
				const credsValue = first.determineValue(null);
				const name = credsValue.getAsString();

				//----------------------------------
				// Check Exists
				let credentials = this.fetchCredentialsFromDB(credsValue);

				if(credentials == null) {
					 credentials = new CFWCredentials();
					 this.getContext().addMessageWarning("Credentials '" + credsValue.getAsString() + "' could not be found.");
					 return true;
				}

				if( !CFW.DB.Credentials.hasUserAccessToCredentials(credentials.id()) ){
					throw new ParseException("function credentials(): You do not have permission to use the credentials '"+name+"'.", first.position());
				}


			}
		}

		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	receiveStringParamsLiteral() {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		CFW.DB.Credentials.autocompleteCredentialsForQuery(result, helper, null);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//-----------------------------------
		// Check Has Params
		if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}

		//-----------------------------------
		// Get Credentials
		const credsValue = parameters.get(0);

		if(credsValue.isNullOrEmptyString()) {
			 return QueryPartValue.newNull();
		}

		let credentials = this.fetchCredentialsFromDB(credsValue);

		//-----------------------------------
		// Fetch & Create Result

		if(credentials == null) {
			 credentials = new CFWCredentials();
			 this.getContext().addMessageWarning("Credentials '" + credsValue.getAsString() + "' could not be found.");
		}

		return QueryPartValue.newFromJsonElement(
					credentials.createJsonObject()
				);

	}

	/***********************************************************************************************
	 * Get the credentials by name, by ID or with an object like { id: 42 }. They are provided by the
	 * hook "credentials", see CFWServerData.
	 ***********************************************************************************************/
	fetchCredentialsFromDB(credsValue) {
		let credentials = null;

		if(credsValue.isString()) {
			const credsName = credsValue.getAsString();
			credentials = CFW.DB.Credentials.selectFirstByName(credsName);
		}else if(credsValue.isInteger()) {
			const credsID = credsValue.getAsInteger();
			credentials = CFW.DB.Credentials.selectByID(credsID);
		}else if(credsValue.isJsonObject()) {
			const credsObject = credsValue.getAsJsonObject();
			if(credsObject.has("id")) {
				const credsID = credsObject.get("id").getAsInt();
				credentials = CFW.DB.Credentials.selectByID(credsID);
			}
		}

		return credentials;
	}

}
