/**************************************************************************************************************
 * Gives access to the helpers with the same names as the class CFW of the Java project.
 *
 * Everything is a getter, because the helpers and this class need each other: like this it does not matter
 * which one is loaded first.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { AutocompleteItem } from "../../core/autocomplete/AutocompleteItem.js";
import { AutocompleteList } from "../../core/autocomplete/AutocompleteList.js";
import { CFWQueryRegistry } from "../../core/CFWQueryRegistry.js";
import { XRCSV } from "../ported/XRCSV.js";
import { XRMath } from "../ported/XRMath.js";
import { XRRandom } from "../ported/XRRandom.js";
import { XRText } from "../ported/XRText.js";
import { XRTime } from "../ported/XRTime.js";
import { CFWConfig } from "./CFWConfig.js";
import { CFWContextRequest } from "./CFWContextRequest.js";
import { CFWHTML, CFWXML } from "./CFWDocument.js";
import { CFWFiles } from "./CFWFiles.js";
import { CFWHttp } from "./CFWHttp.js";
import { CFWJson } from "./CFWJson.js";
import { CFWMessages } from "./CFWMessages.js";
import { CFWSecurity } from "./CFWSecurity.js";
import { CFWServerData } from "./CFWServerData.js";
import { JsonObject } from "../gson/Gson.js";

/**************************************************************************************************************
 * Adds the elements provided by a hook to the autocomplete. Creates columns with 10 elements each.
 *
 * @param hookName the hook that returns the list
 * @param textPrefix the text before the name that has to be replaced too, for example "file:"
 **************************************************************************************************************/
function autocompleteList(result, helper, hookName, textPrefix, prefix) {

	if(helper.getCommandTokenCount() < 2) { return; }

	//-----------------------------
	// Get Search
	let searchValue = "";
	if(helper.getCommandTokenCount() > 2) {
		const token = helper.getTokenBeforeCursor(0);
		if(token != null && token.isStringOrText()) { searchValue = token.value(); }
	}
	const replaceThis = ((textPrefix != null && helper.isBeforeCursor(textPrefix)) ? textPrefix : "") + searchValue;

	//-----------------------------
	// Create Lists
	let list = new AutocompleteList();
	result.addList(list);
	let count = 0;
	for(const element of CFWServerData.list(hookName, searchValue)) {
		const json = new JsonObject();
		json.addProperty("id", element.id);
		json.addProperty("name", element.name);

		const item = new AutocompleteItem();
		item.value((prefix ?? "") + CFWJson.toJSON(json)+" ");
		item.label(String(element.name));
		item.description("<span><b>ID:&nbsp;</b>"+CFWSecurity.escapeHTMLEntities(String(element.id))+"</span>");
		item.setMethodReplaceBeforeCursor(replaceThis);
		list.addItem(item);

		if(++count % 10 === 0) {
			list = new AutocompleteList();
			result.addList(list);
		}
	}
}

export class CFW {

	static get CSV() { return XRCSV; }
	static get Files() { return CFWFiles; }
	static get HTML() { return CFWHTML; }
	static get HTTP() { return CFWHttp; }
	static get JSON() { return CFWJson; }
	static get Math() { return XRMath; }
	static get Messages() { return CFWMessages; }
	static get Random() { return XRRandom; }
	static get Security() { return CFWSecurity; }
	static get Text() { return XRText; }
	static get Time() { return XRTime; }
	static get XML() { return CFWXML; }

	static Context = { get Request() { return CFWContextRequest; } };
	static Registry = { get Query() { return CFWQueryRegistry; } };

	static Excel = {
		readExcelSheetAsJsonArray: (file, sheetName, hasHeader) => CFWServerData.readExcel(file, sheetName, hasHeader)
	};

	/******************************************************************************************************
	 * There is no database in a browser, the data is provided by the website. See CFWServerData.
	 ******************************************************************************************************/
	static DB = {

		get Config() { return CFWConfig; }

		, StoredFile: {
			  selectByID: id => CFWServerData.selectFile(id)
			, retrieveDataAsString: file => CFWServerData.retrieveDataAsString(file)
			, retrieveDataStreamObject: file => file
			, autocompleteFileForQuery: (result, helper, prefix) => autocompleteList(result, helper, "listFiles", "file:", prefix)
		}

		, Credentials: {
			  selectByID: id => CFWServerData.selectCredentials(id)
			, selectFirstByName: name => CFWServerData.selectCredentials(name)
			// the hook decides what it returns
			, hasUserAccessToCredentials: () => true
			, autocompleteCredentialsForQuery: (result, helper, prefix) => autocompleteList(result, helper, "listCredentials", "creds:", prefix)
		}

		, StoredQuery: {
			  selectByID: id => CFWServerData.selectStoredQuery(id)
			, hasUserAccessToStoredQuery: () => true
			, autocompleteStoredQuery: (result, helper) => autocompleteList(result, helper, "listStoredQueries", null, "query=")
		}

		, Users: {
			selectByUsernameOrMail: usernameOrMail => CFWServerData.getUser(usernameOrMail)
		}
	};
}
