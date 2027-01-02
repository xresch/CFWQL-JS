/**************************************************************************************************************
 * The function sourceWebResponse(): returns the last response of the source web.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandSource } from "../commands/CFWQueryCommandSource.js";
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { FeatureWebExtensions } from "../core/FeatureWebExtensions.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWQuerySourceWeb } from "../sources/CFWQuerySourceWeb.js";

export class CFWQueryFunctionSourceWebResponse extends CFWQueryFunction {

	static FUNCTION_NAME = "sourceWebResponse";
	static TAGS = ["coding", "general"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionSourceWebResponse.FUNCTION_NAME+"()";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the last response of the source web.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p>This function doesn't take any parameters.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureWebExtensions.PACKAGE_RESOURCES, "function_"+CFWQueryFunctionSourceWebResponse.FUNCTION_NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(this.parent instanceof CFWQueryCommandSource) {
			const source = this.parent.getSource();

			if(source instanceof CFWQuerySourceWeb) {
				return source.getLastHTTPResponse();
			}
		}

		return QueryPartValue.newNull();
	}
}
