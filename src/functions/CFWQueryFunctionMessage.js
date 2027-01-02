/**************************************************************************************************************
 * The function message(): shows a message above the result, for example to debug values.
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
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { HashSet, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionMessage extends CFWQueryFunction {

	static FUNCTION_NAME = "message";

	// Contains unique message
	messageSet = new HashSet();

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionMessage.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionMessage.FUNCTION_NAME+"(message, type)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Adds a message to the output.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
					+"<li><b>message:&nbsp;</b>The value for the message.</li>"
					+"<li><b>type:&nbsp;</b>The type of the message, one of:"
					   +"<ul>"
						+"<li><b>INFO:&nbsp;</b> Message will be displayed in blue.</li>"
						+"<li><b>SUCCESS:&nbsp;</b> Message will be displayed in green.</li>"
						+"<li><b>WARNING:&nbsp;</b> Message will be displayed in orange.</li>"
						+"<li><b>ERROR:&nbsp;</b> Message will be displayed in red.</li>"
					   +"</ul>"
					+"</li>"
				+"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionMessage.FUNCTION_NAME+".html");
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
	execute(object, parameters, unevalParams) {

		const paramCount = parameters.size();
		if(paramCount < 1) {
			return QueryPartValue.newNull();
		}

		//-------------------------------
		// Get Type
		let type = MessageType.INFO;
		if(paramCount > 1) {
			let typeString = parameters.get(1).getAsString();

			if(typeString != null) {
				typeString = typeString.trim().toUpperCase();

				if(MessageType.hasMessageType(typeString)) {
					type = MessageType.valueOf(typeString);
				}
			}

		}

		//-------------------------------
		// Get Message
		const messagePart = parameters.get(0);
		let message = parameters.get(0).getAsString();

		if(message == null) {
			return QueryPartValue.newNull();
		}

		if(message != null) {
			const messageID = "" + type + message;

			if( !this.messageSet.contains(messageID) ){
				this.messageSet.add(messageID);
				message = CFW.Security.escapeHTMLEntities(message);
				CFW.Messages.addMessage(type, message);
				return messagePart;
			}
		}

		return QueryPartValue.newNull();
	}

}
