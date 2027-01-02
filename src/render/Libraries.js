/**************************************************************************************************************
 * Gives access to the external libraries, and contains the error that is thrown if one of them is missing.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
/**************************************************************************************************************
 * Thrown if something needs a library that has not been loaded by the website.
 **************************************************************************************************************/
export class MissingLibraryError extends Error {
	constructor(name, neededFor) {
		super(neededFor+" needs the library "+Libraries.INFO[name].title+", but it is not loaded. Add it to the page: "
				+Libraries.INFO[name].url);
		this.name = "MissingLibraryError";
	}
}

/**************************************************************************************************************
 * Gives access to the external libraries. The website loads them from a CDN, only
 * cfwquery-bundle.js contains them.
 *
 * The libraries are searched when they are needed, so it does not matter if they are loaded before or after
 * this library. The execution of queries does not need any of them.
 *
 * If the libraries are not available as global variables, for example because the website uses a bundler:
 *   CFWQuery.setLibraries({ jQuery: jQuery, moment: moment, Chart: Chart, CodeMirror: CodeMirror })
 **************************************************************************************************************/
export class Libraries {

	/** name >> title, address and (if it is not the same as the name) the name of the global variable */
	static INFO = {
		  jQuery:			{ title: "jQuery 3",					url: "https://cdn.jsdelivr.net/npm/jquery@3.6.0/dist/jquery.min.js" }
		, moment:			{ title: "Moment.js 2",					url: "https://cdn.jsdelivr.net/npm/moment@2.29.4/min/moment.min.js" }
		, Chart:			{ title: "Chart.js 4",					url: "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js" }
		, ChartDateAdapter:	{ title: "chartjs-adapter-moment",		url: "https://cdn.jsdelivr.net/npm/chartjs-adapter-moment@1.0.1/dist/chartjs-adapter-moment.min.js" }
		, ChartAnnotation:	{ title: "chartjs-plugin-annotation",	url: "https://cdn.jsdelivr.net/npm/chartjs-plugin-annotation@3.1.0/dist/chartjs-plugin-annotation.min.js", global: "chartjs-plugin-annotation" }
		, ChartDataLabels:	{ title: "chartjs-plugin-datalabels",	url: "https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2.2.0/dist/chartjs-plugin-datalabels.min.js" }
		, ChartZoom:		{ title: "chartjs-plugin-zoom",			url: "https://cdn.jsdelivr.net/npm/chartjs-plugin-zoom@2.2.0/dist/chartjs-plugin-zoom.min.js" }
		, CodeMirror:		{ title: "CodeMirror 5",				url: "https://cdn.jsdelivr.net/npm/codemirror@5.65.18/lib/codemirror.min.js" }
	};

	static custom = {};

	/******************************************************************************************************
	 * Set libraries that are not available as global variables.
	 ******************************************************************************************************/
	static setLibraries(libraries) {
		for(const [name, library] of Object.entries(libraries)) {
			if(!Object.hasOwn(Libraries.INFO, name)) {
				throw new Error("Unknown library '"+name+"'. Possible names: "+Object.keys(Libraries.INFO).join(", "));
			}
			Libraries.custom[name] = library;
		}
	}

	/******************************************************************************************************
	 * Returns the library, or null if it is not loaded.
	 ******************************************************************************************************/
	static get(name) {
		if(name === "ChartDateAdapter") { return Libraries.getDateAdapter(); }
		return Libraries.custom[name] ?? globalThis[Libraries.INFO[name].global ?? name] ?? null;
	}

	/******************************************************************************************************
	 * Date adapters do not define a global variable, they override the methods of an object in Chart.js.
	 * Without an adapter, all of these methods throw an error.
	 ******************************************************************************************************/
	static getDateAdapter() {
		const DateAdapter = Libraries.get("Chart")?._adapters?._date;
		if(DateAdapter === undefined) { return null; }
		try {
			new DateAdapter({}).formats();
			return DateAdapter;
		}catch{
			return null;
		}
	}

	/******************************************************************************************************
	 * Returns the library, throws a MissingLibraryError if it is not loaded.
	 * @param neededFor start of the message, for example "Displaying results"
	 ******************************************************************************************************/
	static require(name, neededFor) {
		const library = Libraries.get(name);
		if(library === null) { throw new MissingLibraryError(name, neededFor); }
		return library;
	}
}

/**************************************************************************************************************
 * The function jQuery, used by all renderers.
 *
 * Never pass data in a string with HTML: $("<div>") creates the element, text() or appendValue() adds the data.
 **************************************************************************************************************/
export function $(...parameters) {
	return Libraries.require("jQuery", "Displaying results")(...parameters);
}
