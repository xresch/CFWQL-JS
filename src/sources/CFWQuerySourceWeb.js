/**************************************************************************************************************
 * The source web: loads the records from a web server.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQuerySource } from "../core/CFWQuerySource.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { CFWQueryStringParserType, _CFWQueryCommonStringParser } from "../core/_CFWQueryCommonStringParser.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { FeatureWebExtensions } from "../core/FeatureWebExtensions.js";
import { CFWHttpAuthMethod } from "../runtime/cfw/CFWHttp.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWField, CFWObject, CustomValidator, FormFieldType, NotNullOrEmptyValidator } from "../runtime/cfw/CFWObject.js";
import { HashMap } from "../runtime/java/JavaCollections.js";
import { Strings } from "../runtime/java/JavaUtils.js";
import { JsonTimerangeChecker } from "../runtime/ported/JsonTimerangeChecker.js";

export class CFWQuerySourceWeb extends CFWQuerySource {

	static PARAM_METHOD = "method";
	static PARAM_URL = "url";
	static PARAM_HEADERS = "headers";
	static PARAM_BODY = "body";
	static PARAM_AUTH = "auth";
	static PARAM_USERNAME = "username";
	static PARAM_PASSWORD = "password";
	static PARAM_AS = "as";

	static PARAM_TIMEFIELD = "timefield";
	static PARAM_TIMEFORMAT = "timeformat";

	static PARAM_CSVSEPARATOR = "csvSeparator";


	lastHTTPResponse = null;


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
		return "web";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionShort() {
		return "Takes http parameters as input and loads data from a Web API.";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionTime() {
		return "Use earliest() and latest() functions to add time filtering to your HTTP-requests. For type=json: You can use the parameters timefield and timeformat to specify the time filtering.(Default: no filtering by time)";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionHTML() {

		//------------------------------------
		// Fetch resource and replace
		const asOptionList = CFWQueryStringParserType.getDescriptionHTMLList();

		return CFW.Files.readPackageResource(
					FeatureWebExtensions.PACKAGE_RESOURCES
					, "source_web.html"
				).replaceAll("{asOptionPlaceholder}", () => asOptionList)
				;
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
		return CFW.Context.Request.hasPermission(FeatureWebExtensions.PERMISSION_WEB_EXTENSIONS);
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
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_URL)
							.setDescription("The JSON string that should be parsed. Either an array of JSON Objects or a single JSON Object.")
							.addValidator(new NotNullOrEmptyValidator())
							.disableSanitization()
					)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_METHOD)
							.setDescription("(Optional)The HTTP method used for the request. Either GET(default) or POST.")
							.setValue("GET")
							.addValidator(new (class extends CustomValidator {

								validate(value) {

									if (value == null) {
										this.setInvalidMessage("Method cannot be null.");
										return false;
									}

									const valueString = value.toString().trim().toUpperCase();
									if(Strings.isNullOrEmpty(valueString)) {
										this.setInvalidMessage("Method cannot be empty.");
										return false;
									}


									if( !(valueString === "GET") && !(valueString === "POST") ) {
										this.setInvalidMessage("Method must be either GET or POST.");
										return false;
									}

									return true;
								}

							})())
					)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_HEADERS)
							.setDescription("(Optional)The HTTP headers for the request.")
							.addValidator(new NotNullOrEmptyValidator())
							.disableSanitization()
					)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceWeb.PARAM_BODY)
								.setDescription("(Optional)The body contents of the request. Setting the header 'Content-Type' might be needed(e.g. 'application/json; charset=UTF-8').")
								.disableSanitization()
						)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_AUTH)
								.setDescription("(Optional)The authentication method used, a browser only supports 'basic' (Default: basic)")
								.addValidator(new NotNullOrEmptyValidator())
								.disableSanitization()
						)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_USERNAME)
								.setDescription("(Optional)The username for Basic Authentication.")
								.addValidator(new NotNullOrEmptyValidator())
								.disableSanitization()
						)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_PASSWORD)
								.setDescription("(Optional)The password for Basic Authentication.")
								.addValidator(new NotNullOrEmptyValidator())
								.disableSanitization()
						)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_AS)
						.setDescription("(Optional)Define how the response should be parsed, options: "
								 					+CFW.JSON.toJSON( CFWQueryStringParserType.getNames()))
						.addValidator(new NotNullOrEmptyValidator())
						.disableSanitization()
						)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_TIMEFIELD)
							.setDescription("(Optional)The field of the response that contains the time when using as=json.")
					)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_TIMEFORMAT)
							.setDescription("(Optional)The format of the time in the time field when using as=json. (Default: 'epoch').")
							.setValue("epoch")
					)

				.addField(
						CFWField.newString(FormFieldType.TEXT, CFWQuerySourceWeb.PARAM_CSVSEPARATOR)
						.setDescription("(Optional)The separator used in case the response is parsed as CSV. (Default: ',').")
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
	getLastHTTPResponse() {
		return this.lastHTTPResponse;
	}


	/******************************************************************
	 *
	 ******************************************************************/
	*execute(parameters, outQueue, earliestMillis, latestMillis, limit) {

		//------------------------------------
		// Get As
		let parseAs = parameters.getField(CFWQuerySourceWeb.PARAM_AS).getValue();
		if(Strings.isNullOrEmpty(parseAs)) { parseAs = "json"; };
		parseAs = parseAs.trim().toLowerCase();

		if( !CFWQueryStringParserType.has(parseAs) ){
			this.getParent().getContext().addMessageError("source web: value as='"+parseAs+"' is not supported."
														 +" Available options: "
														 +CFW.JSON.toJSON( CFWQueryStringParserType.getNames()) );
			return;
		}

		const type = CFWQueryStringParserType.valueOf(parseAs);


		//------------------------------------
		// Get Method
		const method = parameters.getField(CFWQuerySourceWeb.PARAM_METHOD).getValue();

		//------------------------------------
		// Get URL
		let url = parameters.getField(CFWQuerySourceWeb.PARAM_URL).getValue();
		// URLs relative to the current page stay as they are, "//host" uses the protocol of the page
		if(!url.includes("://") && !/^(\/|\.\/|\.\.\/|\?)/.test(url)) {
			url = "https://"+url;
		}

		//------------------------------------
		// Get Credentials
		const username = parameters.getField(CFWQuerySourceWeb.PARAM_USERNAME).getValue();
		const password = parameters.getField(CFWQuerySourceWeb.PARAM_PASSWORD).getValue();

		const auth = parameters.getField(CFWQuerySourceWeb.PARAM_AUTH).getValue();
		let authMethod = null;
		if(auth != null) {
			authMethod = CFWHttpAuthMethod.valueOf(auth.trim().toUpperCase());
		}

		//------------------------------------
		// Get Headers
		const headersString = parameters.getField(CFWQuerySourceWeb.PARAM_HEADERS).getValue();

		const headersMap = new HashMap();

		if(headersString != null && headersString.startsWith("{")) {
			const headersObject = CFW.JSON.fromJson(headersString).getAsJsonObject();

			for(const entry of headersObject.entrySet()) {
				headersMap.put(entry.getKey(), entry.getValue().getAsString());
			}
		}

		//------------------------------------
		// Get Body
		const bodyString = parameters.getField(CFWQuerySourceWeb.PARAM_BODY).getValue();

		//------------------------------------
		// Get Separator
		const csvSeparator = parameters.getField(CFWQuerySourceWeb.PARAM_CSVSEPARATOR).getValue();


		//----------------------------------------
		// Build Request
		const requestBuilder = CFW.HTTP.newRequestBuilder(url);

		if((method.trim().toUpperCase() === "GET")) {
			requestBuilder.GET();
		}else {
			requestBuilder.POST();
		}

		if(!Strings.isNullOrEmpty(username)) {
			requestBuilder.setAuthCredentials(authMethod,username, password);
		}

		requestBuilder.headers(headersMap);

		if(!Strings.isNullOrEmpty(bodyString)) {
			requestBuilder.body(bodyString);
		}

		//----------------------------------------
		// Send Request and Fetch Data
		yield isAsync => requestBuilder.start(isAsync);
		const response = requestBuilder.finish();

		if(response.errorOccured()) {
			CFW.Messages.addInfoMessage("Hint: Check if your URL includes the right protocol(http, https..).");
			CFW.Messages.addInfoMessage("Another Hint: Browsers only allow requests to other servers if these servers permit it (CORS). Check the console of the browser for details.");
			return;
		}

		//------------------------------------
		// Set Last Response
		const lastResponseArray = _CFWQueryCommonStringParser.parseAsHTTP(response);
		const lastResponseObject = lastResponseArray.get(0).getWrappedObject();
		this.lastHTTPResponse = QueryPartValue.newJson(lastResponseObject);

		//------------------------------------
		// Parse Data
		try {
			const result = _CFWQueryCommonStringParser.parse(type, response, csvSeparator);

			//------------------------------------
			// Json Timeframe Checker
			const timefield = parameters.getField(CFWQuerySourceWeb.PARAM_TIMEFIELD).getValue();
			const timeformat = parameters.getField(CFWQuerySourceWeb.PARAM_TIMEFORMAT).getValue();
			const timerangeChecker =
					new JsonTimerangeChecker(timefield, timeformat, earliestMillis, latestMillis);

			//------------------------------------
			// Filter by Time Range
			if(result != null && !result.isEmpty()) {

				for(const current of result) {

					if(timerangeChecker.isInTimerange(current.getWrappedObject(), false)) {
						outQueue.add(current);
					}
				}
			}

		}catch(e) {
			_CFWQueryCommon.createHTTPResponseExceptionResult(this.parent.getContext(), outQueue, response, e);
			return;
		}

	}


}
