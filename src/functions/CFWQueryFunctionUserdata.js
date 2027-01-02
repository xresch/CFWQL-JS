/**************************************************************************************************************
 * The function userdata(): returns an object with the data of a user.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { User } from "../runtime/cfw/CFWServerData.js";

export class CFWQueryFunctionUserdata extends CFWQueryFunction {


	static FUNCTION_NAME = "userdata";
	static TAGS = ["coding"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionUserdata.FUNCTION_NAME+"(usernameOrEmail)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns an object containing data of a user.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>usernameOrEmail:&nbsp;</b>(Optional) The username or email to return data for, if not specified return data for the current user.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const userdata = new JsonObject();

		//----------------------------------
		// Return same value if not second param
		let user = null;
		if(parameters.size() === 0) {
			user = CFW.Context.Request.getUser();
		}else {
			const usernameOrMail = parameters.get(0);

			user = CFW.DB.Users.selectByUsernameOrMail(usernameOrMail.toString());
		}

		if(user == null) {
			user = new User();
		}

		//----------------------------------
		// Create User Object
		userdata.addProperty("id", user.id());
		userdata.addProperty("username", user.username());
		userdata.addProperty("firstname", user.firstname());
		userdata.addProperty("lastname", user.lastname());
		userdata.addProperty("email", user.email());
		userdata.addProperty("status", user.status());

		//----------------------------------
		// parameters.size() == 1
		return QueryPartValue.newJson(userdata);

	}
}
