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


	static NAME = "userdata";
	static TAGS = ["coding"];
	static SUMMARY = "Returns an object containing data of a user.";
	static SYNTAX = this.NAME+"(usernameOrEmail)";
	static SYNTAX_DETAILS = "<p><b>usernameOrEmail:&nbsp;</b>(Optional) The username or email to return data for, if not specified return data for the current user.</p>";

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
		userdata.addProp("id", user.id());
		userdata.addProp("username", user.username());
		userdata.addProp("firstname", user.firstname());
		userdata.addProp("lastname", user.lastname());
		userdata.addProp("email", user.email());
		userdata.addProp("status", user.status());

		//----------------------------------
		// parameters.size() == 1
		return QueryPartValue.newJson(userdata);

	}
}
