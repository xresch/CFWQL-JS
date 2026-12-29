import { Libraries } from "./Libraries.js";

/**************************************************************************************************************
 * Connects the core with the manual. The manual has its own file, cfwquery-manual.js, and the website decides
 * if it loads it or not. The file sets the variable "manual" as soon as it is loaded.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class ManualAccess {

	/** is opened if the manual is not loaded */
	static WEBSITE = "https://xresch.github.io/CFWQL-JS/";

	/** the class CFWQueryManual, or null if the file cfwquery-manual.js is not loaded */
	static manual = null;

	/******************************************************************************************************
	 * Returns the class CFWQueryManual, throws an error if something is missing.
	 ******************************************************************************************************/
	static require() {
		if(ManualAccess.manual === null) {
			throw new Error("The manual needs the file cfwquery-manual.js, but it is not loaded. Add it to the page after cfwquery-core.js.");
		}
		Libraries.require("jQuery", "The manual");
		return ManualAccess.manual;
	}

	/******************************************************************************************************
	 * Shows the manual in a window above the page. If the manual is not loaded, the website of the project is
	 * opened in a new tab.
	 *
	 * @param type (optional) type of the page to start with, like "COMMAND"
	 * @param name (optional) name of the page to start with, like "sort"
	 * @param onTry (optional) function(query): shows a button "Try it" for every example
	 * @return function that closes the window. Does nothing for the website, a page can't close it
	 ******************************************************************************************************/
	static open(type = null, name = null, onTry = null) {
		if(ManualAccess.manual === null) {
			window.open(ManualAccess.WEBSITE, "_blank", "noopener");
			return () => {};
		}
		return ManualAccess.require().openPage(type, name, onTry);
	}
}
