/**************************************************************************************************************
 * Base class for everything that creates suggestions for an input field.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWAutocompleteHandler {

	maxResults = 10;
	minChars = 3;
	parent = null;

	constructor(maxResults = 10, minChars = 3) {
		this.maxResults = maxResults;
		this.minChars = minChars;
	}

	/*******************************************************************************
	 * Return a hashmap with value / label combinations
	 * @param request
	 * @param cursorPosition TODO
	 * @return JSON string
	 *******************************************************************************/
	getAutocompleteData(request, searchValue, cursorPosition) { throw new Error("CFWAutocompleteHandler.getAutocompleteData() has to be implemented."); }

	getMaxResults() {
		return this.maxResults;
	}

	setMaxResults(maxResults) {
		this.maxResults = maxResults;
		return this;
	}

	getMinChars() {
		return this.minChars;
	}

	setMinChars(minChars) {
		this.minChars = minChars;
		return this;
	}

	getParent() {
		return this.parent;
	}

	setParent(parent) {
		this.parent = parent;
	}


}
