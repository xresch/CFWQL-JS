/**************************************************************************************************************
 * The function extractAll(): extracts all matching values from a text with a regular expression.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Joel Läubin
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { Pattern } from "../runtime/java/JavaRegex.js";

export class CFWQueryFunctionExtractAll extends CFWQueryFunction {


	static FUNCTION_NAME = "extractAll";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionExtractAll.FUNCTION_NAME+"(stringOrFieldname, regex, groupIndex)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Extract all matching values with regular expressions.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
					+"<li><b>stringOrFieldname:&nbsp;</b>The string or or a fieldname, the value in which a string should be searched.</li>"
					+"<li><b>regex:&nbsp;</b>The regex string to use.</li>"
					+"<li><b>groupIndex:&nbsp;</b> (Optional) The index of the group to extract the value from (Default: 0).</li>"
				+"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//-------------------------
		// Validate Param Count
		const paramCount = parameters.size();
		if(paramCount < 2) {
			return QueryPartValue.newNull();
		}

		//-------------------------
		// Get value
		const valueToSearch = parameters.get(0);
		if(valueToSearch.isNull()) {
			return QueryPartValue.newNull();
		}

		//-------------------------
		// Get expression
		const regex = parameters.get(1);
		if(regex.isNullOrEmptyString()) {
			return QueryPartValue.newNull();
		}

		//-------------------------
		// Extract
		let groupIndex = 0;
		if(paramCount > 2) {
			const indexValue = parameters.get(2);
			if(indexValue.isInteger()) {
				groupIndex = indexValue.getAsInteger();
			}
		}

		//-------------------------
		// Extract
		const p = Pattern.compile(regex.getAsString(), Pattern.MULTILINE | Pattern.DOTALL);
		const m = p.matcher(valueToSearch.getAsString());

		const array = CFW.Text.extractRegexAllAsJson(regex.getAsString(), groupIndex, valueToSearch.getAsString());

		if(array.isEmpty()) {
			this.getContext().addMessage(MessageType.WARNING, CFWQueryFunctionExtractAll.FUNCTION_NAME+": could not match group with index: "+groupIndex);
			return QueryPartValue.newNull();
		}

		return QueryPartValue.newJson(array);

	}
}
