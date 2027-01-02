/*!
 * CFWQuery v1.0.0 - query language of the Core Framework in pure JavaScript, manual
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License, Copyright (c) 2020 xresch
 */
(function(root, factory) {
	if(typeof module === "object" && module.exports) { module.exports = factory(require("./cfwquery-core.js")); }
	else if(root.CFWQuery === undefined) { throw new Error("Load the file cfwquery-core.js before cfwquery-manual.js."); }
	else { factory(root.CFWQuery); }
})(typeof globalThis !== "undefined" ? globalThis : this, function(core) {
"use strict";
var module = { exports: {} };
var exports = module.exports;
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// use-core:core
var CFWQuery = core;
var { CFWInternalQuery, CFWQueryAutocompleteHandler, CFWQueryCommand, CFWQueryComponentType, CFWQueryContext, CFWQueryExecutor, CFWQueryFunction, CFWQueryRegistry, CFWQuerySource, EnhancedJsonObject, FeatureQuery, Steps, CFWQueryParser, CFWQueryTokenType, CFWQueryTokenizer, QueryPartArray, QueryPartAssignment, QueryPartBinaryExpression, QueryPartGroup, QueryPartJsonMemberAccess, QueryPartValue, QuoteSensitiveTokenizer, CFW, CFWContextRequest, CFWLog, CFWField, CFWObject, FormFieldType, User, fromPlainValue, JsonArray, JsonNull, JsonObject, JsonPrimitive, toPlainValue, BigDecimal, ArrayList, JavaDouble, ParseException, JavaRegex, Pattern, Calendar, Instant, JavaDate, setWeekDefinition, SimpleDateFormat, JavaUtils, System, XRTimeUnit, FeatureWebExtensions, CFWQueryMode, HTMLSanitizer, $, Libraries, ManualAccess, Overlays, RenderUtils, CFWFiles, CFWSecurity } = core.internals;

// src/manual/ManualLink.js
var ManualLink = class _ManualLink {
  static {
    __name(this, "ManualLink");
  }
  /** All manuals that are visible. The address is the one of the last manual, a window is above the others. */
  static visibleManuals = [];
  /** the page that is shown: { type, name }, or null if it is something without a link, like a search */
  page = null;
  /******************************************************************************************************
   * @param element the DOM element of the manual
   ******************************************************************************************************/
  constructor(element) {
    new ResizeObserver((entries) => this.setVisible(entries.at(-1).contentRect.width > 0)).observe(element);
  }
  /******************************************************************************************************
   *
   ******************************************************************************************************/
  setPage(page) {
    this.page = page;
    if (_ManualLink.visibleManuals.includes(this)) {
      _ManualLink.updateAddress();
    }
  }
  /******************************************************************************************************
   *
   ******************************************************************************************************/
  setVisible(isVisible) {
    if (isVisible === _ManualLink.visibleManuals.includes(this)) {
      return;
    }
    const others = _ManualLink.visibleManuals.filter((other) => other !== this);
    _ManualLink.visibleManuals = isVisible ? [...others, this] : others;
    _ManualLink.updateAddress();
  }
  /******************************************************************************************************
   * Replaces the address without a new entry in the history of the browser: the button "Back" leaves the
   * website, like before.
   ******************************************************************************************************/
  static updateAddress() {
    const page = _ManualLink.visibleManuals.at(-1)?.page ?? null;
    const address = ManualAccess.createLink(window.location.href, page);
    if (address === window.location.href) {
      return;
    }
    try {
      window.history.replaceState(window.history.state, "", address);
    } catch {
    }
  }
  /******************************************************************************************************
   * Shows the page of the link that was used to open the website. Waits until the website is loaded. If it has
   * not shown the page by itself until then, for example with renderManual(), the page is shown in a window.
   ******************************************************************************************************/
  static openRequestedPage() {
    if (ManualAccess.requestedPage === null) {
      return;
    }
    const open = /* @__PURE__ */ __name(() => {
      if (ManualAccess.requestedPage === null) {
        return;
      }
      if (ManualAccess.editor !== null) {
        ManualAccess.editor.openManual();
      } else {
        ManualAccess.open();
      }
    }, "open");
    if (document.readyState === "complete") {
      setTimeout(open);
    } else {
      window.addEventListener("load", open, { once: true });
    }
  }
};

// src/manual/ManualSearch.js
var ManualSearch = class _ManualSearch {
  static {
    __name(this, "ManualSearch");
  }
  /** Maximal number of characters of the text that is shown for a page. */
  static SNIPPET_SIZE = 400;
  /** Number of characters that are shown before the first word that was found. */
  static SNIPPET_BEFORE = 80;
  /******************************************************************************************************
   * @param pages array of objects with a title
   * @param getHTML function(page) that returns the content
   ******************************************************************************************************/
  constructor(pages, getHTML) {
    this.pages = pages;
    this.getHTML = getHTML;
    this.index = null;
  }
  /******************************************************************************************************
   * Returns the words of the text in lower case with their position: [ { word, start, end } ]
   ******************************************************************************************************/
  static getWords(text) {
    return [...text.matchAll(/[\p{L}\p{N}_]+/gu)].map((match) => ({ word: match[0].toLowerCase(), start: match.index, end: match.index + match[0].length }));
  }
  /******************************************************************************************************
   * Returns the text of a page without elements. Neighbours are separated with a blank, otherwise the last
   * word of a paragraph and the first one of the next would become a single word.
   ******************************************************************************************************/
  static getPlainText(html) {
    const walker = document.createTreeWalker(
      new DOMParser().parseFromString(html, "text/html").body,
      4
      /* only texts */
    );
    const texts = [];
    while (walker.nextNode()) {
      texts.push(walker.currentNode.data);
    }
    return texts.join(" ").replace(/\s+/g, " ").trim();
  }
  /******************************************************************************************************
   * Reads all pages, is done once for the first search.
   ******************************************************************************************************/
  getIndex() {
    this.index ??= this.pages.map((page) => {
      const text = _ManualSearch.getPlainText(this.getHTML(page));
      return { page, text, words: _ManualSearch.getWords(text), titleWords: _ManualSearch.getWords(page.title).map(({ word }) => word) };
    });
    return this.index;
  }
  /******************************************************************************************************
   * Returns the pages that contain the words, the best one first: [ { page, snippet } ]. The snippet is an
   * array of texts: [ { text, isHit } ].
   ******************************************************************************************************/
  search(query) {
    const terms = [...new Set(_ManualSearch.getWords(query).map(({ word }) => word))];
    const index = this.getIndex();
    const averageLength = index.reduce((sum, { words }) => sum + words.length, 0) / index.length;
    const found = index.map((entry) => ({ ...entry, score: 0, hits: entry.words.filter(({ word }) => terms.some((term) => word.startsWith(term))) })).filter(({ hits }) => hits.length > 0);
    for (const term of terms) {
      const getCount = /* @__PURE__ */ __name(({ hits }) => hits.filter(({ word }) => word.startsWith(term)).length, "getCount");
      const rarity = Math.log(1 + index.length / Math.max(1, found.filter((entry) => getCount(entry) > 0).length));
      for (const entry of found) {
        const count = getCount(entry);
        entry.score += rarity * count / (count + 0.3 + 0.9 * entry.words.length / averageLength);
        if (entry.titleWords.includes(term)) {
          entry.score += 2 * rarity;
        }
      }
    }
    return found.sort((a, b) => b.score - a.score).map(({ page, text, hits }) => ({ page, snippet: _ManualSearch.createSnippet(text, hits) }));
  }
  /******************************************************************************************************
   * Returns the part of the text that contains the most of the different words.
   ******************************************************************************************************/
  static createSnippet(text, hits) {
    const size = _ManualSearch.SNIPPET_SIZE - _ManualSearch.SNIPPET_BEFORE;
    let best = [];
    let bestCount = 0;
    for (let i = 0; i < hits.length; i++) {
      const part = [];
      for (let k = i; k < hits.length && hits[k].end <= hits[i].start + size; k++) {
        part.push(hits[k]);
      }
      const count = new Set(part.map(({ word }) => word)).size;
      if (count > bestCount || best.length === 0) {
        best = part;
        bestCount = count;
      }
    }
    if (best.length === 0) {
      best = [hits[0]];
    }
    let start = Math.max(0, best[0].start - _ManualSearch.SNIPPET_BEFORE);
    if (start > 0) {
      start = Math.min(best[0].start, text.indexOf(" ", start) + 1);
    }
    let end = Math.min(text.length, start + _ManualSearch.SNIPPET_SIZE);
    if (end < text.length) {
      end = Math.max(best.at(-1).end, text.lastIndexOf(" ", end));
    }
    const snippet = [{ text: start > 0 ? "[...] " : "", isHit: false }];
    let position = start;
    for (const hit of best) {
      snippet.push({ text: text.substring(position, hit.start), isHit: false }, { text: text.substring(hit.start, hit.end), isHit: true });
      position = hit.end;
    }
    snippet.push({ text: text.substring(position, end) + (end < text.length ? " [...]" : ""), isHit: false });
    return snippet.filter((part) => part.text !== "");
  }
};

// virtual:manual-pages:virtual:manual-pages
var virtual_manual_pages_default = { "general/000_query.html": `<h1>Query Language</h1>
<p>
	The query language gives you the possibility to fetch data from various sources and manipulate the data with commands to fit your needs.
	This is the JavaScript version, it runs completely in the browser. The website can provide data to the queries, see <a href="../general/900_query_api.html" data-manual-type="GENERAL" data-manual-name="900_query_api.html">JavaScript API</a>.
</p>

<p>Here, have some tasty sample query that shows you some basic features of the language: </p>
<pre><code class="language-cfwquery">#source command bring data into your queue
| source random type=default records=6
| src random type=various records=6 #combine data by using multiple sources
# multiline quoted string support, use either single or double quote
| source json data='
[ {"FIRSTNAME": "Serena", "LASTNAME": "Aloha",        "LIKES_TIRAMISU": true, "VALUE": 17},
 ,{"FIRSTNAME": "Alena", "LASTNAME": "Konnichiwa",    "LIKES_TIRAMISU": false, "VALUE": 32},
 ,{"FIRSTNAME": "Kassandra", "LASTNAME": "Ciaobella", "LIKES_TIRAMISU": true, "VALUE": 88}
]'
| formatfield  # change how your data is formatted
    LAST_LOGIN='timestamp'
    VALUE=['threshold', 0, 20, 40, 60, 80, "bg"]
    VALUE=['postfix', " $"] 
    STATUS=['case', 
		"Warning", 
			"orange",
		["Excellent", "OR", "Good"], 
			[css, "color", "green"],
		["Danger", "OR", "Emergency"], 
			"darkred"
	]
# type 'off' or 'comment' after a pipe to turn off everything until the next pipe
| tail 12 | off distinct BOOLEAN_STRING | top 100
# use keep to reorder and filter fields
| keep LAST_LOGIN, FIRSTNAME, LASTNAME, LIKES_TIRAMISU, STATUS, VALUE, _source 
| display as=biggertable #change how to display the data
; 
#add another query by using semicolon as a separator
| source random records=22 
| keep LAST_LOGIN, FIRSTNAME, LASTNAME, LIKES_TIRAMISU, STATUS, VALUE, _source 
</code></pre>
`, "general/100_query_cheatsheet.html": `<h1>Cheat Sheet</h1>
<p>
	This cheat sheet gives you a quick introduction to the concepts of the query language and how to use it.
	You can also find a tutorial on youtube, which is covering many of the topics on this cheat sheet:
</p>
<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=U8JH9mVJtxM&t=1s">Youtube</a> </p>

<!-- ============================================================ -->
<!-- CONCEPTS -->
<!-- ============================================================ -->
<h2>Concepts</h2>

<!-- =========================== FIRST ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Queries</div>
		</div>
		<div class="card-body maxvw-40">
			Queries are a combination of one or multiple commands chained together with the pipe "|" symbol.
			Multiple queries can be combined together by using semicolon ";" to terminate one query and start a new one. 
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Commands</div>
		</div>
		<div class="card-body maxvw-40">
			Commands are used to fetch and process data.
			The most important command is 'source', as it is the one bringing data into your query.
			Commands can have aliases, for example instead of 'source', you can as well use 'src'.
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Sources</div>
		</div>
		<div class="card-body maxvw-40">
			Sources are data provider from which the queries are getting their data.
			The 'source' command is used to choose one of these sources. For example 
			you can choose the source 'random' which will give you randomized test data:
			<pre><code class="language-cfwquery">source random records=100</code></pre>
		</div>
	</div>
	
</div>

<!-- =========================== SECOND ROW ================================= -->

<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Record</div>
		</div>
		<div class="card-body maxvw-40">
			A set of data that relates to the same thing is considered a record.
			A record could be the personal data of a human being or the properties of a host.
			In the table view, a record is represented as a row of the table.
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Fields</div>
		</div>
		<div class="card-body maxvw-40">
			A field is a single property of a record.
			For example the firstname and lastname of a person are fields of a record.
			A field has a fieldname and a field value. Fieldnames are used in queries
			to select the fields to filter by or to which data should be manipulated.
			Fieldnames are case sensitive.
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Timeframe</div>
		</div>
		<div class="card-body maxvw-40">
			The time frame of a query is selected with the picker next to the button "Execute" of the editor, the default is the last hour.
			Without an editor, the website defines it with the method timeframe(), and the default are the last 30 minutes.
			It depends on the source if time is actually used and how it is applied. Check the
			documentation for the source you are using or use the content assist.
		</div>
	</div>
</div>


<!-- =========================== THIRD ROW ================================= -->

<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>In-Memory Processing</div>
		</div>
		<div class="card-body maxvw-40">
			All the data fetched by the query is processed in the memory of the browser and is returned once all data is processed.
			Therefore queries can be memory intensive. Therefore there are limits on how many data can be processed.
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Limits</div>
		</div>
		<div class="card-body maxvw-40">
			The website can change the limits with CFWQuery.setConfig(). 
			There is a default and maximum fetch limit on the number of records processed per source.
			You can change the default limit on the source command using the parameter 'limit':
			<pre><code class="language-cfwquery">| source random 
	records=50000 
	limit=100000</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Processing Order</div>
		</div>
		<div class="card-body maxvw-40">
			Commands and queries are executed one after another. Every command needs some time, so use sources with a reasonable amount of records.
		</div>
	</div>
	
</div>





<!-- ============================================================ -->
<!-- Debugging -->
<!-- ============================================================ -->
<h2>Debugging and Troubleshooting</h2>

<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=9gRHfDtUb6A">Youtube</a> </p>

<!-- =========================== FIRST ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Parsing Errors</div>
		</div>
		<div class="card-body maxvw-40">
			Whenever you get a parsing error, you will get a table containing information what is wrong. 
			The most useful rows are "Query Before Issue" and "Query After Issue". The issue might not be exactly there,
			but is definitely somewhere in the "Query Before Issue".
		</div>
	</div>
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Set for Debug</div>
		</div>
		<div class="card-body maxvw-40">
			Use the set command to output values for every row to see what is happening:
			<pre><code class="language-cfwquery">| source random 
| set test = split("a,b,c", ",")</code></pre>
		</div>
	</div>
		
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Message Function</div>
		</div>
		<div class="card-body maxvw-40">
			Use the message function to add values to the messages of the result:
			<pre><code class="language-cfwquery">| globals test = {a: "b", c: "d"}
| source random 
| set test = message( globals(test).a )</code></pre>

		</div>
	</div>
	
</div>

<!-- =========================== SECOND ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

 
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Comment /*</div>
		</div>
		<div class="card-body maxvw-40">
			To check what a query is doing up to a certain point, you can disable a whole section using &quot;/* */&quot; comment style.
			The ending &quot;*/&quot; is not mandatory if you want to comment everything until the end of the query:
			<pre><code class="language-cfwquery">| source random 
| set INDEX = INDEX * 5
/*
| filter LIKES_TIRAMISU == true
| stats	by=[TIME, FIRSTNAME] count()
| display as=csv</code></pre>

		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>off Comments</div>
		</div>
		<div class="card-body maxvw-40">
			You can turn off a specific command typing 'off' before the command:
			<pre><code class="language-cfwquery">| source random 
| set INDEX = INDEX * 5
| off filter LIKES_TIRAMISU == true
| display as=properties
</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Parser Details</div>
		</div>
		<div class="card-body maxvw-40">	
		If you want to see details how your query got parsed, add the following hash tags to the first line of your query.	
		<pre><code class="language-cfwquery">#TRACE #TOKENS #PARTS
| source random 
| keep FIRSTNAME
| set test = [1, 2, 3]</code></pre>

		</div>
	</div>
	
</div>





<!-- ============================================================ -->
<!-- QUERY BASICS -->
<!-- ============================================================ -->
<h2>Query Basics</h2>

<!-- =========================== FIRST ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Content Assist</div>
		</div>
		<div class="card-body maxvw-40">
			When entering a query, use the keyboard shortcut 
			<span class="badge badge-primary">CTRL</span> + <span class="badge badge-primary">Spacebar</span> 
			to get some help at the cursor position. For example, entering "| di" and using content assist will give you a list of all commands containing "di".
			Using the shortcut after "| source" will give you a list of available sources.
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Fast Edit and Execute</div>
		</div>
		<div class="card-body maxvw-40">
			With <span class="badge badge-primary">CTRL</span> + <span class="badge badge-primary">Enter</span> 
			you can execute a query.<br>
			Using <span class="badge badge-primary">CTRL</span> +<span class="badge badge-primary">ALT</span> + <span class="badge badge-primary">Up</span>/<span class="badge badge-primary">Down</span>
			you can copy the selected lines.<br>
			Using <span class="badge badge-primary">ALT</span> + <span class="badge badge-primary">Up</span>/<span class="badge badge-primary">Down</span>
			you can move the selected lines up or down.
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Filtering</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=p-fDGXcPn5I">Youtube</a> </p>
			To do basic filtering of the records based on field values use the 'filter' command:
			<pre><code class="language-cfwquery">| source random records=10000
| filter 
   LASTNAME ~= ".*son$" 
   AND LIKES_TIRAMISU != false</code></pre>
   		Available Operators: == != &lt;= >= &lt; > ~= AND OR
		</div>
	</div>
	
</div>

<!-- =========================== SECOND ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Set Field Values</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://youtu.be/6aqmGm178Ws">Youtube</a> </p>
			
			To set the value of a field or add new fields use the 'set' command. Existing values will be overwritten:
			<pre><code class="language-cfwquery">| source random 
	records=100 
	type=series
| set 
	SQUARE=COUNT*COUNT
	CONCATENATE="Item: "+ITEM</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Rename, Move, Remove Fields</div>
		</div>
		<div class="card-body maxvw-40">
			Use the following commands to change the fields:
			<pre><code class="language-cfwquery">| source random 
| rename LAST_LOGIN = "Login Time"
| move before=ID INDEX, LIKES_TIRAMISU
| remove URL, LOCATION</code></pre>
			Use 'keep' command to remove all fields except for the ones to keep:
			<pre><code class="language-cfwquery">| source random 
| keep INDEX, FIRSTNAME</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Sorting</div>
		</div>
		<div class="card-body maxvw-40">
			Sorting records is achieved by using the 'sort' command and providing the fields to sort by:
			<pre><code class="language-cfwquery">| source random records=500
| sort FIRSTNAME, LASTNAME
	reverse=false 
	reversenulls=true</code></pre>
		</div>
	</div>
	
</div>

<!-- =========================== THIRD ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Unique Values</div>
		</div>
		<div class="card-body maxvw-40">
			You can get unique records using the 'distinct' command. Following gives you unique values by Lastname and Tiramisu preference:
			<pre><code class="language-cfwquery">| source random records=5000
| distinct 
	LASTNAME, LIKES_TIRAMISU
	trim=false 
| sort 
	LASTNAME, LIKES_TIRAMISU</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Statistics</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=veW82E2phE4">Youtube</a> </p>
			Use 'stats' command to create statistics for field values. Choose any field with a numerical value to create statistics from:
			<pre><code class="language-cfwquery">| source random records=10000
| stats 
    by=[LASTNAME, LIKES_TIRAMISU] 
    COUNT=count() 
	MIN=min(VALUE) 
	AVG=avg(VALUE) 
	MAX=max(VALUE)
	SUM=sum(VALUE)
	MEDIAN=median(VALUE)
	"90th"=perc(VALUE, 90)	
| sort LASTNAME</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Comments</div>
		</div>
		<div class="card-body maxvw-40">
			You can use hash for line comments, '/* ... */' for multiline comments or 'comment'/'off' command to make everything until the next pipe a comment:
			<pre><code class="language-cfwquery"># use hash for line comment
| source random records=879 
| off  
	"applies until next pipe"
	"same as off"
| top 20
| off distinct FIRSTNAME | tail 10
/* multiline comment
| display as=panels*/</code></pre>
		</div>
	</div>
</div>

<!-- =========================== FORTH ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Credentials</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=raeSbIi18Ks&t=15s">Youtube</a> </p>
			The <a href="../functions/function_credentials.html" data-manual-type="FUNCTION" data-manual-name="credentials">credentials()</a>-function can be used
			to read credentials provided by the website, and values prone to changes like URLs, from a central place for easier maintenance:
			<pre><code class="language-cfwquery">| source empty
| global CREDS = credentials( "myCreds" )
| set
	credentials = g(CREDS) # object with fields
	account = g(CREDS).account # get account
	password = g(CREDS).password # get password</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Time</div>
		</div>
		<div class="card-body maxvw-40">
			Time is mainly handled in milliseconds, and there are many function helping you with time. 
			See <a href="../general/300_query_time.html" data-manual-type="GENERAL" data-manual-name="300_query_time.html">Working with Time</a> to get a good overview about time handling.
			
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Objects and Arrays</div>  
		</div>
		<div class="card-body maxvw-40">
			This query language supports the concept of objects and arrays. 
			See <a href="../general/200_query_objects_arrays.html" data-manual-type="GENERAL" data-manual-name="200_query_objects_arrays.html">Using Object and Arrays</a> for detailed information about how to work with these data types.
			
		</div>
	</div>
</div>

<!-- ============================================================ -->
<!-- FORMATTING AND DISPLAY -->
<!-- formatfield, formatrecord, display, chart -->
<!-- ============================================================ -->
<h2>Formatting and Display</h2>

<!-- =========================== FIRST ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Formatting Fields</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=hMf2U8TuqVY">Youtube</a> </p>
			Use the 'formatfield' command to define how fields should be formatted.
			Use content assist(Ctrl+spacebar) to get a list of available formatters.
			Following formats the field 'VALUE' to be uppercase and have a prefix 
			and a suffix:
			<pre><code class="language-cfwquery">| source random
| formatfield 
	VALUE=uppercase
	VALUE=[prefix,"Mighty Balance: "]
	VALUE=[postfix," $"]
	</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Grouping Formats</div>
		</div>
		<div class="card-body maxvw-40">
			To apply the same formats to multiple fields, you can use arrays on both sides of the assignment. 
			Following adds a the formatters 'separators' and 'threshold' to the fields 'THOUSANDS,FLOAT,BIG_DECIMAL':
			<pre><code class="language-cfwquery">| source random type=numbers
| formatfield 
	[THOUSANDS,FLOAT,BIG_DECIMAL]=
		[
			 [separators]
			,['threshold'
				, 0
				, 1000
				, 1000^2
				, 1000^3
				, 1000^4
				, "text"
			]
		]</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Case Formatter</div>
		</div>
		<div class="card-body maxvw-40">
			The case formatter allows you to do highly specific formatting based on the fields value.
			The input alternates between a condition and a format. The first condition that matches will cause the format that follows it to be applied:
			<pre><code class="language-cfwquery">| source random type=various
| formatfield 
   STATUS=
   ['case', 
	"Warning", 
		"orange",
	["Excellent", "OR", "Good"], 
		[css, "color", "green"],
	[], # default case 
		[
			[css, "background", "darkred"],
			[css, "color", "white"],
			[css, "border", "5px dotted white"],
			[align, "center"]
		]
    ]</code></pre>
		</div>
	</div>
</div>

<!-- =========================== SECOND ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Format Record</div>
		</div>
		<div class="card-body maxvw-40">
		
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=xiC3hZPWnuc">Youtube</a> </p>
			
			Use the command 'formatrecord' to colorize the records based on conditions.
			The following checks the field VALUE and applies the default "cfw" threshold colors
			for the first condition that is matched. Also default formats for LIKES_TIRAMISU and URL 
			are disabled.
			<pre><code class="language-cfwquery">| source random records=1000
| formatrecord 
	[(VALUE >= 80), "cfw-red"] 
	[(VALUE >= 60), "cfw-orange"]  
	[(VALUE >= 40), "cfw-yellow", "purple"] 
	[(VALUE >= 20), "cfw-limegreen"] 
	[(VALUE >= 10), "cfw-green"] 
	[true, "cfw-gray"] 
| formatfield LIKES_TIRAMISU=none URL=none</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Format Record Again</div>
		</div>
		<div class="card-body maxvw-40">
			You can use any css color and hex colors too. Also your conditions can be as complex as you need them to be:
			<pre><code class="language-cfwquery">| source random records=1000
| remove _source
| formatrecord 
	[(FIRSTNAME ~='^He'), "#332288"] 
	[(VALUE >= 80 OR LIKES_TIRAMISU==false), "red"] 
	[(LIKES_TIRAMISU==true), "green"] 
	[true, "cfw-gray"]
| formatfield LIKES_TIRAMISU=none</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Choose Display</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=tAkI2MJoqB8&pp=0gcJCa0JAYcqIYzv">Youtube</a> </p>
		
			Use the display command to define which renderer to use. You have many options like: table, panels, cards, tiles, statuslist, statusbar, statusbarreverse, statusmap, csv, json, xml.
			<br/>Following query displays the data as panels, while using FIRSTNAME and LASTNAME for the panel header.
			<pre><code class="language-cfwquery">| source random records=100
| remove _source
| display 
	as=panels
	titlefields=[FIRSTNAME, LASTNAME]</code></pre>
		</div>
	</div>
</div>



<!-- =========================== THIRD ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Display: Tiles</div>
		</div>
		<div class="card-body maxvw-40">
			For displaying as tiles it often makes sense to not have any visible fields.
			This can be achieved by setting visible fields to an empty array:
			<pre><code class="language-cfwquery">| source random records=100
| display 
	as=tiles 
	menu=false 
	titlefields=[VALUE] 
	visiblefields=[]</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Display: Title Format</div>
		</div>
		<div class="card-body maxvw-40">
			For certain renderers you can specify title fields and a format.
			Use placeholders like {0}, {1}...{n} in a template string to create you7r title format:
			<pre><code class="language-cfwquery">| source random
| display as=panels  
    titlefields=[
    	INDEX
    	, FIRSTNAME
    	, LASTNAME
    ]
    titleformat="{0}: {2} {1}"</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Combine Everything</div>
		</div>
		<div class="card-body maxvw-40">
			You can combine the various formatting commands to get a highly customized view of your data.
			The following will add colors to the records, ads a percentage to the VALUE and displays it as tiles:
			<pre><code class="language-cfwquery">| source random records=100
| formatrecord 
	[(VALUE >= 80), "cfw-red"] 
	[(VALUE >= 40), "cfw-yellow"] 
	[(VALUE >= 0), "cfw-green"] 
| sort VALUE reverse=true
| formatfield 
	VALUE=postfix,"%" 
| display 
	as=tiles
	menu=false 
	titlefields=[VALUE] 
	visiblefields=[]</code></pre>
		</div>
	</div>
</div>

<!-- =========================== FORTH ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Charts</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=mzTP5OpVWMM&pp=0gcJCa0JAYcqIYzv">Youtube</a> </p>
		
			You can display your data in a chart using the chart-command.
			This command is very powerful, have a look at it's documentation.			
			<pre><code class="language-cfwquery">| source random records=100 type=series
| chart 
	by=[WAREHOUSE, ITEM]
	x=TIME 
	y=COUNT</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Display for Fields</div>
		</div>
		<div class="card-body maxvw-40">
			To apply a display to fields instead of the whole result, you can use the displayfields command.
			This is often combined with stats commands to create an array of records first.
			<pre><code class="language-cfwquery">| source random records =200 type=series
| formatrecord
	[(COUNT &lt; 20), "cfw-red"] 
	[true, "cfw-green"] 
| stats
	by=WAREHOUSE, CLASS, ITEM
	"Status Bar"=records() # creates array of records
| displayfields
	fields="Status Bar"
	as=statusbar
	height="20px"
	width="300px"</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Charts for Fields</div>
		</div>
		<div class="card-body maxvw-40">
			To apply a chart to fields instead of the whole result, you can use the chartfields command.
			This is often combined with stats commands to create an array of records first.
			<pre><code class="language-cfwquery">| source random records=100 type=series
| meta BY=[WAREHOUSE, ITEM]
| stats
	by=meta(BY)
	"Chart"=records() # creates array of records
| chartfields
	fields="Chart"
	by=meta(BY)
	type=sparkarea
	x=TIME		  y=COUNT
	height="50px" width="200px"</code></pre>
		</div>
	</div>
</div>

<!-- ============================================================ -->
<!-- SYNTAX -->
<!-- Strings, Operators, Functions, Arrays, Json, BinaryExpressions&Groups -->
<!-- ============================================================ -->
<h2>Syntax</h2>

<!-- =========================== FIRST ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Strings</div>
		</div>
		<div class="card-body maxvw-40">
			All of the following are string in the CFWQL Syntax:
			<pre><code class="language-cfwquery"># Strings
"I'm a string"
'I am another string' 
\`String in backticks\`
I_am_a_string
We are strings too</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Fieldnames</div>
		</div>
		<div class="card-body maxvw-40">
			Any string that matches a fieldname(case sensitive) will be replaced by the value of that field.
			Following example assigns the value of the field INDEX to 4 other fields. 
			The new field STRING will contain the string 'index' as it does not match the case.
			You can use the function literal() to not convert into field values:
			<pre><code class="language-cfwquery">| source random records=100
| set
	INDEX_A=INDEX
	INDEX_B="INDEX"
	INDEX_C='INDEX'
	INDEX_D=\`INDEX\`
	STRING=index
	LITERAL=literal("INDEX")
	</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Arrays</div>
		</div>
		<div class="card-body maxvw-40">
			Arrays can be represented in two different ways, with square braces and without. You can access an array value using an index in square braces:
			<pre><code class="language-cfwquery">| source random type=numbers records=3
| set
	ARRAY_A=1,2,3,5,6
	ARRAY_B=["a","b","c",true,42]
	ARRAY_C=[ [a,b,c], [1,2,3]  ]
	# returns array [1,2,3]
	# will finally be [1,"X",3]
	ARRAY_SUB=ARRAY_C[1]
	# clone will not be modified
	CLONE=clone(ARRAY_C[1])
	SUBVALUE=ARRAY_C[1][1] 	# returns "2"
	ARRAY_C[1][1]="X" # override "2" with "X"</code></pre>
		</div>
	</div>
</div>

<!-- =========================== SECOND ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">


	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Accessing Object Data</div>
		</div>
		<div class="card-body maxvw-40">
			The processed data can contain JSON objects. To access the data in these objects you can use the dot operator '.' like follows:
			<pre><code class="language-cfwquery">| source random type=various records=10
| keep GRAPH_DATA
| set
	X=GRAPH_DATA.x
	Y=GRAPH_DATA.y
	GRAPH_DATA_CLONE=clone(GRAPH_DATA)
	GRAPH_DATA.rounded.x=round(GRAPH_DATA.x,2)
	GRAPH_DATA.rounded.y=round(GRAPH_DATA.y,2)
| filter 
	GRAPH_DATA.rounded.x &lt;= 5</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Parameters</div>
		</div>
		<div class="card-body maxvw-40">
			<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=3lVQxsboyrM">Youtube</a> </p>
			You can handle parameters defined by the website using the command 'paramdefaults' and the function 'param':
			<pre><code class="language-cfwquery">| paramdefaults
	text="foo"
	hello="hello world"
| source empty
| set
	TEXT_VALUE = param('text')
	HELLO_VALUE = param('hello')
	BOOLEAN_VALUE = param('boolean')</code></pre>
		</div>
	</div>
	
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Subquery</div>
		</div>
		<div class="card-body maxvw-40">
			You can make subqueries using the subquery function. This allows you as well to fetch data from one datasource and get
			additional data from another datasource.
			<pre><code class="language-cfwquery">| source random records=10
| set 
	IS_BUSY = subquery(\`
		| source empty
		| set IS_BUSY=if(
			  endsWith("\`+LASTNAME+\`", "son")
			, true
			, false
		)
		| keep IS_BUSY
	\`) </code></pre>
		</div>
	</div>
	
	
</div>


<!-- ============================================================ -->
<!-- MULTIPLE QUERIES -->
<!-- ============================================================ -->
<h2>Multiple Queries and Results</h2>
<p>The query language can execute multiple queries at once and display their results. 
Displaying is done with rows and columns, while this can be controlled with the globals property "multidisplay" and 
for each query with the metadata "multipercent". There are various commands to work with the results of multiple queries.</p>

<p><b>Video Tutorial:&nbsp;</b> <a href="https://youtu.be/JoBFBq_Lp4s">Youtube</a> </p>
		

<!-- =========================== FIRST ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Multiple Queries</div>
		</div>
		<div class="card-body maxvw-40">
			Use a semicolon to end a query and start a new one. The results will be displayed after each other:
			<pre><code class="language-cfwquery">| source random records = 3
; # End Query and start a new one
| source random records = 7</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Multiple Columns</div>
		</div>
		<div class="card-body maxvw-40">
			Set the globals property "multidisplay" to a number to set the number of columns the results should be displayed in.
			
			<pre><code class="language-cfwquery"># display results in 2 columns
| globals multidisplay = 2
| source random 
; | source random  
	</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Variable Column Width</div>
		</div>
		<div class="card-body maxvw-40">
			Set "multidisplay" to an array of numbers that define the ratio between the columns.
			Can be percentages but doesn't have to
			<pre><code class="language-cfwquery"># display results in 2 columns with 30% and 70% width
| globals multidisplay = [30, 70]
| source random 
; | source random  </code></pre>
		</div>
	</div>
</div>

<!-- =========================== SECOND ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Custom Display for each Query</div>
		</div>
		<div class="card-body maxvw-40">
			Set "multidisplay = true" and set the metadata "multipercent"  to define a custom amount of columns every row.
			Each row get's filled up until it's width reaches 100%. Here is an example that makes one rwo with two results 
			and one row with one result:
			<pre><code class="language-cfwquery"># display results in 2 columns
| globals multidisplay = true
| meta multipercent = 30 | source random records = 5
; | meta multipercent = 70  | source random  records = 5
; | meta multipercent = 100  | source random  records = 5</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Mimic Query</div>
		</div>
		<div class="card-body maxvw-40">
			To reuse a query, you can use the mimic command. Mimic will basically insert the commands of a query at the place of mimic:
			<pre><code class="language-cfwquery">| meta name = "fetchData" 
| source random records = 5
; # execute same query with mimic
| mimic name = "fetchData" </code></pre>
		</div>
	</div>
	
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Query Template</div>
		</div>
		<div class="card-body maxvw-40">
			You can define a query as a template by setting the metadata "template = true" and using the mimic command to execute it
			with different metadata.
			<pre><code class="language-cfwquery"># Make a template but do not execute
| meta name = "fetchData" 
	   template = true 
| source random records = meta(records)
; 
| meta records = 4
| mimic name = "fetchData" 
; 
| meta records = 8
| mimic name = "fetchData" </code></pre>
		</div>
	</div>
	
</div>

<!-- =========================== THIRD ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Copy And Remove Results</div>
		</div>
		<div class="card-body maxvw-40">
			To save time, you can fetch data once and then copy the result of a query.
			Useful when you manipulate the same base data in different ways or if you want to display it differently(like chart + table):
			<pre><code class="language-cfwquery"># display results in 2 columns
| globals multidisplay = 2
| meta name = "data"
| source random records = 500
; | resultcopy "data" | stats by="FIRSTNAME" count()
; | resultcopy "data" | stats by="LASTNAME" count()
  | resultremove "data"</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Joining Results</div>
		</div>
		<div class="card-body maxvw-40">
			You can join two results using the resultjoin command. This works very similar to an SQL join.
			<pre><code class="language-cfwquery">  | source random | keep INDEX, FIRSTNAME 
; | source random | keep INDEX, LASTNAME 
; | resultjoin
	on=INDEX 
	join=inner</code></pre>
		</div>
	</div>
	
	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Concatenate Results</div>
		</div>
		<div class="card-body maxvw-40">
			You can concatenate results together using the resultconcat command. You can either concatenate all
			previous results (like in the example), or define names of results you want to concatenate.
			<pre><code class="language-cfwquery">  | source random records=1
; | source random records=2
; | source random records=4
; | resultconcat </code></pre>
		</div>
	</div>
	
</div>
<!-- =========================== FORTH ROW ================================= -->
<div class="d-flex flex-row page-break-avoid">

	<div class="card flex-grow-1">
		<div class="card-header pt-1 pb-1">
			<div>Compare  Results</div>
		</div>
		<div class="card-body maxvw-40">
			You can compare two results very fast by using the resultcompare command:
			<pre><code class="language-cfwquery">| source random records=10000		
| stats	by=[FIRSTNAME, LIKES_TIRAMISU]		
		COUNT=count(VALUE)
		VALUE=avg(VALUE)
; | mimic # make a second result
; | resultcompare # compare previous two results
		by=[FIRSTNAME, LIKES_TIRAMISU]</code></pre>
		</div>
	</div>
	
</div>
`, "general/200_query_objects_arrays.html": `<h1>Using Objects and Arrays</h1>
<p>
	The query language supports the creation and use of objects and arrays (further in this text 'objects' will include arrays too).
	This can be helpful in use cases like  fetching data from sources returning JSON structures, 
	or when using the API to execute queries and structuring the returned result.
</p>

<h2>Formatting Objects</h2>
<p>For easier reading of objects, you can use the formatfield-command to format an object as a list:
</p>
<pre><code class="language-cfwquery">| source random records=10 type=various
| keep GRAPH_DATA
| formatfield 
	GRAPH_DATA = ['list', "bullets", "10px", false]</code></pre>
	
<h2>Check Type and Parsing JSON</h2>
<p>Objects are printed as strings by default, what makes it hard to see if they are of type string or are actual objects.
You can use the type()-function to print the data type, and use the tojson()-function to convert to an object.
If you pass an object to the function it will return the object unchanged, what makes it useful if you don't know if it is still a string or already an object.
</p>
<pre><code class="language-cfwquery">| source empty
| set 
	MESSAGE = '{index: 1, message:"Hello World"}'
	TYPE = type(MESSAGE)   # returns 'string'
	
	# ================================
	OBJECT=tojson(MESSAGE) 
	OBJECT_TYPE = TYPE = type(OBJECT) # returns 'object'
	
	# ================================
	ARRAY=tojson('[1,2,3, "a", "b", "c", true, false]')
	ARRAY_TYPE = TYPE = type(ARRAY) # returns 'array'</code></pre>

<h2>Unboxing Objects</h2>
<p>To convert all the members of an object into fields, or entries of an array to rows, use the <a href="../commands/command_unbox.html" data-manual-type="COMMAND" data-manual-name="unbox">unbox</a> command:</p>
<pre><code class="language-cfwquery">| source empty
| set
  object = {index: 1, message:"Hello World"}
  array = [null, one, true, "three"]
| unbox replace=false
	object # converts fields to columns
	array # converts each entry to a new row</code></pre>

	
<h2>Creating Objects</h2>
<p>You can create your own objects for every record using curly braces'{}'.
Here an example on how to do that:
</p>
<pre><code class="language-cfwquery">| source empty records=10
| set
  #########################################
  # Static Objects
  #########################################
  # Following will parse everything inside {...} as string and converts it to an object.
  # functions and fields will not be resolved, e.g. 'index' will be string "INDEX", not the value of the field before 
  staticobject = {id: 0, name: "Tereza", makes_tiramisu: true, index: INDEX}
  #########################################
  # Dynamic Objects
  #########################################
  # create an empty object, afterwards you can add data using the dot-operator
  object = {}
  object.index = INDEX # will take value from index
  object.url = "https://www.clickme4tiramisu.com/id="+ID+"&amp;firstname="+encode(FIRSTNAME)
  object.percent = random()
  object.float = randomFloat()
  object.category = randomFrom(['X', 'Y', 'Z'])
  object.isIsness = randomFrom([true, false, null])
  object.subobject.value = randomFrom([111, 222, 333])
  #########################################
  # Object Function
  #########################################
  functionObject = 
  		object(
  			"id", 22
  			"name", "Roberta"
  			"likesPannaCotta", true
  			"status", null
  			"tags", ["beauty", "italian", "model", "dancer"]
  			"attributes", object("height", 172, "eyeColor", "green" )
  		)
| formatfield 
	fields() = ['list', "bullets", "10px", false]</code></pre>


<h2>Accessing Object Members</h2>
<p>To access or overwrite the value of an object member, you can use the dot-operator:</p>
<pre><code class="language-cfwquery">| source random type=various records=10
| keep GRAPH_DATA
| set
	X=GRAPH_DATA.x # assign value of member "GRAPH_DATA.x" to "X"
	Y=GRAPH_DATA.y # assign value of member "GRAPH_DATA.y" to "Y"
	MULTIPLIED = (GRAPH_DATA.x * GRAPH_DATA.y) # use in math
	GRAPH_DATA_REF = GRAPH_DATA # creates a reference to the object(affected by changes to original)
	GRAPH_DATA_CLONE = clone(GRAPH_DATA) # create a clone of the object(not affected by changes to original)
	GRAPH_DATA.rounded.x = round(GRAPH_DATA.x, 2) # physically forms the number so it rolls down a hill
	GRAPH_DATA.rounded.y = round(GRAPH_DATA.y, 2) # might make a circle around the number, or just makes a circle and ignores the number
| filter 
	(GRAPH_DATA.rounded.x &lt;= 5) # use with operators
| formatfield
	[Y, MULTIPLIED] = ['decimals', 2] # just some formatting
	# [GRAPH_DATA.y] = ['decimals', 2] # this does not work</code></pre>


<h2>Accessing Object Members with Fieldnames</h2>
<p>In case you want to read the member name of the object from a record field, use '.[fieldname]' to access the member.
Following query gets a random member name and accesses its value with the '.[randomName]' operator:</p>
<pre><code class="language-cfwquery">| source empty records= 100
| set
  index = count()
  #########################################
  # Prepare Object
  #########################################
  object = {}
  object.percent = random()
  object.float = randomFloat()
  object.category = randomFrom(['X', 'Y', 'Z'])
  object.subobject.value = randomFrom([111, 222, 333])
  #########################################
  # Random from Object
  #########################################
  randomName = randomFrom(object) # get a random member name from the object (either: percent | float | category | subobject)
  memberValue = object.[randomName] # get the value of the random member
  memberSubValue = object.[randomName].value # access a value of a sub object</code></pre>
 
<h2>Accessing Object Members with Functions</h2>
<p>When you use functions and the return value is an object or array, you can access members directly.
Also you can use function return values inside of access expressions:</p>
<pre><code class="language-cfwquery">| paramdefaults
	object = {"test": "hello"}
	array = ["hello", "World"]
	favoriteField = "favorite"
	objectField = "object"
| source empty
| set
	###################################################
  	# Access member from function return value
  	###################################################
	OBJECT = param(object).test 				# returns "hello"
	OBJECT_B = param(object)[test]				# returns "hello"
	OBJECT_C = param(object).[test]				# returns "hello"
	ARRAY = param(array)[1] 					# returns "World"
	ARRAY_B = param(array).[1] 					# returns "World"
	###################################################
  	# Use function return value in access expression
 	###################################################
	temp = {"favorite": "tiramisu", "object": { "sub": 42  } }
	FUNC_ACCESS = temp.param(favoriteField)			# returns "tiramisu"
	FUNC_SUBACCESS = temp.param(objectField).sub	# returns 42	</code></pre>
	

<h3>Assigning Values to Arrays</h3>
<p>In case you need to assign values to arrays, you can do that as well.
Be aware that if the index is out of bounds, the assignment will add the value at the end of the array.
Here is an example on how to create your own array in a global variable:</p>
<pre><code class="language-cfwquery">| source random records = 3
| keep FIRSTNAME, LASTNAME
| globals ARRAY = []
| set 
	g(ARRAY)[count()] = "A"+count() 
	length = length( g(ARRAY) )
	test =  g(ARRAY)[count()]</code></pre>
`, "general/300_query_time.html": `<h1>Working with Time</h1>
<p>
	This page gives you an overview how to work with time in queries.
</p>

<h2>Use Milliseconds</h2>
<p>To work with time in this query language, one thing that should be known is that close to all time operations are done in milliseconds.
Therefore, if you have any other time format, you might first need to convert it like this: </p>
<pre><code class="language-cfwquery">| source empty
| set
	stringToMillis = timeparse("yyyy-MM-dd HH:mm:ss", "2020-02-20 20:20:20") 
	secondsToMillis = 1582230020 * 1000
	nanosToMillis = 1582230020000000000 / 1000000
	# etc...</code></pre>
	


<h2>Time Functions</h2>
<p>You can find the functions that can be used to manipulate time in the list of functions, most of them have a name that starts with "time", "interval", "earliest" or "latest".
</p>


<h2>Inserting Time</h2>
<p>
To insert the selected timeframe into your web requests and similar, you can use the functions earliest() and latest():
</p>
<pre><code class="language-cfwquery">| source web
	url = "https://api.example.com/measurements"
		+ "?from=" + encode(earliest("yyyy-MM-dd HH:mm:ss"))
		+ "&amp;to=" + encode(latest("yyyy-MM-dd HH:mm:ss"))</code></pre>



<h2>Time Formatting - Keep Milliseconds in Export</h2>
<p>For formatting time in the browser, but having milliseconds in exports, you can use the command <a href="../commands/command_formatfield.html" data-manual-type="COMMAND" data-manual-name="formatfield">formatfield</a>. 
There are two formatters called 'date' and 'timestamp' to specify time formats, for example:
</p>
<pre><code class="language-cfwquery">| source random 
| set
	LOGIN_TIME = LAST_LOGIN
| formatfield 
	LAST_LOGIN=date
	LOGIN_TIME =[timestamp, "HH:mm:ss"]
	TIME=timestamp
| keep FIRSTNAME, LAST_LOGIN, LOGIN_TIME, TIME
| display download = true</code></pre>



<h2>Time Formatting - Formatted in Export</h2>
<p>For formatting time while the query is executed, and having formatted time in exports, you can 
use the function <a href="../functions/function_timeformat.html" data-manual-type="FUNCTION" data-manual-name="timeformat">timeformat</a>: 
</p>
<pre><code class="language-cfwquery">| source random 
| set
	LAST_LOGIN = timeformat("yyyy-MM-dd'T'HH:mm:ss", LAST_LOGIN )
	TIME = timeformat("yyyy-MM-dd'T'HH:mm:ss", TIME )
| display download = true</code></pre>



<h2>Get Selected Duration</h2>
<p>To get the duration of the selected timeframe, you can use the function <a href="../functions/function_timeframeDuration.html" data-manual-type="FUNCTION" data-manual-name="timeframeDuration">timeframeDuration</a>.
This was introduced as some API calls are easier created by providing an offset of the duration instead of making an offset of the whole timeframe and making a second call.
</p>
<pre><code class="language-cfwquery">| source empty
| set
	seconds = timeframeDuration('s') + "s"
	minutes = timeframeDuration('m') + "m"
	hours = timeframeDuration('h') + "h"</code></pre>









<h2>Time Zones</h2>
<p>Milliseconds are always the time since 1970-01-01 00:00:00 UTC, they do not depend on a time zone. This is what time functions return if no format is given.</p>
<p>The functions earliest(), latest(), now() and timeformat() use the time zone of the browser when a format is given. To format the time in UTC, set the parameter useUTC to true:
</p>
<pre><code class="language-cfwquery">| source empty
| set
	millis = now()
	browserTime = now("yyyy-MM-dd HH:mm:ss")
	utcTime = now("yyyy-MM-dd HH:mm:ss", 0, "m", true)
	utcTimeformat = timeformat("yyyy-MM-dd HH:mm:ss", millis, true)</code></pre>

<p>Other functions still work with UTC: timeparse() reads a text as UTC, and functions like timeround() and timetruncate() calculate the start of a day in UTC. Set useUTC to true to format their results without a difference in the hours.
The website can choose another time zone for the calculation, but not for timeparse(), with CFWQuery.setTimezone().</p>
`, "general/800_query_specialcases.html": `<h1>Special Cases</h1>
<p>
	This page shows some special things you can do with queries.
</p>

<h2>Using Emojis in Queries</h2>
<p>You can use emojis in queries. Following displays the status of records as emojis:
</p>
<pre><code class="language-cfwquery">| source random records = 100
| set
	emoji = case( 
				(VALUE &lt; 20), "😍"
				(VALUE &lt; 40), "😃"
				(VALUE &lt; 60), "🤨"
				(VALUE &lt; 80), "😱"
				true, "💩"
			)
| sort VALUE
| formatfield emoji = ['css', "padding", "0px"]
| display 
	as=tiles 
	titlefields=[emoji] 
	visiblefields=[]
	menu = false
	# zoom &amp; sizefactor used to hack away some padding
	zoom = 30
	settings = {sizefactor: 3}</code></pre>
`, "general/900_query_api.html": `<h1>JavaScript API</h1>
<p>Everything is available in the global variable CFWQuery, after the file cfwquery-core.js has been loaded.
Results, the editor and the manual also need the styles in the file cfwquery.css, and the external libraries.
The file cfwquery-bundle.js contains all of this, no other file is needed.
The names in curly braces are placeholders.</p>


<h2>Execute a Query</h2>
<pre><code class="language-javascript">let result = new CFWQuery("| source direct | filter FIRSTNAME == param('filterName') | display as=param('displayAs')")
	.data([
		  { "FIRSTNAME": "Juno", "VALUE": 29 }
		, { "FIRSTNAME": "Minerva", "VALUE": 68 }
	])
	.param("filterName", "Minerva")
	.param("displayAs", "table")
	.execute();</code></pre>

<table>
	<thead><tr><th>Method</th><th>Description</th></tr></thead>
	<tbody>
		<tr><td><code>new CFWQuery(query)</code></td><td>Creates a query out of a string. An object { queryString: "..." } is possible too.</td></tr>
		<tr><td><code>.data(data)</code></td><td>The data for the source "direct": an array of objects, a single object, or a string with a text like CSV, JSON or XML. The parameter 'as' of the source defines how a string is parsed.</td></tr>
		<tr><td><code>.param(key, value)</code></td><td>Sets a parameter. It is read in the query with param('key'), and also replaces the placeholder &#36;key&#36;. See Security below.</td></tr>
		<tr><td><code>.params({key: value, ...})</code></td><td>Sets multiple parameters.</td></tr>
		<tr><td><code>.timeframe(earliest, latest)</code></td><td>Sets the time frame. Both times can be milliseconds since epoch, a Date or an object of Moment.js. Without latest, the time frame ends now. The default are the last 30 minutes.</td></tr>
		<tr><td><code>.timeframe(settings)</code></td><td>Sets the time frame with an object, either { offset: "2-h" } or { earliest: ..., latest: ... }. Units for the offset: s, m, h, d, M (months), y.</td></tr>
		<tr><td><code>.timeframe(timeframe)</code></td><td>Sets the time frame with an instance of CFWQuery.CFWTimeframe, for example new CFWQuery.CFWTimeframe().setOffset(2, "h"). It also has the methods setEarliest(time) and setLatest(time), with a Date or milliseconds.</td></tr>
		<tr><td><code>.execute()</code></td><td>Executes the query and returns the result.</td></tr>
		<tr><td><code>.execute(targetElement)</code></td><td>Also shows the result in the element. The element can be a DOM element, a jQuery object or a CSS selector.</td></tr>
		<tr><td><code>.executeAsync(targetElement)</code></td><td>Same as execute(), but returns a Promise with the result. The page still reacts while the query is running or waits for a web server.</td></tr>
	</tbody>
</table>


<h2>Result</h2>
<pre><code class="language-javascript">{
	// false if the query could not be parsed
	"success": true,
	// types: INFO, SUCCESS, WARNING, ERROR
	"messages": [ { "type": "INFO", "message": "Value is: 43" } ],
	// one element for every query, queries are separated by semicolon
	"payload": [
		{
			// set with the commands globals and metadata
			"globals": { "myGlobal": "globalsInfo" },
			"metadata": { "myMetaInfo": "metaInfo" },
			// set with commands like display, chart and formatfield
			"displaySettings": { "as": "table" },
			"detectedFields": [ "FIRSTNAME", "VALUE" ],
			"execTimeMillis": 5,
			"records": [ { "FIRSTNAME": "Minerva", "VALUE": 68 } ],
			"resultCount": 1
		}
	]
}</code></pre>
<p>Mistakes in a query never throw an exception, they are added to the messages. If the query could not be parsed, "success" is false and the payload contains a table with details about the position of the mistake. It is displayed like every other result.
Exceptions are only thrown for a wrong usage of the API, for example if the target element does not exist.</p>


<h2>Show a Result</h2>
<pre><code class="language-javascript">let result = new CFWQuery("| source random | display as=panels").execute();
// ... do something with the result
CFWQuery.render("#target", result);</code></pre>
<p>Showing results needs the libraries jQuery and Moment.js. The command chart also needs Chart.js. If a library is missing, a message with the address of the library is shown. Executing queries without showing the result does not need any library.</p>


<h2>Editor</h2>
<p>Places an editor and an area for the results into an element. Needs CodeMirror 5:</p>
<pre><code class="language-javascript">const editor = CFWQuery.createEditor("#container", {
	  query: "| source direct | filter VALUE &gt; param('min')"
	, execute: true
	, data: myArray
	, params: { min: 10 }
	, timeframe: { offset: "1-d" }
	, resultElement: "#anotherElement"
	, onResult: result =&gt; console.log(result)
});</code></pre>
<p>All options can be left away. The returned object has the methods execute(), getQuery(), setQuery(query), setOptions(options), getTimeframe(), toggleFullscreen(), openHistory(), copyLink(), focus() and destroy().</p>
<ul>
	<li><b>Ctrl + Space:&nbsp;</b> Content assist</li>
	<li><b>Ctrl + Enter:&nbsp;</b> Execute the query</li>
	<li><b>Ctrl + Alt + Up/Down:&nbsp;</b> Duplicate the selected lines</li>
	<li><b>Alt + Up/Down:&nbsp;</b> Move the selected lines</li>
	<li><b>Esc, then Tab:&nbsp;</b> Leave the editor with the keyboard</li>
</ul>
<p>The time frame picker next to the button "Execute" defines the earliest and the latest time for the query. The user can choose a preset, any other offset from now or a custom time, and shift it with the arrows. The query is then executed again.</p>
<ul>
	<li><b>timeframe:&nbsp;</b> The option for the initial value, the default is the last hour. To change it later, use editor.setOptions({ timeframe: { offset: "7-d" } }).</li>
	<li><b>timeframePicker: false:&nbsp;</b> Hides the picker. The website defines the time frame with the option timeframe, and the default are the last 30 minutes.</li>
	<li><b>createQuery:&nbsp;</b> An own function(queryString) that returns the CFWQuery to execute, instead of the options data and params. If it sets a time frame, this one is used until another one is chosen.</li>
</ul>
<p>The button "History" shows the last 500 executed queries, with one button to execute and one to edit them. "Execute" shows the results above the lower half of the page, the history stays open and the editor is not changed. The queries are saved in the localStorage of the browser, separately for every domain, and are still there after the page is loaded again.</p>
<ul>
	<li><b>history: false:&nbsp;</b> Hides the button and does not save any queries. Use this if your users write passwords into queries, everything is saved as readable text.</li>
</ul>

<p>The button "Copy Link" copies the address of the page with the additional parameter <code>cfwquery</code>, which contains the query. When somebody opens this link, the first editor that is created on the page contains the query, instead of the one in the option query. It is not executed until the user does it, because a link can come from anybody. The link does not contain the option data and the selected time frame.</p>


<h2>Manual</h2>
<p>Shows this manual with the list of all pages, the search and the filter, either in an element of the page or in a window. Needs the file cfwquery-manual.js, loaded after cfwquery-core.js, and jQuery. With CodeMirror the examples have colors:</p>
<pre><code class="language-javascript">CFWQuery.renderManual("#manual");
CFWQuery.openManual();</code></pre>
<p>Both have the same options, and all of them can be left away:</p>
<pre><code class="language-javascript">CFWQuery.renderManual("#manual", {
	// page to start with. Types: GENERAL, SOURCE, COMMAND, FUNCTION
	  type: "COMMAND"
	, name: "sort"
	// adds a button "Try it" to the examples
	, onTry: query =&gt; editor.setQuery(query)
});</code></pre>
<p>The method openManual() returns a function that closes the window.</p>
<p>As long as the manual is visible, the address of the browser is a link to the page that is shown, for example <code>?cfwqueryPage=command|sort</code>. The parameter is removed when the manual is closed, hidden or removed from the page. A website that is opened with such a link shows the page with renderManual(), or in a window if it has no visible manual.</p>
<p>Without the file cfwquery-manual.js, openManual() and the buttons of the editor open the same page on the website of the project in a new tab, and renderManual() throws an error.</p>


<h2>Hooks</h2>
<p>In the Java application, some commands and functions use data of the server. In a browser, the website has to provide this data with functions.
Without the needed function, the result contains an error message.</p>
<table>
	<thead><tr><th>Hook</th><th>Used by</th><th>Returns</th></tr></thead>
	<tbody>
		<tr><td><code>file(id)</code></td><td>fileCSV(), fileJson(), fileString()</td><td>The content as a string</td></tr>
		<tr><td><code>excel(id, sheetName, hasHeader)</code></td><td>fileExcel()</td><td>The rows as an array of objects</td></tr>
		<tr><td><code>storedQuery(id)</code></td><td>stored</td><td>The query as a string</td></tr>
		<tr><td><code>credentials(idOrName)</code></td><td>credentials()</td><td>An object with fields like account and password</td></tr>
		<tr><td><code>user(usernameOrMail)</code></td><td>userdata()</td><td>An object with id, username, firstname, lastname, email and status</td></tr>
		<tr><td><code>hasPermission(permission)</code></td><td>Sources, commands and functions that need a permission</td><td>true or false. Without this hook, everything is permitted</td></tr>
		<tr><td><code>listFiles()</code>, <code>listStoredQueries()</code>, <code>listCredentials()</code></td><td>Content assist</td><td>An array of { id, name }</td></tr>
	</tbody>
</table>
<pre><code class="language-javascript">CFWQuery.setHooks({ file: id =&gt; myFiles[id] ?? null });</code></pre>
<p>Hooks have to return the data directly and not as a promise, return null if something does not exist.</p>
<p>The hook hasPermission() is asked for the needed permission, like "Web Extensions" for the source web, and also for "Query: Admin". A user with "Query: Admin" can use everything, so the hook has to return false for both to deny something.
A permission is not a protection: a user of the page can change everything that runs in the browser.</p>


<h2>Settings</h2>
<ul>
	<li><b>CFWQuery.setConfig(name, value):&nbsp;</b> Changes a limit: "Fetch Limit Default" (50000), "Fetch Limit Max" (250000), "Query Record Limit" (500000), "Query Command Limit" (30), "Query Time Limit" (180 seconds).</li>
	<li><b>CFWQuery.setTimezone(timezone):&nbsp;</b> The time zone in which functions like timeround() and timetruncate() calculate: "UTC" (default), "local" for the one of the browser, or a name like "Europe/Zurich". Has no effect on formatted times, they are in the time zone of the browser.</li>
	<li><b>CFWQuery.setLibraries(libraries):&nbsp;</b> For websites with a bundler, where libraries are not global variables: { jQuery, moment, Chart, CodeMirror }.</li>
	<li><b>CFWQuery.enableConsole():&nbsp;</b> Writes messages and exceptions to the console of the browser.</li>
</ul>


<h2>Own Components</h2>
<p>CFWQuery.internals contains the classes of the query engine. To add an own function, extend the class CFWQueryFunction and register it with CFWQueryRegistry.registerFunction(new MyFunction(null)). Sources and commands work the same way.
The files in the folder src are examples for all of them.</p>


<h2>Security</h2>
<ul>
	<li>Values are shown as text. A record can't add HTML or scripts to the page, and links are only created for safe addresses.</li>
	<li>A query is never executed as JavaScript.</li>
	<li>The value of a placeholder like &#36;name&#36; becomes a part of the query. Use the function param('name') for values that are entered by a user: with this function, a value stays a value.</li>
	<li>A query can send requests with the source web. Do not execute queries of people you do not trust.</li>
</ul>
`, "sources/source_csv.html": '<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=1aXFrUvWdiM&t=1s">Youtube</a> </p>\n\n<p>\n	The csv source takes csv data with a header line and converts it into records.\n	By default the values are separated by a comma \',\'.\n	\n</p>\n\n<p>A simple query that takes very simple csv input:</p>\n<pre><code class="language-cfwquery">| source csv \ndata=`\nid,item\n1,apple\n2,orange\n3, strawberry\n`</code></pre>\n\n<p>You can define a separator and use quotes to include separators in values:</p>\n<pre><code class="language-cfwquery">| source csv \nseparator=";"\ndata=`\n	id;item\n	1;"tiramisu"\n	2;"i;scream"\n	3;"\\"   panna cotta    \\""\n`</code></pre>\n\n\n<p>You can use multiple characters for a separator:</p>\n<pre><code class="language-cfwquery">| source csv \nseparator="---"\ndata=`\n	id---character---boolean\n	1---a---true\n	2---b---false\n	3---c---true\n`</code></pre>\n', "sources/source_direct.html": `<p>The source direct uses JavaScript objects, or a text like CSV, that have been passed to the query with the method data().
It only exists in the JavaScript version of the query language.</p>

<p>The following code filters an array of objects:</p>
<pre><code class="language-javascript">let result = new CFWQuery("| source direct | filter VALUE &gt;= 40 | sort VALUE")
	.data([
		  { "FIRSTNAME": "Juno", "VALUE": 29 }
		, { "FIRSTNAME": "Venus", "VALUE": 46 }
		, { "FIRSTNAME": "Minerva", "VALUE": 68 }
	])
	.execute();</code></pre>

<p>In an editor, the data is defined with the option 'data':</p>
<pre><code class="language-javascript">CFWQuery.createEditor("#container", { query: "| source direct", data: myArray });</code></pre>


<h2>Supported Data</h2>
<ul>
	<li><b>Array of objects:&nbsp;</b> Every object is a record. Values that are not objects are ignored, a warning tells how many.</li>
	<li><b>Single object:&nbsp;</b> Is handled as one record.</li>
	<li><b>Text:&nbsp;</b> A string that contains CSV, JSON, XML or any other text. The parameter 'as' defines how it is parsed.</li>
	<li><b>Values in the objects:&nbsp;</b> Strings, numbers, booleans, null, arrays and objects. Functions, and fields without a defined value, are left away. Dates become milliseconds since epoch, NaN and Infinity become null.</li>
</ul>
<p>The data is copied, queries never change the original objects. If no data or an empty text has been passed, the source does not return any records and adds a warning to the messages.</p>


<h2>Parse a Text</h2>
<p>If the data is a string, the source tries to determine if it is JSON, CSV or XML:</p>
<pre><code class="language-javascript">let csv = \`NAME,VALUE
Juno,29
Pan,68\`;

new CFWQuery("| source direct | sort VALUE").data(csv).execute();</code></pre>

<p>Use the parameter 'as' to define how the text is parsed:</p>
<pre><code class="language-javascript">new CFWQuery("| source direct as=lines").data("first line\\nsecond line").execute();</code></pre>

<p>The following options are available for the parameter 'as'(Default: auto):</p>
<ul>
	<li><b>auto:&nbsp;</b> Determine if the text is JSON, CSV or XML, and use 'plain' if it is none of them.</li>
	<li><b>csv:&nbsp;</b> Parse the text as comma-separated-values(CSV). The first line has to contain the names of the fields. All values are strings.</li>
	<li><b>html:&nbsp;</b> Parse the text as HTML and convert it into a flat table.</li>
	<li><b>htmltables:&nbsp;</b> Parse the text as HTML and extract all table data found in the HTML.</li>
	<li><b>htmltree:&nbsp;</b> Parse the text as HTML and convert it into a json structure.</li>
	<li><b>http:&nbsp;</b> Same as 'plain'. A text does not have a HTTP status or headers, unlike the response of the source web.</li>
	<li><b>json:&nbsp;</b> Parse the whole text as a json object or array.</li>
	<li><b>jsonlines:&nbsp;</b> Parse each line of the text as a json object.</li>
	<li><b>lines:&nbsp;</b> Return every line as its own record, with the field 'line'.</li>
	<li><b>plain:&nbsp;</b> Return a single record with the whole text in the field 'result'.</li>
	<li><b>xml:&nbsp;</b> Parse the text as XML and convert it into a flat table.</li>
	<li><b>xmltree:&nbsp;</b> Parse the text as XML and convert it into a json structure.</li>
</ul>
<p>The parameter 'as' is only used for a text. JavaScript objects and arrays are always used as they are.</p>

<p>CSV with another separator than a comma needs the parameter csvSeparator:</p>
<pre><code class="language-cfwquery">| source direct
	as = csv
	csvSeparator = ";"</code></pre>


<h2>How Auto Works</h2>
<ul>
	<li><b>JSON:&nbsp;</b> The text starts with { or [ and is one valid object or array. For multiple lines with one object each, use as=jsonlines.</li>
	<li><b>XML:&nbsp;</b> The text starts with &lt; and is valid XML. HTML is often not valid XML, use as=html for it.</li>
	<li><b>CSV:&nbsp;</b> The first line has at least two different names, there is at least one more line, and all lines have the same number of values. A text with exactly one comma in every line looks the same, use as=plain or as=lines for it.</li>
	<li><b>Everything else:&nbsp;</b> Is parsed as 'plain'. The messages contain a warning, and the suggestion to set the parameter 'as'.</li>
</ul>


<h2>Use Data Multiple Times</h2>
<p>All queries of a query string can use the data, the source can also be used multiple times:</p>
<pre><code class="language-cfwquery">| source direct
| stats by=FIRSTNAME COUNT=count()
;
| source direct
| display as=json</code></pre>


<h2>Filter by Time</h2>
<p>By default, the time frame of the query is ignored. With the parameter timefield, only records in the time frame are returned.
The parameter timeformat is needed if the time is not in milliseconds since epoch:</p>
<pre><code class="language-cfwquery">| source direct
	timefield = "TIME"
	timeformat = "yyyy-MM-dd'T'HH:mm:ss"</code></pre>
<pre><code class="language-javascript">new CFWQuery(query)
	.data([ { "TIME": "2026-02-02T12:10:00", "VALUE": 1 } ])
	.timeframe({ earliest: new Date("2026-02-01"), latest: new Date("2026-03-01") })
	.execute();</code></pre>
`, "sources/source_empty.html": '<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=uGfe_SkAzsQ">Youtube</a> </p>\n\n<p>The empty source creates empty records that you can fill with data yourself. Useful for demo purposes or creating your own labels in combination with the query widget.</p>\n\n<p>The following query creates 1 empty record:</p>\n<pre><code class="language-cfwquery">source empty</code></pre>\n\n\n<p>Example on how to create 88 records and fill them with data:</p>\n<pre><code class="language-cfwquery">| source empty records=88\n| set \n	# add your own Values\n	INDEX=count()\n	MESSAGE="Hello World! #happyplanet #eattiramisu"\n	ENCODED=encode(MESSAGE)\n	LINK="https://cfw.message.sample/query?id="+INDEX+"&message="+ENCODED</code></pre>\n', "sources/source_json.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=1aXFrUvWdiM&t=1s">Youtube</a> </p>

<p>This source is parsing a JSON string. It is useful if you need to parse custom data.</p>

<p>Following is a basic example how to use the source. use the parameter data to specify an array of :</p>

<pre><code class="language-cfwquery">source json data='
[ {"FIRSTNAME": "Serena", "LASTNAME": "Aloha",        "LIKES_TIRAMISU": true, "TIME": 1649957893200},
 ,{"FIRSTNAME": "Alena", "LASTNAME": "Konnichiwa",    "LIKES_TIRAMISU": false, "TIME": 1649957893200},
 ,{"FIRSTNAME": "Kassandra", "LASTNAME": "Ciaobella", "LIKES_TIRAMISU": true, "TIME": 1649957893200}
]'</code></pre>




<p>To above command, we can add the parameter timefield to also be able to use the time range picker and filter by time.
As the time is in epoch, this will work without specifying the time format. If you want to see the data, choose a time range that includes the 2022-02-02.</p>

<pre><code class="language-cfwquery">source json timefield="TIME" data='
[ {"FIRSTNAME": "Serena", "LASTNAME": "Aloha",        "LIKES_TIRAMISU": true, "TIME": 1643799764000},
 ,{"FIRSTNAME": "Alena", "LASTNAME": "Konnichiwa",    "LIKES_TIRAMISU": false, "TIME": 1643799764000},
 ,{"FIRSTNAME": "Kassandra", "LASTNAME": "Ciaobella", "LIKES_TIRAMISU": true, "TIME": 1643799764000}
]'</code></pre>




<p>If the time is not in epoch milliseconds, we can specify the time format using the time format parameter:</p>

<pre><code class="language-cfwquery">source json timefield="time" timeformat="yyyy-MM-dd'T'HH:mm:ss.SSS" data='
[
	{"time":"2022-02-02T12:10:00.222", "level":"INFO",  "url":"/cfw/assembly", "message":"Duration[ms]", "duration":"2"}
	, {"time":"2022-02-02T13:20:10.222", "level":"INFO",  "url":"/app/manual", "message":"Duration[ms]", "duration":"22"}
	, {"time":"2022-02-02T14:30:20.222", "level":"INFO",  "url":"/app/manual", "message":"Duration[ms]", "duration":"222"}
	, {"time":"2022-02-02T15:40:30.222", "level":"INFO",  "url":"/app/manual", "message":"Duration[ms]", "duration":"123"}
	, {"time":"2022-02-02T16:50:40.222", "level":"INFO",  "url":"/app/manual", "message":"Duration[ms]", "duration":"4567"}
	, {"time":"2022-02-02T17:59:50.222", "level":"INFO",  "url":"/app/manual", "message":"Duration[ms]", "duration":"42"}
]'</code></pre>
`, "sources/source_random.html": '<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=h1pI4FS1h68">Youtube</a> </p>\n\n<p>The random source creates randomized data useful for training, demonstration and testing.</p>\n\n<p>The following query creates 1000 random records:</p>\n<pre><code class="language-cfwquery">source random records=1000</code></pre>\n\n\n<p>Be aware that this source is also bound by the fetch limits. If you need more records increase the limit:</p>\n<pre><code class="language-cfwquery">source random records=60000 limit=60000</code></pre>\n', "sources/source_text.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=1aXFrUvWdiM&t=1s">Youtube</a> </p>

<p>
	The text source takes plain text input and converts it into records.
	By default it splits the text by the newline character '\\n'.
	In the JavaScript version, the parameter 'data' can be used instead of 'text'.
</p>

<p>An example query that makes every line of a query into a record:</p>
<pre><code class="language-cfwquery">| source text 
	text="
This will be a record.
And this another record.
Because it was so fantastic, makes this third line into a third record.
	"</code></pre>

<p>Here a more sophisticated example, with custom separator '\\s' that splits by white spaces, removes special characters and creates a count by word:</p>
<pre><code class="language-cfwquery">| source text 
	separator="\\s"
	text="
This sentence contains an apple.
This sentence contains another apple.
This sentence should consider containing an apple.
Why the hell is there no tiramisu!?
	"
| set
	part=replace(part, ".", "")
	part=replace(part, "?", "")
	part=replace(part, "!", "")
| stats
	by=part
	count=count()
| sort count reverse=true</code></pre>


<p>Following query splits by newline, keeps empty lines and uses the count parameter to count number of T's n each line:</p>
<pre><code class="language-cfwquery">| source text 
	count="[T|t]"
	empty=true
	text="
	This is a Test.
Will it split?
Also lets count T!
Count those T's and t's: TtTtTtTt
	"</code></pre>
`, "sources/source_web.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=FvRNFaxE2bw">Youtube</a> </p>

<div id="manual-toc"></div>

<p>The web source is fetching data from a URL and can parse it in various ways. 
This can be useful to call REST API's and such. This source supports the use of Basic Authentication and HTTP Headers. </p>

<h2>Differences in the Browser</h2>
<ul>
	<li><b>Other servers (CORS):&nbsp;</b> A browser only lets a page read responses of the server it was loaded from, and of servers that explicitly permit it.
		Many of the URLs in the examples below do not permit it. If a request is refused, the result contains a message, and the console of the browser contains the reason.</li>
	<li><b>HTTPS:&nbsp;</b> A page loaded with https can't send requests to an address with http.</li>
	<li><b>Waiting:&nbsp;</b> The page does not react until the response is there if the query was started with execute(), or if the source is part of the function subquery(). It does with executeAsync() and in the editor.</li>
	<li><b>Authentication:&nbsp;</b> Only the methods "basic" and "basic_header" are available, both send the header 'Authorization'. The methods "digest", "ntlm" and "kerberos" create an error message:
		they are handled by the browser itself and can't be controlled by a page.</li>
	<li><b>Headers:&nbsp;</b> Browsers do not permit to set headers like 'Cookie', 'Host', 'Origin' or 'User-Agent'. They are ignored with a warning.
		For other servers, only some headers of the response are readable.</li>
	<li><b>Relative URLs:&nbsp;</b> URLs that start with "/", "./", "../" or "?" belong to the server of the page, for example url="./data.json".
		As in the original, "https://" is added to all others that do not contain a protocol.</li>
</ul>

<h2>List of As-Options</h2>
<p>This source allows to parse the response of request in various ways, following a list of the available as-options(Default: json):</p>
{asOptionPlaceholder}

<h2>Parse As JSON</h2>
<p>Following is a basic example that fetches user data from a public test API:</p>
<pre><code class="language-cfwquery">| source web 
	method="GET"
	url="https://jsonplaceholder.typicode.com/users"</code></pre>

<p>At the time when this tutorial was written, above API returned an array of 10 records with the following data structure:</p>

<pre><code class="language-cfwquery"> {
    "id": 1,
    "username": "Bret",
    "name": "Leanne Graham"
    "email": "Sincere@april.biz",
    "phone": "1-770-736-8031 x56442",
    "website": "hildegard.org",
    "address": {
      "street": "Kulas Light",
      "suite": "Apt. 556",
      "city": "Gwenborough",
      "zipcode": "92998-3874",
      "geo": {
        "lat": "-37.3159",
        "lng": "81.1496"
      }
    },
    "company": {
      "name": "Romaguera-Crona",
      "catchPhrase": "Multi-layered client-server neural-net",
      "bs": "harness real-time e-markets"
    },
  },</code></pre>


<p>To further process the above data, we can 'flatten' the structure using the unbox command.
The following query uses the unbox command to keep some of the original fields(firstname, username, email) and unbox some of the data structures(address, geo, company):</p>
<pre><code class="language-cfwquery">| source web 
	method="GET"
	url="https://jsonplaceholder.typicode.com/users"
| rename 
	name=firstname # rename this, else would be overridden by company.name
| unbox 
	firstname  # keep firstname
	username   # keep username
	email      # keep email
	address    # unbox all fields from address
	address.geo  # unbox all fields from address.geo
	company    # unbox all fields from company 
	replace=true
| remove geo # remove geo as it was unboxed already</code></pre>


<p>The result for the above query would look like the following:</p>
<table class="table table-striped table-hover table-sm">
	<thead>
		<th><div>firstname</div></th>
		<th><div>username</div></th>
		<th><div>email</div></th>
		<th><div>street</div></th>
		<th><div>suite</div></th>
		<th><div>city</div></th>
		<th><div>zipcode</div></th>
		<th><div>lat</div></th>
		<th><div>lng</div></th>
		<th><div>name</div></th>
		<th><div>catchPhrase</div></th>
		<th><div>bs</div></th>
	</thead>
	<tbody>
		<tr class="cfwRecordContainer">
			<td><span>Leanne Graham</span></td>
			<td><span>Bret</span></td>
			<td><span>Sincere@april.biz</span></td>
			<td><span>Kulas Light</span></td>
			<td><span>Apt. 556</span></td>
			<td><span>Gwenborough</span></td>
			<td><span>92998-3874</span></td>
			<td><span>-37.3159</span></td>
			<td><span>81.1496</span></td>
			<td><span>Romaguera-Crona</span></td>
			<td><span>Multi-layered client-server neural-net</span></td>
			<td><span>harness real-time e-markets</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>Ervin Howell</span></td>
			<td><span>Antonette</span></td>
			<td><span>Shanna@melissa.tv</span></td>
			<td><span>Victor Plains</span></td>
			<td><span>Suite 879</span></td>
			<td><span>Wisokyburgh</span></td>
			<td><span>90566-7771</span></td>
			<td><span>-43.9509</span></td>
			<td><span>-34.4618</span></td>
			<td><span>Deckow-Crist</span></td>
			<td><span>Proactive didactic contingency</span></td>
			<td><span>synergize scalable supply-chains</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>Clementine Bauch</span></td>
			<td><span>Samantha</span></td>
			<td><span>Nathan@yesenia.net</span></td>
			<td><span>Douglas Extension</span></td>
			<td><span>Suite 847</span></td>
			<td><span>McKenziehaven</span></td>
			<td><span>59590-4157</span></td>
			<td><span>-68.6102</span></td>
			<td><span>-47.0653</span></td>
			<td><span>Romaguera-Jacobson</span></td>
			<td><span>Face to face bifurcated interface</span></td>
			<td><span>e-enable strategic applications</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
			<td><span>...</span></td>
		</tr>
	</tbody>
</table>


<p>In case the URL you need to call needs Basic Authentication, specify username and password on the source.</p>
<p><b class="badge-danger pl-1 pr-1">IMPORTANT:</b> In the examples the credentials are plain text, you might consider using the credentials()-function.</p>
<pre><code class="language-cfwquery">#########################################
# Basic
| source web 
	url="http://www.httpbin.org/basic-auth/testUsername/testPassword"
	#auth="basic" # this is default
	username='testUsername'
	password='testPassword'
;
#########################################
# Basic (Alternative)
| source web 
	url="http://www.httpbin.org/basic-auth/testUsername/testPassword"
	auth="basic_header" # adds the authentication directly as a http header
	username='testUsername'
	password='testPassword'
;
#########################################
# Bearer Token
| source web 
	url="http://httpbin.org/bearer"
	headers={ 'accept': 'application/json', "Authorization": "Bearer wh0need5-c00kIe5-1f-theycanh4ve-t1r4m15u"}
;

</code></pre>
	
	
<p>In case the URL needs specific headers, for example a token, you can add headers in JSON format as follows:</p>
<pre><code class="language-cfwquery"># Below source is basically the following curl:
# curl -X GET "http://httpbin.org/bearer" -H "accept: application/json" -H "Authorization: Bearer wh0need5-c00kIe5-1f-theycanh4ve-t1r4m15u"
| source web 
	url="http://httpbin.org/bearer"
	headers={ 'accept': 'application/json', "Authorization": "Bearer wh0need5-c00kIe5-1f-theycanh4ve-t1r4m15u"}</code></pre>	



<p>A request body can be defined as follows. Be aware that you might need to specify the header 'Content Type' depending on the API you are calling:</p>
<pre><code class="language-cfwquery">| source web 
	method="POST"
	url="https://jsonplaceholder.typicode.com/posts"
	headers={'Content-Type': 'application/json; charset=UTF-8'}
	body={
		    "title": "foo",
		    "body": "bar",
		    "userId": 2
		}</code></pre>	
		
	
<h2>Pagination</h2>
<p>You can also handle cases where you need pagination, using the pagination capabilities of the source-command.
A helper function called sourceWebResponse() was created so you can extract values needed to fetch the next page(e.g. 'pageKey') and check if the last page has been reached. 
For a demo, the following loads all pages of a public test API. It uses the function sourcepage() to create the URL, and the function sourceWebResponse() to extract the next page and for the pageend-condition:</p>
<p>The response of this server contains the address of the next page, for example <code>"next":"https://rickandmortyapi.com/api/episode?page=2","prev":null</code>. On the last page, "next" is null. The function extractBounds() does then not find anything, and the pagination stops.</p>
<pre><code class="language-cfwquery">| source web
	url = "https://rickandmortyapi.com/api/episode?page="+sourcepage()
	pagination = true
	pageinitial = 1
	page = extractBounds(sourceWebResponse().body, 'page=', '","prev"') # extract next page, stop if not found(null)
	pagemax = 10
	pageend = (sourceWebResponse().status >= 400 # stop pagination if status is bad
			OR contains(sourceWebResponse().body, '"results"') == false ) # stop pagination if body does not contain the string
| unbox results replace=true # one record for every episode
| unbox results replace=true # one column for every value
| keep id, episode, name, air_date</code></pre>
			
		
		
<h2>Parse As HTML</h2>
<p>Following is an example how to fetch data and parse the response as HTML. The response will be a flat table containing all elements from the HTML tree:</p>
<pre><code class="language-cfwquery">| source web 
	as="html"
	method="GET"
	url="https://www.nasa.gov"
| sort key
| filter
	text != ""
| unbox 
	attributes.id
	attributes.class</code></pre>	



<h2>Parse As HTML with Structure</h2>
<p>Using 'as=htmltree'  will also parse as HTML, but retains the tree structure of the elements:</p>
<pre><code class="language-cfwquery">| source web 
	as="htmltree"
	method="GET"
	url="https://www.xresch.com"
| unbox children
| unbox children
| unbox children
| sort key </code></pre>	


<h2>Parse As HTML and Extract Tables</h2>
<p>Using 'as=htmltables' will parse as HTML and extract all the tables from the response:</p>
<pre><code class="language-cfwquery">| source web 
	as="htmltables"
	method="GET"
	url="https://en.wikipedia.org/wiki/List_of_animal_names"
| filter 
	tableindex > 0
	length(data) > 0
| unbox data replace = true</code></pre>	



<h2>Parse As XML</h2>
<p>Following is an example how to fetch data and parse the response as XML. The response will be a flat table containing all elements from the XML tree:</p>
<pre><code class="language-cfwquery">| source web 
	as="xml"
	method="GET"
	url="https://run.mocky.io/v3/7d94a2d4-ac28-4a31-b295-bacca4269027"
	/* Above Mock URL returned at some point in history:
	&lt;record>
   		&lt;firstname>Aurora&lt;/firstname>
   		&lt;lastname>Testonia&lt;/lastname>
   		&lt;country>Ireland&lt;/country>
   		&lt;dessert withcream="true" creamWipped="yes please">Tiramisu&lt;/dessert>
	&lt;/record> */
| sort key</code></pre>	


<h2>Parse As XML with Structure</h2>
<p>Using 'as=xmltree' will also parse as XML, but retains the tree structure of the elements:</p>
<pre><code class="language-cfwquery">| source web 
	as="xmltree"
	method="GET"
	url="https://run.mocky.io/v3/7d94a2d4-ac28-4a31-b295-bacca4269027"
	/* Above Mock URL returned at some point in history:
	&lt;record>
   		&lt;firstname>Aurora&lt;/firstname>
   		&lt;lastname>Testonia&lt;/lastname>
   		&lt;country>Ireland&lt;/country>
   		&lt;dessert withcream="true" creamWipped="yes please">Tiramisu&lt;/dessert>
	&lt;/record> */
| unbox children
| unbox children
| sort key </code></pre>	



<h2>Parse As Lines</h2>
<p>Following is an example how to fetch data and parse the response as lines:</p>
<pre><code class="language-cfwquery">| source web 
	as="lines"
	method="GET"
	#url="https://jsonplaceholder.typicode.com/users"
	url="http://localhost:8888/metrics"
| filter 
	line ~= "^[^#].*"
| set
	metric = extract(line, "^([^\\s]*?)[ \\{].*")
	fields = extract(line, "^.*?(\\{.*?\\}).*")
	value = extract(line, "^.* (.*)")
	fields = tojson(replace(fields, ",}", "}"))
| formatfield fields=list</code></pre>	


<h2>Fetching Data From JIRA</h2>
<p>Following is an example how to fetch data from the API of the well known project management tool JIRA:</p>
<pre><code class="language-cfwquery">| source web 
    method="GET"
    url="https://jira.acme.com/rest/api/2/search"
    username="yourApiUser"
    password="yourAPIpassword"
    headers={'Content-Type': 'application/json; charset=UTF-8', 'accept': 'application/json'}
    body=\`{"jql": "resolution = Unresolved AND created >= '-1d' ORDER BY created DESC, updated DESC", "maxResults": 10} \`
| unbox issues replace=true
| unbox issues replace=true
| rename 
    id="ID" 
    key="KEY"
    self="URL"
| set 
	"PARENT_ID" = fields.parent.id
	"PARENT_KEY" = fields.parent.key 
	"PARENT_URL" = fields.parent.self 	
	"TITLE" = fields.summary					
 	"ASSIGNEE" = fields.assignee.name 			
 	"ASSIGNEE_EMAIL" = fields.assignee.emailAddress 	
 	"REPORTER" = fields.reporter.name
 	"REPORTER_EMAIL" = fields.reporter.emailAddress 
  	"STATUS" = fields.status.name 
	"CREATED" = fields.created
	"UPDATED" = fields.updated
| remove expand, fields
| set
    CREATED = timeparse("yyyy-MM-dd'T'HH:mm:ss.SSSZ", CREATED)
    UPDATED = timeparse("yyyy-MM-dd'T'HH:mm:ss.SSSZ", UPDATED)
| formatfield 
    [fields, issues] = list
    [CREATED, UPDATED] = date</code></pre>
`, "commands/command_aggregate.html": '<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=hOjaO4KIdS0">Youtube</a> </p>\n\n<p>\nUsed to create aggregated values, while keeping all the records and adding the resulting values for every record.\nThe aggregation can be over all records or grouped by specified fields. If you do not want to keep the original fields, but want a result with one record per group, use the stats command.\n</p>\n\n\n<p>Following query creates 1000 records and creates aggregated statistics by FIRSTNAME:</p>\n<pre><code class="language-cfwquery">| source random records=1000\n| aggregate \n	by=[FIRSTNAME] \n	FIRST_ID=first(ID) \n	COUNT=count() \n	SUM=sum(VALUE)\n	MAX=max(VALUE)\n| sort FIRSTNAME</code></pre>\n\n<p>This command can be used to add the total amount of records to every row. Do not define the by-parameter to get statistics for all records:</p>\n<pre><code class="language-cfwquery">| source random records=123 \n| aggregate \n	TOTAL_RECORDS=count() </code></pre>\n', "commands/command_await.html": '<p>This command waits until all records have been processed before giving them to the next command.</p>\n\n<p>Here is an example that counts the total number of records using the await-command (this can also be achieved using the aggregate-command):</p>\n\n<pre><code class="language-cfwquery">| source random records = 1000\n| each globals(TOTAL, count()+1)\n| await\n| set TOTAL = g(TOTAL)</code></pre>\n', "commands/command_bollbands.html": `<p>Used to calculate Bollinger Bands values for a field.
Can group the statistics by specific fields using the by-parameter. 
Values should be properly sorted before using this command.
</p>

<p>The following bollbands example groups by WAREHOUSE AND ITEM and calculates the bollinger bands for the field COUNT:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
	FIELD = "COUNT"
| source random 
	type=series 
	seriesCount=1 
	records=300
| sort TIME
| bollbands by=meta(BY) field=META(FIELD) period=20 precision=6
| chart
	by=meta(BY)
	x=TIME
	y=[META(FIELD), 'boll-upper', 'boll-movavg', 'boll-lower']
	ymin=null
	height="500"</code></pre>
`, "commands/command_changepoint.html": `<p>This command will do changepoint detection using a Sliding Window Change Detection Algorithm.
You can group the statistics by specific fields using the by-parameter.
Values should be sorted by time before using this command.
The window size used for the calculations will be half the defined period.
Results will be booleans, which can also be displayed with the chart command.
</p>

<p>The following changepoint example groups by WAREHOUSE AND ITEM and detects the change points in the data for each group:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random 
	type=series 
	seriesCount=2
	records=300
| sort TIME
| changepoint 
	by=meta(BY) 
	field="COUNT" 
	name="change" 
	period=12
	precision=3 
	sensitivity=1.5
| chart
	by= meta(BY)
	x=TIME
	y=[COUNT, 'change']
	ymin=null
	height="300"
	multichart=true</code></pre>
`, "commands/command_chart.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=mzTP5OpVWMM&pp=0gcJCa0JAYcqIYzv">Youtube</a> </p>

<p>This command lets you render a chart from your data.</p>

<p>The following query creates random series data and displays them as a line chart: </p>
<pre><code class="language-cfwquery">| source random records=100 type=series
| chart 
	by=[WAREHOUSE, ITEM]
	x=TIME 
	y=COUNT </code></pre>
	
<p>You can provide multiple columns for the y-axis by using an array. Also you can leave the by-parameter away for no grouping of series: </p>
<pre><code class="language-cfwquery">| source random records=100 type="stats" seriesCount = 1
| chart 
	type = line
	x = TIME 
	y = [MIN, AVG, P90, MAX]
	tension = 0.4 # 0 to 1, makes lines smoother
	pointradius=2</code></pre>
	
	
	
<h2>Display Options</h2>
<p>You can change the look and feel of your chart using various options. </p>
<pre><code class="language-cfwquery">| source random records=100 type=series
| chart 
	by = [WAREHOUSE, ITEM] 
	type = area
	x = TIME 
	y = COUNT
	height = '250px'
	stacked = true
	showaxes = true
	showlegend = false 
	spangaps = true
	xtype = time 
	ytype = linear
	xlabel = "Time"
	ylabel = "Count"
	ymin = -10
	ymax = 200
	tension = 0.4 # 0 to 1, makes lines smoother
	pointradius = 0</code></pre>
	
	
<h2>Coloring Charts</h2>	
<p>You can use the colors-parameter to define the colors for your series.
The colors will be taken sequentially and looped if there are not enough specified.</p>
<pre><code class="language-cfwquery">| source random type="stats" seriesCount=1
| chart  
	type="area" 
	x="TIME" 
	y=[MIN, AVG, MAX] 
	height="400px" 
	colors = ["yellow", "cyan", "magenta"] # CSS color names
	#colors = ["#e57f19", "#19e57f", "#7f19e5"] # hex colors
	#colors = [ "rgba(182, 244, 37, 0.6)", "rgba(37, 182, 244, 0.6)", "rgba(244, 37, 182, 0.6)" ] # rgba colors
	#colors = ["cfw-green", "cfw-orange", "cfw-red"] # CoreFramework (CFW) cfw color names</code></pre>
	
	
<h2>Adding Thresholds</h2>	
<p>You can add an array of thresholds to indicate areas of goodness and badness and such. 
Following is adding green, yellow and red areas on a percent chart using the applications standard colors. You can also define use any CSS colors you like.</p>
<pre><code class="language-cfwquery">| source random records=100 type="series" seriesCount = 1
| chart 
	type = area
	x = TIME 
	y = [PERCENT]
	height = "500px"
	tension = 0.3
	thresholds = [
		  [0, 50, "cfw-green", "Good"] # Arrays contain values as [minValue, maxValue, color, label]
		, [50, 70, "cfw-yellow", "Warn"]
		, [70, null, "cfw-red", "AAAAHHH!!!"] # null will take max height
	]</code></pre>
	
<h2>Multiple Charts</h2>	
<p>If you have multiple series you would like to show in separate charts, you can use the multichart options to split them up. </p>
<pre><code class="language-cfwquery">| source random records=300 type=series
| chart
	by=[WAREHOUSE, ITEM, CLASS] 
	type=area
	x=TIME 
	y=COUNT 
	multichart=true
	multicharttitle=true
	multichartcolumns=3
	height='150px' # cannot be a percentage value when multichart=true
	showlegend=false</code></pre>
	
<p>By default, all the series are split up into their own charts. You can adjust this behavior by using the option multichartby: </p>
<pre><code class="language-cfwquery">| source random records=50 type="series" seriesCount = 20
| chart 
	by=[WAREHOUSE, ITEM]
	type = area
	x = TIME 
	y = [PERCENT]
	height = "300px"
	multichart = true
	multichartby = [ITEM]
	multichartcolumns = 3</code></pre>
	
	
	
<h2>Zoom And Refresh on Zoom</h2>	
<p>The two options "zoom" can be used to disable the zoom in charts. The option "zoomrefresh" can be used to enable refreshing the data based on the zoomed timeframe.
In an editor, zooming then selects the visible time in the time frame picker and executes the query again.
The canvas of the chart also sends the event 'cfwquery:zoom' to the page. Without an editor, the website can use the values 'earliest' and 'latest' in event.detail to execute the query again.</p>
<pre><code class="language-cfwquery">| source random type="stats" seriesCount=1 
| chart  
	type="area" 
	x="TIME" 
	y=[MIN, AVG, P90, MAX] 
	height="300px" 
	multichart=true
	zoom = true
	zoomrefresh = true</code></pre>
	
	
<h2>Chart Settings as Parameter</h2>	
<p>You can use a parameter for the chart settings, which allows your users to set their own chart settings.
One important thing is to wrap them with the tojson()-function to make it work: </p>
<pre><code class="language-cfwquery">| paramdefaults
	chart_settings = {charttype: "area"}
| source random records=100 type="stats" seriesCount = 1
| chart 
	x = TIME 
	y = [MIN, AVG, P90, MAX]
	# following will override any formatting settings you give to the chart command
	settings = tojson(param(chart_settings, {charttype: "bar"}))</code></pre>

	
<h2>Display Details</h2>
<p>Use the details parameters to display the chart details with another renderer. </p>
<pre><code class="language-cfwquery">| source random records=300 type=series
| remove TOTAL
| formatfield TIME=['timestamp', "yyyy-MM-dd HH:mm:ss"]
| formatrecord # formats will be applied to details
	[(COUNT >= 90), "cfw-red"]  
	[(COUNT >= 80), "cfw-orange"] 
	[(COUNT >= 70), "cfw-yellow"]  
	[(COUNT >= 60), "cfw-limegreen"]   
	[true, "cfw-green"]  
| chart 
	by=[WAREHOUSE, ITEM, CLASS]
	type=area
	x=TIME 
	y=COUNT 
	multichart=true
	multicharttitle=false
	multichartcolumns=3
	padding='10px 2px'
	height='250px' # cannot be a percentage value when multichart=true
	showlegend=false
	details=true
	detailsrenderer='table'
	detailssize=50 # number representing percentage
	detailsposition=bottom</code></pre>	
	
<h2>Category Bar Chart</h2>
<p>You can create a category bar charts by setting the parameter xtype to category:</p>	
<pre><code class="language-cfwquery">| source random records=100 type=series
| set ITEM = randomFrom(["Apple", "Pear", "Orange", "Peach", "Lemon"])
| stats
	by = [WAREHOUSE, ITEM] 
    COUNT=count()
| chart by = [WAREHOUSE] 
    type=bar
    x=ITEM
    xtype=category
    y=COUNT
    multichart=false
</code></pre>


<h2>Vertical Colored Bar Chart</h2>
<p>You can create a vertical bar chart that uses specific colors, e.g. for displaying statuses:</p>	
<pre><code class="language-cfwquery">
| source random seriesCount = 22 type = batchjobs 
| set # add statuses
	"TEMP" = randomFrom(
				 [ {"index": 0, Status: "Passed"}
				, {"index": 1, Status: "Failed"}
				, {"index": 2, Status: "Blocked"}
				, {"index": 3, Status: "NotExecuted"}]
			)
| unbox "TEMP"
| remove "TEMP"

| sort index # used to make sure order of labels and colors are matching
| stats 
	by = ["SERVICE", "Status"]
	"Count" = avg("RESULTS")
| chart 
	by = ["Status"] 
    type = bar
    y = "SERVICE" # use servive name as category
    ytype = category
    x = "Count"
    xtype=linear
    multichart = false
    stacked = true
    swapaxes = true
    colors = ["cfw-green", "cfw-red", "cfw-yellow", "cfw-gray"]
</code></pre>


<h2>Gantt Chart</h2>
<p><b>Note:</b> Using the chart-command for creating Gantt Charts is not recommended if you don't know how much data you have to display. 
Use the <a href="../commands/command_formatboxplot.html" data-manual-type="COMMAND" data-manual-name="formatboxplot">formatboxplot</a> command instead to create a gantt-chart-like view inside of a table.  </p>
<p>Gantt chart has a bit of a special treatment. The by-parameter will be used to create labels, while x/y parameters take start/end date of the bar in the chart.
Following will give you a chart containing a time line for each group created with the by-parameter:</p>	
<pre><code class="language-cfwquery">| source random records=1000 
| filter
	FIRSTNAME ~= 'Hera|Aurora|Luna|Zeus|Heracles|Cupid'
| set
	FROM = LAST_LOGIN
	TO = FROM + (VALUE * 5000000)
| sort FROM
| chart 
	by=[FIRSTNAME] 
	type='gantt'
	x=FROM # start time in epoch milliseconds
	y=TO   # end time in epoch milliseconds
	height="800px"
</code></pre>

<p>To get only one bar per element, you can use the stats command to filter by first and last element:</p>	
<pre><code class="language-cfwquery">| source random records=100
| filter
	FIRSTNAME ~= 'Hera|Aurora|Luna|Zeus|Heracles|Cupid'
| set
	FROM = LAST_LOGIN
	TO = FROM + (VALUE * 1000000)
| sort FROM
| stats
	by=[FIRSTNAME]
	FROM=first(FROM)
	TO=last(TO)
| set 
	FROM = timeformat("yyyy-MM-dd'T'HH:mm:ss", FROM)
	TO = timeformat("yyyy-MM-dd'T'HH:mm:ss", TO)
| chart 
	by=[FIRSTNAME] 
	type='gantt'
	x=FROM # start time in epoch milliseconds
	y=TO   # end time in epoch milliseconds
	</code></pre>
`, "commands/command_chartfields.html": '<p>This command lets you render the values of fields as charts. This is useful when the field contains an array of objects.\nIt works very similar to the chart-command, except that it is not applied to the main result but to the fields.\nThis command is often combined with aggregation commands (stats, statsmatrix, aggregate ...) that are using the aggregation function records().\n</p>\n\n\n<p>Following example makes a statsmatrix of ITEMS and BOX_SIZE, makes an array of records and renders them as a charts with series by "WAREHOUSE" and "CLASS".\nToo hard to explain, just copy and paste below code and look for yourself.\n</p>\n<pre><code class="language-cfwquery">| meta BY = [ITEM]\n| source random records=1000 type=series\n| formatrecord\n	[(COUNT == null), "cfw-gray"] \n	[(COUNT &lt; 20), "cfw-red"] \n	[(COUNT &lt; 40), "cfw-orange"]  \n	[(COUNT &lt; 60), "cfw-yellow"] \n	[(COUNT &lt; 80), "cfw-limegreen"] \n	[true, "cfw-green"] \n| sort meta(BY)\n| statsmatrix \n	column=BOX_SIZE\n	row=meta(BY)\n	records=records() # makes an array of the records\n| chartfields\n	fields=fields(meta(BY)) # All fields except "BY" fields\n	by=[WAREHOUSE, CLASS]\n	type=sparkarea\n	x=TIME\n	y=COUNT\n	height="50px"\n	width="200px"</code></pre>\n', "commands/command_comment.html": `<p>Use this command to either add your own comments to your query, or to turn off other commands without having to remove them from the query.</p>

<p>Following code will create 879 random records, adds a comment and turns of the 'distinct' command. 
The keep command will still be executed.</p>

<pre><code class="language-cfwquery">| source random records=879
| comment "A guy named Rick was rolling here"
| comment distinct FIRSTNAME | keep FIRSTNAME, LASTNAME VALUE INDEX</code></pre>
`, "commands/command_crates.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=xhumN0TzfDc">Youtube</a> </p>

<p>The crates command is used to group records into 'crates'. Records with similar values will get the same create value added in a new field.
This command is especially useful to make groups for statistical purposes and rounding time values for making time based statistics. 
</p>


<h2>Type: number</h2>
<p>Below query creates example records and uses the crates-command to add a RANGE-field to each record:</p>
<pre><code class="language-cfwquery">| source random records=1000
| crates
	by=VALUE # Use the values of field 'VALUE'
	type=number # evaluate as numbers
	step=5 # make one range 5 wide
	maxgroups=10 # limit groups to 10
	name=RANGE # custom name for the new field</code></pre>


<p>Following example works with negative values and reduces the number of groups using the multiplier-parameter:</p>
<pre><code class="language-cfwquery">| source random records=1000 type=numbers
# make some negative values for demo purposes
| set THOUSANDS = if(random()&gt;10, THOUSANDS, (THOUSANDS*-1) )
| crates 
	by=THOUSANDS # make crates based on values in field THOUSANDS
	step=10 # one number range is 10 wide
	multiplier=2 # multipli end of range by 2 to reduce groups
| stats # make statistics based on crates
	by=CRATE
	COUNT=count()
	MIN=min(THOUSANDS)
	AVG=avg(THOUSANDS)
	MAX=max(THOUSANDS)
| sort MIN # sort by MIN to make minus values be in order</code></pre>



<h2>Type: alpha</h2>
<p>Below query creates example records and uses the crates-command to add a ALPHA-field to each record:</p>
<pre><code class="language-cfwquery">| source random records=1000
| crates
	by=FIRSTNAME # Use the values of field 'FIRSTNAME'
	type=alpha # evaluate first characters of strings using alphabet
	step=3 # make one range 3 wide >> A-C / D-F / G-I ...
	name=ALPHA # name the new field ALPHA</code></pre>

	
<h2>Type: time</h2>
<p>Below query creates example records and uses the crates- and stats-command to make time-based statistics:</p>
<pre><code class="language-cfwquery">| source random records=1000
| crates
	by=TIME # use values of the field 'TIME'
	type=time # evaluate time in epoch milliseconds
	step=5 # round to 5 timeunits
	timeunit='m' # minutes, so rounds to 5 minutes
	# crate value will be set to new field 'CRATE' (default name) 
| stats
	by=CRATE # make stats based on CRATE
	EARLIEST=min(TIME)
	LATEST=max(TIME)
	COUNT=count()
	VALUE=avg(VALUE)
| sort MIN
| formatfield
	[CRATE, EARLIEST, LATEST] = ['timestamp', "yyyy-MM-DD HH:mm:ss"]</code></pre>
	
	
<p>Following an example how to use creates with interval() and intervalunit() for automatically adjusting amount of data points on a chart:</p>
<pre><code class="language-cfwquery">| source random records = 3000
| crates
	name=CRATE
	by=TIME 
	type=time 
	step=interval() 
	timeunit=intervalunit()
| stats
	by=[CRATE, LIKES_TIRAMISU]
	SUM=SUM(VALUE)
| nullto value="undecided" fields=LIKES_TIRAMISU
| chart 
	by=[LIKES_TIRAMISU] 
	type=bar
	x=CRATE
	y=SUM
	multichart=true</code></pre>
`, "commands/command_decompose.html": `<p>This command is used to do statistical decomposition of time series into trend, seasonal and residual.
</p>

<p>The following decompose example groups by WAREHOUSE AND ITEM and decomposes the data for each group:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random 
	type=series
	seriesCount=1
	records=300
| sort TIME
| decompose 
	by=meta(BY) 
	field="COUNT" 
	period=12
	minLag=6
	precision=2
	multiplicative = false # default is true
| chart
	by= meta(BY)
	type=area
	x=TIME
	y=[COUNT, 'trend', "seasonal", "residual"]
	ymin=null
	height="300"
	multichart=true
	multichartcolumns=1</code></pre>
`, "commands/command_display.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=tAkI2MJoqB8&pp=0gcJCa0JAYcqIYzv">Youtube</a> </p>
		
<p>This command lets you change how the data is rendered. By default data is rendered as a table. 
With the 'as' parameter you can choose the renderer that will be used to display the data.</p>


<h2>Panels</h2>
<p>The following query creates 42 random records and displays them as panels. </p>
<pre><code class="language-cfwquery">source random records = 42
| display as=panels</code></pre>


<h2>Sticky Table Headers</h2>
<p>The  following will render the data as a table, and make the header of the table stick when scrolling and keep it visble. </p>
<pre><code class="language-cfwquery">| source random 
| display sticky = true</code></pre>


<h2>Sorting: Basic</h2>
<p>To enable sorting, you can define the fieldnames you want to sort by as an array: </p>
<pre><code class="language-cfwquery">| source random records= 1000
| display
	sortoptions = [FIRSTNAME, LASTNAME]
	</code></pre>


<h2>Sorting: Advanced</h2>
<p>To do advanced sorting, you can define an object like the following: </p>
<pre><code class="language-cfwquery">| source random records= 1000
| display
	sortoptions = { 
		  "Firstname": [ [FIRSTNAME], ['asc'] ] 
		, "Lastname": [ [LASTNAME], ['asc'] ] 
		, "First and Lastname": [ [FIRSTNAME, LASTNAME], ['asc', 'asc'] ] 
		, "First and Location": [ [FIRSTNAME, LOCATION], ['asc', 'desc'] ] 
	}</code></pre>


<h2>Visible Fields</h2>
<p>Further you can set the fields that should be visible by providing an array of fieldnames. 
This might not work for all renderers, for example the JSON display will always show all fields. </p>
<pre><code class="language-cfwquery">| source random
| rename URL = url
| rename LAST_LOGIN = "Last Login"
| display as=table  visiblefields=[FIRSTNAME, LASTNAME, "Last Login", url]</code></pre>


<h2>Define Title</h2>
<p>For renderers like panels, cards and tiles, you can set the fields used for the title by setting the parameters titlefields and titleformat.
If titleformat is not set, the field values are joined with a blank as a separator: </p>
<pre><code class="language-cfwquery">| source random
| rename URL = url
| rename LAST_LOGIN = "Last Login"
| display as=panels  
    visiblefields=[FIRSTNAME, LASTNAME, "Last Login", url] 
    titlefields=[INDEX, FIRSTNAME, LASTNAME, LOCATION]
    titleformat="{0}: {2} {1} (Location: {3})"</code></pre>
    
    

<h2>Colored Status Map</h2>
<p>The statusmap renderer will only properly display when the menu is turned off using menu=false.
The following example does that: </p>
<pre><code class="language-cfwquery">| source random records=50
| remove _source
| formatrecord 
	[(VALUE >= 80), "cfw-red"] 
	[(VALUE >= 40), "cfw-yellow"] 
	[(VALUE >= 0), "cfw-green"] 
| sort VALUE reverse=true
| display as=statusmap menu=false</code></pre>  


<h2>Download</h2>
<p>The menu contains a button to download the data in either CSV, JSON or XML format. Use 'download=false' to hide it.
The parameter 'store' is accepted, but does not do anything in JavaScript: there is no file manager. </p>
<pre><code class="language-cfwquery">| source random
| display as=table
	download = false
	# menu=button # above buttons do not work when the menu is displayed as a button</code></pre>
`, "commands/command_displayfields.html": '<p>This command lets you define how values of fields should be rendered. This is useful when the field contains an array of objects.\nIt works very similar to the display-command, except that it is not applied to the main result but to the fields.\nThis command is often combined with aggregation commands (stats, statsmatrix, aggregate ...) that are using the aggregation function records().\n</p>\n\n\n<p>Following example makes a statsmatrix of ITEMS and CLASSES, makes an array of records and shows them in traffic lights style.\nToo hard to explain, just copy and paste below code and look for yourself.\n</p>\n<pre><code class="language-cfwquery">| meta BY = [ITEM]\n| source random records=100 type=series\n| formatrecord\n	[(COUNT == null), "cfw-gray"] \n	[(COUNT &lt; 20), "cfw-red"] \n	[(COUNT &lt; 40), "cfw-orange"]  \n	[(COUNT &lt; 60), "cfw-yellow"] \n	[(COUNT &lt; 80), "cfw-limegreen"] \n	[true, "cfw-green"] \n| statsmatrix \n	column=CLASS\n	row=meta(BY)\n	records=records() # makes an array of the whole records\n| displayfields\n	fields=fields(meta(BY)) # All fields except BY fields\n	as=tileandbar\n	visiblefields=[FIRSTNAME,LASTNAME]\n	height="100px"\n	#width="100px"</code></pre>\n', "commands/command_distinct.html": '<p>Distinct will filter the records by the values of the chosen fields. \nIt will only keep the first record that has a certain value. \nEvery following record with the same value will be removed. </p>\n\n<p>Following code will create 5000 random records and deduplicates them by FIRSTNAME:</p>\n\n<pre><code class="language-cfwquery">source random records=5000\n| distinct FIRSTNAME</code></pre>\n\n\n<p>Will remove duplicates based on a combination of LASTNAME and LIKES_TIRAMISU:</p>\n<pre><code class="language-cfwquery">source random records=5000\n| distinct LASTNAME, LIKES_TIRAMISU</code></pre>\n\n\n<p>By default, whitespaces are removed from the beginning and end of the values, if you want to keep the whitespaces you can set the trim parameter to false:</p>\n<pre><code class="language-cfwquery">source random records=5000\n| distinct trim=false LASTNAME, LIKES_TIRAMISU</code></pre>\n', "commands/command_each.html": '<p>This command executes the given functions for every command.  If you need to execute functions once per query, use the execute-command.</p>\n\n<p>Here is an example that counts the total number of records using the each-command (this can also be achieved using the aggregate-command):</p>\n\n<pre><code class="language-cfwquery">| source random records = 1000\n| each globals(TOTAL, count()+1)\n| await\n| set TOTAL = g(TOTAL)</code></pre>\n', "commands/command_else.html": `<p>The else-command is used to start an else- or elseif-block in an if-statement.
</p>

<p>Simple example of an else-statement:</p>

<pre><code class="language-cfwquery">| source random records = 20
| if (VALUE &lt; 50)
	| set SIZE = "Small"
| else
	| set SIZE = "Big"	
| end
| formatfield
	SIZE = ['case' 
				, "==Small", "cfw-green"
				, [], "cfw-red"
		   ]
| sort VALUE</code></pre>


<p>You can add a condition to your else statement to turn it into an elseif-block:</p>

<pre><code class="language-cfwquery">| source random records = 20
| if (VALUE &lt; 33)
	| set SIZE = "Small"
	
| else (VALUE &lt; 66)
	| set SIZE = "Medium"
	
| else
	| set SIZE = "Big"
		
| end
| formatfield
	SIZE = ['case' 
			, "==Small", "cfw-green"
			, "==Medium", "cfw-orange"
			, [], "cfw-red"
			]
| sort VALUE</code></pre>
`, "commands/command_end.html": '<p>The end-command is used to end an if-statement.\n</p>\n\n<pre><code class="language-cfwquery">| source random records = 20\n| if (VALUE &lt; 50)\n	| set SIZE = "Small"\n| end\n| sort VALUE</code></pre>\n', "commands/command_execute.html": '<p>This command executes the given functions once per query. If you need to execute functions for every record, use the each-command.</p>\n\n<p>Following query uses the command to offset the timeframe for a second query:</p>\n<pre><code class="language-cfwquery">| globals multidisplay=2\n| source random records = 10\n| keep TIME\n;\n# offset earliest/latest by one day, alternatively you can use earliestSet() or latestSet()\n| execute timeframeoffset(0,-1, "d")\n| source random records = 10\n| keep TIME</code></pre>\n', "commands/command_filter.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=p-fDGXcPn5I">Youtube</a> </p>

<p>Filters fields based on the conditions you specify.</p>

<p>Following code will only keep records where the firstname is equals Athena: </p>
<pre><code class="language-cfwquery">| source random
| filter FIRSTNAME==Athena</code></pre>


<p>This example keeps all records with firstname Venus and a lastname that matches the regex expression (ending with "son"). 
If you do not specify any of the keywords AND/OR, and is used implicitely to combine multiple conditions. </p>
<pre><code class="language-cfwquery">| source random records=10000
| filter FIRSTNAME==Venus  LASTNAME~=".*son$"</code></pre>


<p>The following code shows an example of how to use the keywords AND, OR and NOT, as well as how to group conditions using braces.</p>
<pre><code class="language-cfwquery">| source random records=10000
    #only humans called 'Luna' or with a lastname that does not end with "son"
| filter (FIRSTNAME == Luna OR NOT LASTNAME ~= ".*son$") 
	# only people that like tiramisu
	AND NOT (LIKES_TIRAMISU == false)
	# only record where value is bigger than index
	AND NOT (VALUE / INDEX ) &lt;= 1</code></pre>


	
<p>You can as well use arithmetic expressions in the filter query.</p>

<pre><code class="language-cfwquery">| source random type=numbers records=100000 limit=100000
| filter 
	LASTNAME ~= "^.*s"+"son$" 
	AND (THOUSANDS >= 1000^3 AND FLOAT >= (1000^2)*9 ) 
	OR (BIG_DECIMAL>=700000 AND BIG_DECIMAL&lt;800000 ) 
| formatfield 
	[THOUSANDS,FLOAT,BIG_DECIMAL]=separators
	[THOUSANDS,FLOAT,BIG_DECIMAL]=['threshold', 0, 1000, 1000^2, 1000^3, (1000^4)*500, "text"]</code></pre>


<p>If you process fields that contain null values, here is how the query language handles null values in binary expressions.
The following filter will evaluate always to true as all conditions are true.</p>

<pre><code class="language-cfwquery">| source random type=numbers records=10000 limit=10000
| filter 
	#in equal and not equal comparison, null is handled as null and only equal to itself
	null == null
	AND (null != null) == false 
	AND (null != "anythingElse") == true
	AND (null != false) == true
	AND (null != 123) == true
	# Division by null or zero will evaluate to null
	AND (100 / 0) 	== null
	AND (1 / null) 	== null
	AND (0 / 0) 	== null
	# in arithmetic expressions, null will be converted to zero
	AND (null / 1) 	== 0
	AND (0 / 100) 	== 0
	AND (null * 10)	== 0
	AND (10 * null)	== 0
	AND (null - 10)	== -10
	AND (10 - null)	== 10	
	AND (null + 10)	== 10
	AND (10 + null)	== 10
	# for lower/greater than comparison, null will be converted to zero
	AND (null &lt; 1)	== true
	AND (null &lt;= 1)	== true
	AND (1 > null)	== true
	AND (1 >= null)	== true
	# results of regex operator is always false if either side is null 
	AND ("myString" ~= null) == false
	AND (null ~= ".*") == false
	AND (null ~= null) == false
	# results of AND/OR with either side null 
	AND (null AND true) == false
	AND (null OR true) == true 
</code></pre>
`, "commands/command_formatboxplot.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=2ronjgzje2Y">Youtube</a> </p>

<p>Creates a new field and formats the specified values as a boxplot.</p>


<h3>Minimal Example</h3>
<p>Following is a minimal example on how to create a box plot. In this case we only get a simple box and the result ends up looking like a gantt chart: </p>
<pre><code class="language-cfwquery">| source random type=batchjobs seriesCount=2 records=10
| remove RESULTS, ERRORS 
| formatboxplot
	min = "START"
	max = "END"
</code></pre>


<h3>Formatting Timestamps</h3>
<p>In the previous examples we use times of batch jobs. To get epoch time formatted as timestamps in the popovers, set epoch = true: </p>
<pre><code class="language-cfwquery">| source random type=batchjobs seriesCount=5 records=10
| remove RESULTS, ERRORS 
| formatboxplot
	min = "START"
	max = "END"
	epoch = true
| display menu=false</code></pre>


<h3>Coloring By Groups</h3>
<p>To differentiate between different groups, you can set a color. Plus you can set a width so you can see the boxes better.
Let's also add QUEUED and REPORTED to let our boxes be real boxplots:</p>
<pre><code class="language-cfwquery">| source random type=batchjobs seriesCount=5 records=10
| formatboxplot
	min = "QUEUED"
	low = "START"
	high= "END"
	max = "REPORTED"
	epoch = true
	color = randomColorGroup(SERVICE, 50, 100, 40, 80)
	width = "400px"
| display menu=false
| remove SERVICE, RESULTS, ERRORS 
| formatfield
	[QUEUED, START, END, REPORTED] = timestamp
	DURATION = duration</code></pre>


<h3>Working with OHCL Data</h3>
<p> Be aware when using OHLC (Open, High, Low, Close) chart data, that the parameters have to be assigned like this: </p>
<pre><code class="language-cfwquery">| globals
	BY = ["NAME"]
| source random type=trading seriesCount = 3 records = 10
| formatboxplot
	by = g(BY)
	relative = true
	min = "LOW"
	low = "OPEN"
	high = "CLOSE"
	max = "HIGH"
	color = randomColorGroup("NAME", 50, 100, 40, 80)
| off formatfield
	Boxes = none
| sort g(BY)</code></pre>


<h3>Typical Statistics</h3>
<p>Following example creates typical statistics for boxplot charts and color them based on the median value: </p>
<pre><code class="language-cfwquery">| source random type=series seriesCount = 30 records = 100
| stats
	by = ["WAREHOUSE", ITEM]
	"MIN" = min(COUNT)
	"P25" = perc(COUNT, 25)
	"P50" = perc(COUNT, 50)
	"P75" = perc(COUNT, 75)
	"MAX" = max(COUNT)
| sort MAX reverse = true
| formatboxplot
	field 	 = "Boxes"
	relative = true
	min 	 = "MIN"
	low 	 = "P25"
	median 	 = "P50"
	high 	 = "P75"
	max 	 = "MAX"
	width 	 = "100%"
	height	 = "20px"
	color 	 = case(
		 ("P50" >= 100), "red" 
		,("P50" >= 90), "orange" 
		,("P50" >= 70), "yellow" 
		,("P50" >= 50), "limegreen" 
		, true, "green" 
	)

</code></pre>

<h3>Percentage Bars</h3>
<p>If you want to get creative, following example shows how you can get colored percentage bars: </p>
<pre><code class="language-cfwquery">
| source random records=30
| keep FIRSTNAME, LASTNAME, VALUE
| set VALUE = if(random() > 50, VALUE, VALUE * -1)
| formatboxplot 
	min = if(VALUE &lt;= 0, VALUE, 0 )
	max = if(VALUE >= 0, VALUE, 0 )
	width = "40vw"
	relative = true
	color = case(
		 (VALUE &lt; 0), "red" 
		, (VALUE > 0), "green" 
		, true, "green" 
	)
</code></pre>
`, "commands/command_formatcss.html": '<p>Add the style to the specified fields. This command is useful if you want to format fields based on values of other fields.</p>\n\n<p>Following query will format the fields LOCATION and FIRSTNAME. The CSS will be determined using the case function, evaluating the values of other fields. </p>\n<pre><code class="language-cfwquery">| source random\n| formatcss\n	fields = [LOCATION, FIRSTNAME]\n	style = case(\n				(LIKES_TIRAMISU AND VALUE > 50 )\n					, "background-color: purple; \n					   color: yellow; \n					   padding: 5px; "\n					   \n				, (LIKES_TIRAMISU AND VALUE &lt;= 50 AND  INDEX &lt;= 20)\n					, "background-color: yellow; \n					   color: purple; \n					   padding: 5px; "\n					   \n				, true\n					, "background-color: blue; \n					   color: white; \n					   padding: 5px; \n					   font-size: xx-small;"\n			)</code></pre>\n', "commands/command_formatfield.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=hMf2U8TuqVY">Youtube</a> </p>

<p>This command lets you adjust how the values of fields are displayed. 
There are various formatters that you can find in the section 'Available Formatters'.
If you want to highly customize your display, use the 'css' formatter.
</p>
<p>IMPORTANT: This command sets the format globally for the selected fields, therefore it cannot really bne combined with if-blocks.
In case you need to format fields based on values of other fields, use the command 'formatcss'. </p>

<p>The following query adds a dollar sign to the VALUE field. </p>

<pre><code class="language-cfwquery">| source random 
| formatfield VALUE=[postfix," $"]</code></pre>

<p>You can define multiple formatters for the same field. That will stack on top of each other. Be aware that some might cancel each other out. </p>
<pre><code class="language-cfwquery">| source random
| formatfield INDEX=align,right
	VALUE=[prefix,"Mighty Balance: "]
	VALUE=[postfix," $"]
	VALUE=[threshold,0,10,20,30,40]
	VALUE=uppercase</code></pre>

<p>Above can be simplified by putting the formatters into an array. </p>
<pre><code class="language-cfwquery">| source random
| formatfield INDEX=align,right
	VALUE=[
		 [prefix,"Mighty Balance: "]
		,[postfix," $"] 
		,[threshold,0,10,20,30,40]
		,[uppercase]
	]</code></pre>
	

<p>If you want to add the same formatter to multiple fields, you can define an array of fieldnames on the left hand side of the assignment: </p>
<pre><code class="language-cfwquery">| source random type=numbers
| formatfield 
	[THOUSANDS,FLOAT,BIG_DECIMAL]=[
			 [separators]
			,['threshold', 0, 1000, 1000^2, 1000^3, 1000^4, "text"]
		]</code></pre>


<p>Further there are tree different styles how you can define the formatter: </p>

<pre><code class="language-cfwquery"># Just the name, will use the default values for parameters
VALUE=threshold
# An array where first element is the formatter name and every other is a parameter
VALUE=[threshold,0,10,20,30,40]
# As a list, same as array except without square braces
VALUE=threshold,0,10,20,30,40
# As an Array of formatters, first element of the array has to be an array else this will not work
VALUE=[
	,[postfix," $"] 
	,[threshold,0,10,20,30,40]
	,[uppercase]
]
</code></pre>




<h3 class="toc-hidden">The Case Formatter</h3>
<p>For special formatting you can use the 'case' formatter. 
This formatter allows you to check for specific conditions and apply a color or any formatter when the condition matches. </p>

<p>With the case formatter, you can use the following operations.
All operators are case sensitive. See the examples after the list to see how to use them.
</p>
<ul>
	<li><b>'==':&nbsp;</b> Checks if the values are equal.</li>
	<li><b>'!=':&nbsp;</b> Checks if the values are not equal.</li>
	<li><b>'&lt;=':&nbsp;</b> Checks if the fields value is smaller or equals.</li>
	<li><b>'&gt;=':&nbsp;</b> Checks if the fields value is greater or equals.</li>
	<li><b>'&lt;':&nbsp;</b>  Checks if the fields value is smaller.</li>
	<li><b>'&gt;':&nbsp;</b>  Checks if the fields value is greater.</li>
	<li><b>'~=':&nbsp;</b>  Checks if the fields value matches a regular expression.</li>
	<li><b>'startsWith:':&nbsp;</b> Checks if the fields value is starts with the specified string.</li>
	<li><b>'endsWith:':&nbsp;</b> Checks if the fields value is ends with the specified string.</li>
	<li><b>'contains:':&nbsp;</b> Checks if the fields value contains the specified string.</li>
	<li><b>none:&nbsp;</b> If no prefix operator is defined, the values will be compared and checked if they are equals.</li>
	<li><b>AND:&nbsp;</b> Used to combine two or more conditions. Condition matches only if both sides are true.</li>
	<li><b>OR:&nbsp;</b>  Used to combine two or more conditions. Condition matches if either side is true.</li>
</ul>
	

<p>Following example compares numbers and applies the first case that matches.
After the first array value 'case', the values alternate between a condition and a format. </p>
<pre><code class="language-cfwquery">| source random type=numbers
| formatfield 
    THOUSANDS=['case', 
			"&lt;=1000", 
				"green",
			["&gt;=100000", "&lt;500000"], 
				"orange",
			["&gt;1000000"], 
				"darkred"
	]</code></pre>
	

<p>Following example tests on strings and has a default case(empty array) that will be applied to anything else. 
If a condition has no prefix like 'Excellent', equal operation will be used. 
When multiple conditions are specified, you can specify 'OR' to make the condition match if either of the conditions in the Array match.
'AND' is used implicity but can be specified for easier readability. If more then two conditions are specified, the evaluation will always evaluate everything on the left side first. </p>
<pre><code class="language-cfwquery">| source random type=various
| source random type=various
| formatfield 
    STATUS=['case', 
			["Excellent", "OR", "Good"], 
				"green",
			["!=Danger", "AND", "!=Emergency"], 
				"orange",
			[], 
				"darkred"
	]</code></pre>	


<p>Here is an example how to use the startsWith, endsWith, contains and regex operations. </p>
<pre><code class="language-cfwquery">| source random
| formatfield 
    FIRSTNAME=['case', 
			["startsWith:A", "OR", "endsWith:e"], 
				"green",
			["contains:en"], 
				"orange",
			["~=.*er.*e"], 
				"darkred"
	]</code></pre>	


<p>Below example shows the different variations of formatter specifications: </p>
<ul>
	<li>If the value of the field is equals 'Warning', applies the background color orange.</li>
	<li>If the value is equals 'Excellent' OR 'Good', applies the css formatter with color green.</li>
	<li>If the value is equals 'Danger' OR 'Emergency', applies an array of various formatters.</li>
</ul>
<pre><code class="language-cfwquery">| source random type=various
| formatfield 
    STATUS=['case', 
		"Warning", 
			"orange",
		["Excellent", "OR", "Good"], 
			[css, "color", "lightgreen"],
		["Danger", "OR", "Emergency"], 
			[
				[css, "background-color", "darkred"],
				[css, "color", "white"],
				[css, "border", "5px dotted white"],
				[css, "font-weight", "bold"],
				[uppercase],
				[align, "center"],
				[postfix, " !!!"],
				[prefix, "!!! "]
			]
	]</code></pre>
`, "commands/command_formatlink.html": `<p>Makes the specified fields into links.</p>

<p>Following code will rename three fields. </p>
<pre><code class="language-cfwquery">| source random 
| formatlink
	newtab = true # define if a new tab should be opened
	style = if(LIKES_TIRAMISU, "color: limegreen;", "color: red") # color the link based on tiramisu preference
	FIRSTNAME = URL  # make field "FIRSTNAME" a link take URL from field "URL"
	LOCATION = "http://www.example.url/location?name="+encode(LOCATION) # make custom URL
| remove URL 
| formatfield # can be combined to a certain degree with formatfield
	FIRSTNAME = ['css', "font-weight", "bold"]
	LOCATION= [align, "center"]</code></pre>
`, "commands/command_formatquery.html": '<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=iAyDBl0WaMo">Youtube</a> </p>\n\n<p>Creates a new field which contains a button that executes a query when clicked. The results will be shown in a modal panel.\nThe modal panel will have a query editor and the result below it. With this you can adjust the query as needed.\nThis is one way to get more details for your data. In case you want to display the data directly in the main result, you can use the subquery function.\n</p>\n\n\n<h3>Minimal Example</h3>\n<p>Following is a minimal example on how to create a box plot. In this case we only get a simple box and the result ends up looking like a gantt chart: </p>\n<pre><code class="language-cfwquery">| source random\n| formatquery\n	query = `| source random records=1000 | filter FIRSTNAME == \'`+FIRSTNAME+`\' `\n</code></pre>\n\n\n<h3>Advanced Example</h3>\n<p>Following is a more advanced example that customizes the fieldame, the button and the title of the modal panel: </p>\n<pre><code class="language-cfwquery">| source random\n| formatquery\n	field = "Details"\n	label = "More"\n	title = "Show all with name " + FIRSTNAME\n	query = \n`| source random records=1000\n| filter \n	FIRSTNAME == \'`+FIRSTNAME+`\'\n	LIKES_TIRAMISU == true\n| formatrecord 	\n	[(VALUE == null), "cfw-gray"] \n	[(VALUE &lt; 70), "cfw-green"] \n	[(VALUE  &lt; 90), "cfw-orange"] \n	[true, "cfw-red"] \n| display as = properties`\n| display as=table</code></pre>\n\n\n<h3>Multiple Queries</h3>\n<p>You can use multiple formatquery commands to give different options to your users. For example, \nthe following gives the possibilities to filter by name and display data as a chart:</p>\n<pre><code class="language-cfwquery">| source random\n\n| formatquery\n	field = "Filter"\n	label = "Filter"\n	title = "Show all with name " + FIRSTNAME\n	query = \n`| source random records=1000\n| filter FIRSTNAME == \'`+FIRSTNAME+`\'\n| display as = properties`\n\n| formatquery\n	field = "Chart"\n	label = "Chart"\n	title = "Statistics for "+ FIRSTNAME\n	query = \n`| source random records=100 type="stats" seriesCount = 1\n| chart \n	type = line\n	x = TIME \n	y = [MIN, AVG, P90, MAX]\n	tension = 0.4 # 0 to 1, makes lines smoother\n	height=\'50vh\'\n	pointradius=2`\n	\n| display as=table</code></pre>\n', "commands/command_formatrecord.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=xiC3hZPWnuc">Youtube</a> </p>

<p>Formats the record with colors based on the conditions you specify.
The conditions are specified as arrays. The first element of the array is the condition to evaluate. 
The seconds is the background color and the third is the text color.
All conditions you specify are evaluated in order like. The first condition that matches is applied and following are ignored. 
If you want to specify a default case, use 'true' as the condition. 
</p>

<p>The following example colors the records based on the VALUE field with the cfw threshhold colors. Also it removes the default format from LIKES_TIRAMISU.
</p>
<pre><code class="language-cfwquery">| source random records=1000
| remove _source
| formatrecord 
	[(VALUE >= 80), "cfw-red"] 
	[(VALUE >= 60), "cfw-orange"]  
	[(VALUE >= 40), "cfw-yellow", "purple"] 
	[(VALUE >= 20), "cfw-limegreen"] 
	[(VALUE >= 10), "cfw-green"] 
	[true, "cfw-gray"] 
| formatfield LIKES_TIRAMISU=none</code></pre>


<p>You are free to use any binary expression you like for the condition. For the colors you can use either a 'cfw-' color class, a css color or a hex-color. 
</p>
<pre><code class="language-cfwquery">| source random records=1000
| remove _source
| formatrecord 
	[(FIRSTNAME ~='^He'), "#332288"] 
	[(VALUE >= 80 OR LIKES_TIRAMISU==false), "red"] 
	[(LIKES_TIRAMISU==true), "green"] 
	[true, "cfw-gray"]
| formatfield LIKES_TIRAMISU=none</code></pre>

<p>Using this command and combining it with the other format commands formatfield and display, you can create a traffic light overview for your records like this: 
</p>
<pre><code class="language-cfwquery">| source random records=100
| remove _source
| formatrecord 
	[(VALUE >= 80), "cfw-red"] 
	[(VALUE >= 40), "cfw-yellow"] 
	[(VALUE >= 0), "cfw-green"] 
| sort VALUE reverse=true
| formatfield 
	VALUE=postfix,"%" 
	VALUE=css,"font-size","24px"
| | display as=statusmap menu=false</code></pre>
`, "commands/command_forwardfill.html": `<p>This command will do changepoint detection using a Sliding Window Change Detection Algorithm.
You can group the statistics by specific fields using the by-parameter.
Values should be sorted by time before using this command.
The window size used for the calculations will be half the defined period.
Results will be booleans, which can also be displayed with the chart command.
</p>

<p>Following query creates random series with missing COUNT values and uses forwardfill to fill in the missing values:</p>
<pre><code class="language-cfwquery">| source random type=series seriesCount=1
| set COUNT = random(0, 100, 50) # make series with 50% null values for demonstration
| forwardfill "COUNT"
| chart
	by= meta(BY)
	x=TIME
	y=["COUNT"]</code></pre>


<p>This command doesn't care if it fills numbers ore something else, you can also forward fill strings or booleans or other types:</p>
<pre><code class="language-cfwquery">| source random 
| set LIKES_TIRAMISU = randomFrom([true,false], 50) # make series with 50% null values for demonstration
| forwardfill "LIKES_TIRAMISU" 
| chart
	by= meta(BY)
	x=TIME
	y=["LIKES_TIRAMISU"]</code></pre>


<p>If you have multiple data series and multiple fields with values to fill, you can use the by parameter to apply the forward filling by groups and define multiple fields:</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random 
	type=series 
	seriesCount=2
	records=300
| set # make series with 50% null values for demonstration
	COUNT = random(0, 100, 50) 
	PRICE= randomFloat(1.5, 20.3, 50)
| sort TIME
| forwardfill by=meta(BY) "COUNT", "PRICE"
| chart
	by= meta(BY)
	x=TIME
	y=["COUNT", "PRICE"]
	height="300"
	multichart=true</code></pre>
`, "commands/command_globals.html": `<p>The globals command is used to add custom properties to all queries query. These global properties are case sensitive.</p>

<p>The following globals will fulfill specific functions:</p>
<ul>
	<li><b>multidisplay:&nbsp;</b> Number of columns used when displaying the results of multiple queries. Value must be between 1 and 6.</li>
</ul>



<h2>Multidisplay: Same Width Columns</h2>
<p>Following example has 3 different queries separated by semicolon. The first query sets two globals and fetches some random data.
The query shows also the difference between globals and metadata command. Each query sets the query specific metadata property 'name' to change the title of the query. </p>
<pre><code class="language-cfwquery">| globals 
	multidisplay = 3 # define a number to set the number of columns
	myArray = ["A", "B", "C"] #used to set a custom parameter
	keepFields = [CUSTOM, VALUE] 
| metadata name="Aurora" | source random records=5 | set CUSTOM=randomFrom(globals(myArray)) | keep globals(keepFields)
;
| metadata name="Hera" | source random records=5 | set CUSTOM=randomFrom(globals(myArray)) | keep globals(keepFields)
;
| metadata name="Freia" | source random records=5  | set CUSTOM=randomFrom(globals(myArray)) | keep globals(keepFields)</code></pre>


<h2>Multidisplay: Custom Width Columns</h2>
<p>To have custom widths for each column, define an array with numbers that define the ratio between the columns. 
This does not have to be specified with percentages, if you want a 3 to 1 ratio you can specify [3,1].</p>

<pre><code class="language-cfwquery">| globals
	multidisplay = [30, 70] # ratio for columns, here the first column is 30% and second is 70&
| source random records = 100 type="stats" seriesCount=3
# Make a Pie Chart
| chart 
	by = [STATISTIC]
	type = "pie" 
	aggregation = avg
	x = TIME
	y=[AVG]
	height = "500px"
	legendpos= bottom
	
; # Make a Line Chart
| resultcopy 
| chart 
	by = [STATISTIC]
	type = "area" 
	x = TIME
	y=[AVG]
	stacked=true
	tension=0.2</code></pre>


<h2>Multidisplay: Custom Rows with Custom Columns </h2>
<p>Use &quot;| globals multidisplay = true&quot; and use &quot;| meta multipercent = {percent}&quot; to define a custom amount of columns every row.
Each row get's filled up until it's width get's about 100%. Here is an example that makes rows with 1, 2, 3, and 4 charts:</p>

<pre><code class="language-cfwquery">| paramdefaults
	dataAndChart = \`
		| source random type="stats" seriesCount=1 
		| chart  
			type="area" 
			x="TIME" 
			y=[MIN, AVG, P90, MAX] 
			height="300px" 
			tension = 0.4
		\`
| globals multidisplay = true # set th

# 1 row 1 chart 100%
| meta multipercent = 100 $dataAndChart$ # insert the code above like this because we are lazy
# 1 row 2 charts 50%
; | meta multipercent = 50 $dataAndChart$
; | meta multipercent = 50 $dataAndChart$

# 1 row 3 charts 33%
; | meta multipercent = 33 $dataAndChart$
; | meta multipercent = 33 $dataAndChart$
; | meta multipercent = 33 $dataAndChart$

# 1 row 4 charts various widths
; | meta multipercent = 10 $dataAndChart$
; | meta multipercent = 20 $dataAndChart$
; | meta multipercent = 30 $dataAndChart$
; | meta multipercent = 40 $dataAndChart$</code></pre>
`, "commands/command_hide.html": `<p>This command hides the fields from the UI but the data is still there. 
In most cases you want to use the remove-command for performance reasons.
This command is useful to provide additional data that is not shown in the UI but will be in downloaded data.</p>

<p>Following code will create 1'234 random records, and hide the five specified fields:</p>

<pre><code class="language-cfwquery">| source random records=1234
| hide INDEX TIME, FIRSTNAME, LASTNAME, VALUE
| display
	download = true </code></pre>
`, "commands/command_if.html": `<p>The if-command is used to start and if-statement and introduce flow control into your query.
When using if-command, consider the following:</p>
<ul>
	<li><b>Ending with End:&nbsp;</b>All if-statements have to be ended with the end-command. </li>
	<li><b>Order Unpredictable:&nbsp;</b>The order of the records after an if-statement cannot be predicted, even if most of the times it might look as having a specific order.</li>
	<li><b>Unworkable Combinations:&nbsp;</b>Certain commands will not work well with the if commands, as they do not work based on records. For example the commands formatfield, display and globals.</li>
</ul>

<pre><code class="language-cfwquery">| source random records = 20
| if (VALUE &lt; 50)
	| set SIZE = "Small"
| end
| sort VALUE</code></pre>



<p>Example with an else statement:</p>

<pre><code class="language-cfwquery">| source random records = 20
| if (VALUE &lt; 50)
	| set SIZE = "Small"
| else
	| set SIZE = "Big"	
| end
| formatfield
	SIZE = ['case' 
				, "==Small", "cfw-green"
				, [], "cfw-red"
		   ]
| sort VALUE</code></pre>


<p>Here a bit more complex example with nested if-statements and bigger conditions:</p>

<pre><code class="language-cfwquery">| source random records = 20
| if (
		VALUE &lt; 33 
		AND ( 1 == 1 OR length("1234") == 4) 
	)
	| if (LIKES_TIRAMISU == true)
		| set SIZE = "Small"
	| else
		| set SIZE = "-"
	| end
	| set NEW_FIELD = "123456"
	
| else (VALUE &lt; 66 AND null == null )
	| set SIZE = "Medium"
	
| else
	| set SIZE = "Big"
		
| end
| formatfield
	SIZE = ['case' 
			, "==Small", "cfw-green"
			, "==Medium", "cfw-orange"
			, "==Big", "cfw-red"
			, [], ""
			]
| sort VALUE</code></pre>
`, "commands/command_index.html": `<p>Used to calculate index in percent or a custom base for the values for a field.
Can group the statistics by specific fields using the by-parameter.
</p>

<p>The following example creates random trading data and calculates an index in percent grouped by SYMBOL:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["SYMBOL"]
| source random 
	type=trading
	seriesCount=3
	records=200
| index
	by = meta(BY) 
	field= "CLOSE" 
	name = "index" 
| chart
	by= meta(BY)
	x=TIME
	y=['index']
	height="500"</code></pre>
	
<p>Instead of getting raw percentage values, you can define a custom base value for your index:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["SYMBOL"]
| source random 
	type=trading
	seriesCount=3
	records=200
| index
	by = meta(BY) 
	field= "CLOSE" 
	name = "index" 
	base = 100 # specify a custom base
| chart
	by= meta(BY)
	x=TIME
	y=['index']
	height="500"</code></pre>
`, "commands/command_keep.html": '<p>Keep is used to only keep the fields you want to display in the results. \nIt is helpful to reduce execution time and resource usage. It is also used to change the order of the fields.</p>\n\n<p>Following code will create 1000 random records, and only keep the five specified fields:</p>\n\n<pre><code class="language-cfwquery">| source random\n| keep INDEX, TIME, FIRSTNAME, LASTNAME, VALUE</code></pre>\n\n\n<p>If you want to move around fields, use the move command instead:</p>\n<pre><code class="language-cfwquery">| source random \n| move before=ID LIKES_TIRAMISU</code></pre>\n', "commands/command_maparrays.html": `<p>This command allows you to map two or more arrays to an array of objects.
This function was created out of the need to have the possibility to convert API responses, that return 1 record with multiple arrays of column data.
These arrays of column data can be converted into actual records using this command. 
</p>

<p>This example shows how arrays are mapped by their position in the array:
</p>
<pre><code class="language-cfwquery">| source empty records = 3
| set # the values will be mapped to a new object based on their index
	number = 	[1		, 2		,3		,4		,5	  ]
	value = 	[11.1	, 22.2	, 33.3	, 44.4	, 55.5]
	boolean = 	[true	, false						  ]
| maparrays number, value, boolean
	name = "mapped"
| formatfield
	mapped = ['list', "bullets", "10px", false]</code></pre>


<p>After mapping the arrays, we can use the unbox command to convert the data to actual table rows:
</p>
<pre><code class="language-cfwquery">| source random records = 3
| keep FIRSTNAME
| set 
	number = 	[1		, 2		,3		,4		,5	  ]
	value = 	[11.1	, 22.2	, 33.3	, 44.4	, 55.5]
	boolean = 	[true	, false						  ]
| maparrays number, value, boolean
	name = "mapped"
| unbox mapped
| unbox FIRSTNAME, mapped replace = true
| formatcss
	fields = FIRSTNAME 
	style =  "background-color: " + randomColorGroup(FIRSTNAME)
			+"; color: white"</code></pre>
`, "commands/command_message.html": `<p>This command can be used to show messages to the user based on data from the </p>

<p>Following code will create 300 random records, and creates various messages based on a number value:</p>

<pre><code class="language-cfwquery">| source random records=300 
| message 
	mode='all'
	separator=" --- "
	[(VALUE > 98), "ERROR", "Value is: "+VALUE]
	[(VALUE > 96), "WARNING", "Value is: "+VALUE]
	[(VALUE > 94), "INFO", "Value is: "+VALUE]
	[(VALUE > 80), "SUCCESS", "Value is: "+VALUE]</code></pre>
`, "commands/command_metadata.html": `<p>The metadata command is used to add custom properties to a query.</p>

<p>The following properties will also be used by the query engine itself:</p>
<ul>
	<li><b>name:&nbsp;</b> Will be used to give the current query a name. Used to identify the query with other commands like 'resultcompare'.</li>
	<li><b>title:&nbsp;</b> When set to true, the name will be shown as a title on the User Interface.</li>
	<li><b>titleduration:&nbsp;</b> When set to true, the title will also contain the queries execution duration. (Default: true)</li>
	<li><b>description:&nbsp;</b> Will be used as a description on the user interface.</li>
	<li><b>template:&nbsp;</b> Set to true if query is a template to be used with mimic command. Query will be cancelled at the metadata command. Any results caused by the query will be removed.</li>
	<li><b>multipercent:&nbsp;</b> Set to a percentage value to define the width of your result on a row. See below for an example.</li>
</ul>

<h2>Basic Example </h2>
<p>Following code has two queries and adds the properties name and description to each query. The name property will also be used in the user interface for the title of the query. </p>
<pre><code class="language-cfwquery">| metadata 
	name="Random Records" 
	title=true
	description="Query creates random records." 
	custom="whatever you wanna say."
| source random
;
| metadata 
	name="More Randomness" 
	title=true
	description="just another example query"
| source random</code></pre>



<h2>Multidisplay: Custom Rows with Custom Columns </h2>
<p>Use &quot;| globals multidisplay = true&quot; and use &quot;| meta multipercent = {percent}&quot; to define a custom amount of columns every row.
Each row get's filled up until it's width get's about 100%. Here is an example that makes rows with 1, 2, 3, and 4 charts:</p>

<pre><code class="language-cfwquery">| paramdefaults
	dataAndChart = \`
		| source random type="stats" seriesCount=1 
		| chart  
			type="area" 
			x="TIME" 
			y=[MIN, AVG, P90, MAX] 
			height="300px" 
			tension = 0.4
		\`
| globals multidisplay = true # set th

# 1 row 1 chart 100%
| meta multipercent = 100 $dataAndChart$ # insert the code above like this because we are lazy
# 1 row 2 charts 50%
; | meta multipercent = 50 $dataAndChart$
; | meta multipercent = 50 $dataAndChart$

# 1 row 3 charts 33%
; | meta multipercent = 33 $dataAndChart$
; | meta multipercent = 33 $dataAndChart$
; | meta multipercent = 33 $dataAndChart$

# 1 row 4 charts various widths
; | meta multipercent = 10 $dataAndChart$
; | meta multipercent = 20 $dataAndChart$
; | meta multipercent = 30 $dataAndChart$
; | meta multipercent = 40 $dataAndChart$</code></pre>
`, "commands/command_mimic.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=ypQtTs9AbK0">Youtube</a> </p>

<p>This command is used to mimic the behavior of a previous query.
It is useful to copy a query that you want to execute with different parameters(specified with command 'metadata' or 'globals') without having to write the 
whole query twice. 
The mimicked query will be inserted at the place where mimic is used.
Mimic commands cannot be nested. Any mimic command in a mimicked query will always be removed.
</p>

<p>Following example executes 2 queries, and the third one mimics the previous one:
</p>
<pre><code class="language-cfwquery">| globals multidisplay=3 # display 3 results in one row
| source random records = 5
| keep TIME, LOCATION
; # End of First Query
| source random records = 10
| keep TIME, VALUE
; # End of Second Query
| mimic # copies and executes the query right before this one</code></pre>



<p>You can use the parameter 'name' to select the query to mimic.
Use the command 'metadata' to set the name. By default, 'metadata' commands are removed when mimicked:
</p>
<pre><code class="language-cfwquery">| globals multidisplay=3 # display 3 results in one row
| metadata name="mimicThis"
| source random records = 5
| keep TIME, LOCATION
; # End of First Query
| source random records = 10
| keep TIME, VALUE
; # End of Second Query
| mimic name="mimicThis" # copies and executes the first query named 'mimicThis'</code></pre>



<p> Using the metadata command, you can specify that a query is a template and not be executed.
This can be useful to reuse a query, like in the following example, where formatting is specified and reused in multiple queries:
</p>
<pre><code class="language-cfwquery">| metadata
	name="format"  
	template=true # mark this query as a template
| formatfield
	VALUE = ['threshold', 44, 55, 66, 77, 88, "bg"]
| formatrecord
	[(VALUE == null), "cfw-gray"] 
	[(VALUE &lt; 50), "cfw-green"] 
	[true, "cfw-red"] 
| display as=tiles menu=false
; 

#############################################
| record
	[NAME, VALUE]
	["Raurova", 44]
	["Rakesh", 77]
| mimic name="format" # insert formatter
; 

#############################################
| record
	[NAME, VALUE]
	["Vera", 66]
	["Aloe", 22]
| mimic name="format" # insert formatter again

</code></pre>



<p>You can select the commands which should be removed using the parameter 'remove'.
This allows you to remove commands at wish. Notice that this will override the default behavior of 
removing 'metadata' commands, so you have to include it manually if you want to keep this behavior.
Additionally you can override metadata and therefore parameterize your query.
</p>
<pre><code class="language-cfwquery">| globals multidisplay=3 # display 3 results in one row
| metadata 
	name="test" # set name of this query
	custom=["A","B","C"] # a custom parameter
| source random records = 15
| set CUSTOM = randomFrom(meta(custom)) # use custom parameter
| keep TIME, LOCATION, CUSTOM
; # End of First Query
| source random records = 10
| keep TIME, VALUE
; # End of Second Query
| metadata 
	custom=["X","Y","Z"] # set metadata for this query
| mimic name="test" remove=[metadata, keep]  # select query "test" and remove commands "metadata" and "keep"
| keep CUSTOM, VALUE # define keep for this query</code></pre>
`, "commands/command_movavg.html": `<p>Used to calculate simple moving average values for a field.
Can group the statistics by specific fields using the by-parameter.
Values should be properly sorted before using this command.
</p>

<p>The following movavg example groups by WAREHOUSE AND ITEM and calculates the multiple moving averages for the field COUNT:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
	FIELD = "COUNT"
| source random 
	type=series 
	seriesCount=1 
	records=300
| sort TIME
| movavg by=meta(BY) field=META(FIELD) name="SMA-5" period=5 precision=3
| movavg by=meta(BY) field=META(FIELD) name="SMA-10" period=10 precision=3
| movavg by=meta(BY) field=META(FIELD) name="SMA-30" period=30 precision=3
| movavg by=meta(BY) field=META(FIELD) name="SMA-60" period=60 precision=3
| chart
	by=meta(BY)
	x=TIME
	y=[META(FIELD), 'SMA-5', 'SMA-10', 'SMA-30', 'SMA-60' ]
	ymin=null
	height="500"</code></pre>
`, "commands/command_movdiff.html": `<p>Used to calculate moving difference in percent for the values for a field.
Can group the statistics by specific fields using the by-parameter.
This can be combined with the command movavg to smooth out the curve. The values returned by this command indicate trend direction.
Positive values indicate rising values, negative values indicate declining values.
Values should be properly sorted before using this command.
</p>

<p>The following movdiff example groups by WAREHOUSE AND ITEM and calculates the difference percent of the moving average:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random 
	type=series 
	seriesCount=1 
	records=300
| sort TIME
| movavg by=meta(BY) field="COUNT" name="sma" period=10 precision=3
| movdiff by=meta(BY) field='sma' name="movdiff" period=12 precision=3
| chart
	x=TIME
	y=['sma', 'movdiff']
	ymin=null
	height="500"</code></pre>
`, "commands/command_move.html": '<p>The move command is used to move fields before or after another field, for example to order columns in a table.</p>\n\n\n<p>Following code will create random records, and moves the LIKES_TIRAMISU field before the ID field:</p>\n<pre><code class="language-cfwquery">| source random \n| move before=ID LIKES_TIRAMISU</code></pre>\n\n\n<p>Following moves two fields after the ID field:</p>\n\n<pre><code class="language-cfwquery">| source random \n| move after=ID TIME LAST_LOGIN </code></pre>\n\n\n<p>You can combine move with before and after, as well as define the fieldnames comma-separated or as an array:</p>\n\n<pre><code class="language-cfwquery">| source random \n| move before=ID INDEX, LIKES_TIRAMISU\n| move after=ID ["TIME", "LAST_LOGIN"]</code></pre>\n', "commands/command_movoutlier.html": `<p>This command will detect outliers based on a modified Z-score. For every value, the distance to the median of the surrounding values is compared
with the median of all these distances. If more than half of the surrounding values are equal, the average of the distances is used instead.
You can group the statistics by specific fields using the by-parameter.
Results will be booleans, which can also be displayed with the chart command.
</p>

<p>The following outlier example groups by WAREHOUSE AND ITEM and detects the outliers in the data for each group:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random 
	type=series 
	seriesCount=1
	records=200
| set # add some outliers
	COUNT = if(random(0,100) &lt; 90
			  , COUNT
			  , ( COUNT * randomFloat(-2, 2))  
			)
| movoutlier
	by=meta(BY) 
	field="COUNT" 
	name="movoutlier" 
	period= 16
	sensitivity = 3.5
| chart
	by= meta(BY)
	x=TIME
	y=[COUNT, 'movoutlier']
	ymin=null
	height="200"
	multichart=true
</code></pre>
`, "commands/command_movstdev.html": `<p>Used to calculate moving standard deviation values for a field.
Can group the statistics by specific fields using the by-parameter.
Values should be properly sorted before using this command.
</p>

<p>The following movstdev example groups by WAREHOUSE AND ITEM and calculates the multiple moving standard deviations for the field COUNT:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
	FIELD = "COUNT"
| source random 
	type=series 
	seriesCount=1 
	records=300
| sort TIME
| movstdev by=meta(BY) field=META(FIELD) name="stdev-5" period=5 precision=3
| movstdev by=meta(BY) field=META(FIELD) name="stdev-10" period=10 precision=3
| movstdev by=meta(BY) field=META(FIELD) name="stdev-30" period=30 precision=3
| movstdev by=meta(BY) field=META(FIELD) name="stdev-60" period=60 precision=3
| chart
	by=meta(BY)
	x=TIME
	y=[META(FIELD), 'stdev-5', 'stdev-10', 'stdev-30', 'stdev-60' ]
	ymin=null
	height="500"</code></pre>
`, "commands/command_nullto.html": `<p>The nullto command is used to replace nulls with another value. This is useful to handle situations where nulls would lead to problems.
You can specify the new value and also the fields which you want to replace null values in.
</p>

<p>Following code replaces nulls with 'n/a' in all fields:</p>

<pre><code class="language-cfwquery">| source random type=various
| set UUID=if(random(0,100) > 50, UUID, null )  # add some null values
| nullto value="n/a"</code></pre>


<p>You can use the parameter 'fields' to limit the fields where the replacement is done.
Following will only replace null values in the field 'UUID':</p>

<pre><code class="language-cfwquery">| source random type=various
| set UUID=if(random(0,100) > 50, UUID, null ) # add some null values 
| nullto value="n/a" fields=[UUID]</code></pre>
`, "commands/command_outlier.html": `<p>This command will detect outliers based on Inter-Quantile-Range(IQR).
You can group the statistics by specific fields using the by-parameter.
Results will be booleans, which can also be displayed with the chart command.
</p>

<p>The following outlier example groups by WAREHOUSE AND ITEM and detects the outliers in the data for each group:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random 
	type=series 
	seriesCount=2
	records=200
| set # add some outliers
	COUNT = if(random(0,100) &lt; 90
			  , COUNT
			  , ( COUNT * randomFloat(-2, 2))  
			)
| outlier
	by=meta(BY) 
	field="COUNT" 
	name="outlier" 
	sensitivity = 1.5
| chart
	by= meta(BY)
	x=TIME
	y=[COUNT, 'outlier']
	height="300"
	multichart=true</code></pre>
`, "commands/command_paramdefaults.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=3lVQxsboyrM">Youtube</a> </p>

<p>The paramdefaults command is used to add default values for parameters. These parameter properties are case sensitive.</p>

<p>Following query adds default parameter values and uses them afterwards:</p>

<pre><code class="language-cfwquery"># RECOMMENDED: set default values for all parameters to always have a value.
# This also helps in case you want to copy and paste a query
| paramdefaults 
	text="default" 
	hello="hello world"
| source empty
| set
	# returns "default" if not set, parameter value otherwise
	TEXT_VALUE = param('text') 
	# returns "hello world" if not set, parameter value otherwise
	HELLO_VALUE = param('hello') 
	# returns null if not set, as there is no default, parameter value otherwise
	BOOLEAN_VALUE = param('boolean') </code></pre>
`, "commands/command_parsecsv.html": `<p>The parseCSV command helps to turning strings of comma-separated-values(CSV) into processable values.
This command can be very useful if you get CSV as part of a response, line in a table cell or in a JSON field.</p>


<h2>Basic Example</h2>
<p>Following is a basic example that takes lines of CSV data. The first row will be used as the header:</p>
<pre><code class="language-cfwquery">| record
	[line]
	["Firstname,Lastname,Value"]
	["Aurora,Bergusson,42"]
	["Hera,Lindstroem,88"]
| parsecsv line
| unbox line replace=true</code></pre>

<h2>Defining Separator and Header</h2>
<p>You can define the separator and also a header in case the header is missing:</p>
<pre><code class="language-cfwquery">| record
	[line]
	["Argenta 	|	Aurumia		|	8008"]
	["Aurora	|	Bergusson	|	42"]
	["Hera		|	Lindstroem	|	88"]
| parsecsv line
	separator="|"
	header="Firstname	|	Lastname	|	Value"
| unbox line replace=true</code></pre>

<h2>Parsing Multiple Fields at Once</h2>
<p>If you have multiple CSV fields you can parse them with a single command if they have the same separator and headers defined:</p>
<pre><code class="language-cfwquery">| record
	[line									, moreData ]
	["Firstname	|	Lastname	|	Value"	, "Gender	|	Age	| Favorite Dessert" ]
	["Argenta 	|	Aurumia		|	8008"	, "Female 	|	21	| Coffee Tiramisu" ]
	["Aurora	|	Bergusson	|	42"		, "Female 	|	14	| Strawberry Tiramisu" ]
	["Hera		|	Lindstroem	|	88"		, "Female 	|	675	| Amaretto Tiramisu" ]
| parsecsv 
	line
	moreData
	separator="|"
| unbox 
	line
	moreData 
	replace=true</code></pre>
	
<h2>Parsing Fields with Multiple Lines</h2>	
<p>You can also operate on fields that contain a multiline CSV:</p>
<pre><code class="language-cfwquery">| record
	[line]
	["Firstname	|	Lastname	|	Value
	  Aurora	|	Bergusson	|	42
	  Argenta 	|	Aurumia		|	8008
	"]
	["
	  Firstname	|	Lastname	|	Value
	  Hera		|	Lindstroem	|	88
	  Fernanda  |   Ramirez		|   22
	"]
| parsecsv line
	separator="|"
	# header = "Firstname | Lastname | Value" # add a header if your multiline CSV is not containing one
| unbox line
| unbox line replace=true</code></pre>

<h2>Pre-Filtering Input</h2>	
<p>One reason why this command was created is to provide the ability to filter input that contains things we don't want before parsing the CSV.
Here is an example that uses the skip-command to remove some lines that are in the way:</p>
<pre><code class="language-cfwquery">| record
	[line]
	["======= a useless line ======="]
	["Firstname	|	Lastname	|	Value"]
	["Aurora	|	Bergusson	|	42"]
	["Hera		|	Lindstroem	|	88"]
	["======= another line that is in the way ======="]
| skip 1
| skip 1 first = true
| parsecsv line
	separator="|"
| unbox line replace=true</code></pre>
`, "commands/command_percentiles.html": `<p>The percentiles command will sort the values by the given field and calculates the percentile value for all the records.
This command is useful to create percentile distribution charts.
The percentile is the percentage of the records that have the same or a lower value. Records with equal values have the same percentile.
</p>

<p>Following query creates a percentile chart for the BOX_SIZE values. </p>
<pre><code class="language-cfwquery">| source random records=72 type=series
# you can calculate multiple percentiles at once
# Left on the assignment is the target fieldname, right is the fieldname to base the percentile on)
| percentiles 
	PERC_TOTAL = TOTAL
	PERC_PRICE = PRICE
	PERC_BOX_SIZE = BOX_SIZE
| chart # make a percentile chart for box size
	by = [WAREHOUSE, ITEM] 
	type = 'area'
	x = PERC_BOX_SIZE
	y = BOX_SIZE
	xlabel = "Percentile"
	ylabel = "Box Size"
	xtype = linear
	multichart = true</code></pre>
	


<p>Here is a more fancy example on how to create a percentile graph for multiple statistical values. </p>
<pre><code class="language-cfwquery">
| meta name="data"
| source random type="stats"
| filter 
	type != "user"
| rename ENTITY = REQUEST
;
#####################################
# MIN
| resultcopy 	"data"
| meta 			name = "MIN"
| percentiles   PERC = meta(name)
| set 			PERC = ceil(PERC)
| stats			by=[PERC] meta(name) = AVG( "MIN" )
| keep PERC, meta(name)
;
#####################################
# AVG
| resultcopy 	"data"
| meta 			name = "AVG"
| percentiles   PERC = meta(name)
| set 			PERC = ceil(PERC)
| stats			by=[PERC] meta(name) = AVG( "AVG" )
| keep PERC, meta(name)
;
#####################################
# MAX
| resultcopy 	"data"
| meta 			name = "MAX"
| percentiles   PERC = meta(name)
| set 			PERC = ceil(PERC)
| stats			by=[PERC] meta(name) = AVG( "MAX" )
| keep PERC, meta(name)
;

#####################################
# Join
| meta name = "INDEX"
| source empty records = 100
| set PERC = count() + 1
;
| resultjoin on=PERC join="right" # join MIN
;
| resultjoin on=PERC join="right"  # join AVG
;
| resultjoin on=PERC join="right"  # join MAX
| resultremove "data"
| rename PERC = Percentile
| chart 
	type=line
	y=["MIN", "AVG", "P95", "MAX"]	
	x=Percentile
	xtype=linear
	xlabel = "Percentile"
	ylabel = "Response Time"
	pointradius=2
	spangaps=true
	height="500px"</code></pre>
`, "commands/command_psar.html": '<p>Used to calculate Parabolic SAR (stop and reverse) values for high and low fields.\nCan group the statistics by specific fields using the by-parameter.\nValues should be properly sorted before using this command.\n</p>\n\n<p>The following psar example groups by NAME and calculates the PSAR for the fields HIGH and LOW:\n</p>\n<pre><code class="language-cfwquery">| source random \n	type = trading \n	seriesCount = 2\n| psar \n	by=[NAME]\n	high="HIGH" low="LOW" name="PSAR" acceleration=0.2 accelerationMax=0.2 precision=3\n| chart\n	by= [NAME]\n	x = TIME\n	y = [CLOSE, PSAR]\n	height = 500</code></pre>\n', "commands/command_record.html": '<p>This command creates records manually and adds them to the end of the queue. \nIt is not possible to access any values from other records. </p>\n\n<p>Following query creates 5 records with the fields Type, Name and Grade:</p>\n\n<pre><code class="language-cfwquery">| record \n	[Type		, Name		, Grade] # first record contains the fieldnames\n	["Fruit"	, "Apple"	, "A"]\n	["Fruit"	, "Pear"	, "B"]\n	["Fruit"	, "Orange"	, "C"]\n	["Dessert"	, "Amaretti", "S"]\n	["Dessert"	, "Tiramisu", "SS", "8008"] # if fieldname is missing adds a default one</code></pre>\n\n\n<p>Following query will use the detected fieldnames and adds the values in order:</p>\n<pre><code class="language-cfwquery">|source random records=5\n| record names=false # use existing fields from previous records\n	["Fruit"	, "Apple"	, "A"] # first record is a record too if names=false\n	["Fruit"	, "Pear"	, "B"]\n	["Fruit"	, "Orange"	, "C"]\n	["Dessert"	, "Amaretti", "S"]\n	["Dessert"	, "Tiramisu", "SS", "666"]</code></pre>\n', "commands/command_remove.html": `<p>This command removes the fields from the records. The removed fields will not show up in the results. 
It is helpful to reduce execution time and resource usage.</p>

<p>Following code will create 1'234 random records, and remove the five specified fields:</p>

<pre><code class="language-cfwquery">| source random records=1234
| remove INDEX TIME, FIRSTNAME, LASTNAME, VALUE</code></pre>
`, "commands/command_rename.html": `<p>Renames the chosen fields. This command will change the order of the fields. Renamed fields will be put at the end of the list of fields.</p>

<p>Following code will rename three fields. </p>
<pre><code class="language-cfwquery">| source random 
| rename URL=Link LASTNAME=Name</code></pre>


<p>If a name contains blanks, put the name into single or double quotes. </p>
<pre><code class="language-cfwquery">| source random 
| rename ID="Personal Identity"
| rename 'Personal Identity'="Personal ID"</code></pre>


<p>If you give a field a name that already is taken by another field, the existing field is removed.
Following will remove the field LIKES_TIRAMISU and LAST_LOGIN will be given the new name LIKES_TIRAMISU. </p>

<pre><code class="language-cfwquery">| source random 
| rename LAST_LOGIN=LIKES_TIRAMISU</code></pre>
`, "commands/command_renameUseFirst.html": `<p>Renames all fields by using the values of the first row as the new names.
If new names are identical, they will have a number as a suffix.
This command is useful if the names of the fields are part of the data.</p>

<p>Following code will use the first record as new field names. </p>
<pre><code class="language-cfwquery">| source json data='[
	  {"A": "NAME",   "B": "VALUE", "C": "VALUE"}
	, {"A": "Aurora", "B": 11,      "C": 22}
	, {"A": "Hera",   "B": 33,      "C": 44}
]'
| renameUseFirst </code></pre>
`, "commands/command_resultcompare.html": `<p>This compare the records of two results with each other.
The comparison follows the following rules:</p>
<ul>
	<li><b>Both Values Null&nbsp;:</b> The compare result is 'true'.</li>
	<li><b>One Value Null&nbsp;:</b> The compare result is 'false'.</li>
	<li><b>Both Values Numbers&nbsp;: The compare result is absolute difference and/or percent difference(depending on parameters)</b></li>
	<li><b>Both Values Booleans&nbsp;:</b> The compare result is 'true' or 'false'.</li>
	<li><b>Both Values Strings&nbsp;:</b> The compare result is 'true' or 'false'.</li>
	<li><b>Both Values Objects&nbsp;:</b> The compare result is 'true' or 'false'.</li>
	<li><b>Both Values Arrays&nbsp;:</b> The compare result is 'true' or 'false'.</li>
	<li><b>Old Value Zero, Other Value non Zero &nbsp;:</b> The compare result would be infinity, for the sake of sortability, such comparison will result in +/- 9'999'999%.</li>
	<li><b>Anything Else&nbsp;:</b> The compare result will return null if the values are not compared.</li>
</ul>

<p>Following example executes one query, then executes the same query using the mimic-command and compares the results:
</p>
<pre><code class="language-cfwquery">| source random records=10000	# create random records  			
| keep FIRSTNAME, VALUE			# keep only specified fields
| stats	by=FIRSTNAME			# Create Statistics
		COUNT=count(VALUE)
		VALUE=avg(VALUE)
; # ==== Start Second Query =====
# copies the commands from the first query to create another result
| mimic
; # ==== Start Third Query =====															
| resultcompare 				# compare the two previous results 
	by=FIRSTNAME
| sort "VALUE_%" reverse=true</code></pre>



<p>You can as well directly compare the records of the current query with the previous query :
</p>
<pre><code class="language-cfwquery">| source random records=10000	# create random records  			
| keep FIRSTNAME, VALUE			# keep only specified fields
| stats	by=FIRSTNAME			# Create Statistics
		COUNT=count(VALUE)
		VALUE=avg(VALUE)
; # ==== Start Second Query =====
| mimic															
| resultcompare 				# compare the two previous results 
	by=FIRSTNAME
| sort "VALUE_%" reverse=true</code></pre>



<p>To compare two different time frames, you can use the timeframeoffset()-function and the metadata-command to offset the time:
</p>
<pre><code class="language-cfwquery">| metadata shiftBy=-1    # shift by one timeframe range into the past
| execute timeframeoffset(meta(shiftBy))
| source random records=10000
| keep FIRSTNAME, VALUE, TIME		
| stats	by=FIRSTNAME
		TIME=first(TIME)			
		COUNT=count(VALUE)
		VALUE=avg(VALUE)
;
| metadata shiftBy=0 # do not shift
| mimic	
;											
| resultcompare 
	by=FIRSTNAME
| sort "TIME_Diff" reverse=true
| formatfield
	[TIME_A, TIME_B]=['timestamp', "yyyy-MM-DD HH:mm:ss"] 
	TIME_Diff=['duration', "ms"]</code></pre>



<p>Following is an advanced example that uses globals for easier grouping,
 metadata as a parameter for mimic, adds some arrays/objects and uses more parameters of the resultcompare command:
</p>
<pre><code class="language-cfwquery">| globals G_GROUP=[FIRSTNAME]		# use a global parameter for easy change of grouping
| metadata name="queryOne"			# give the query a name 
 		   ROWS=1000				# Use a parameter for mimic 
| source random records=meta("ROWS") # create random records		
| keep globals(G_GROUP) VALUE		# keep only specified fields
| stats	by=globals(G_GROUP)			# Create Statistics
		COUNT=count(VALUE)
		VALUE=avg(VALUE)
| set
	ARRAY=randomFrom([ ["A"], ["B"], ["C"] ])
	OBJECT=randomFrom([ {a: 1}, {b: 2}, {c: 3} ])
;
| metadata ROWS=9000				# Change parameter 
| mimic								# copy commnands from the previous query (ignore metadata)															
| resultcompare 					# compare the two results by name
	results=["queryOne"] 
	by=globals(G_GROUP)
	labelOld="(Old)"
	labelYoung="(Young)"
	labelDiff="(Diff)"
	labelDiffPercent="(%)"
	percentformat = [['percent', 1, -1, "bg", ""], [align, center]]
	percent=true
	absolute=false
	strings=true
	booleans=true
| sort "COUNT_%" reverse=true</code></pre>
`, "commands/command_resultconcat.html": `<p>This command is used to concatenate two or more results of multiple queries into one.</p>

<p>Following example executes 3 queries and then concatenates the result into one:
</p>
<pre><code class="language-cfwquery">| source random records=1
;
| source random records=2
;
| source random records=4
; 
# concat the results
| resultconcat</code></pre>

<p>You can as well name the results using the metadata command, and only concatenate specific results:
</p>
<pre><code class="language-cfwquery">| metadata name = "Result One"
| source random records=10
;
| metadata name = "Result Two"
| source random records=20
;
| metadata name = "Result Three"
| source random records=30
; 
# concat the results
| metadata name = "Concatenated 1&amp;3"
| resultconcat "Result One", "Result Three"</code></pre>

<p>You can use resultconcat inside another query to append results.
Following executes two queries, then executes a third one and appends the results of 'Result One' to it:
</p>
<pre><code class="language-cfwquery">| metadata name = "Result One"
| source random records=10
;
| metadata name = "Result Two"
| source random records=20
;
| metadata name = "Result One and Three"
| source random records=30
| resultconcat "Result One"</code></pre>
`, "commands/command_resultcopy.html": '<p>This command is used to copy the results of one or more previous queries.\nThis is useful in case the same data should be displayed in different ways.</p>\n\n<p>Following example executes one query, copies its data and shows it as panels:\n</p>\n<pre><code class="language-cfwquery">| globals multidisplay=2\n| metadata name = "Original" \n| source random records=4\n| keep FIRSTNAME, LIKES_TIRAMISU, VALUE\n| display menu=false \n;\n| metadata name = "Copy"\n| resultcopy  #copy data of all previous queries\n| display as=panels menu=false</code></pre>\n\n\n<p>Following an advanced query using a template for formatting and copying in reverse order:\n</p>\n<pre><code class="language-cfwquery">| globals multidisplay=3\n| metadata name="format" template=true # this query will not execute unless when mimicked\n| execute\n| display menu=false \n| formatrecord \n	[(VALUE >= 80), "cfw-red"]\n	[(VALUE >= 40), "cfw-yellow"] \n	[(VALUE >= 0), "cfw-green"] \n;\n| metadata name = "Original" \n| source random records=4\n| keep FIRSTNAME, LIKES_TIRAMISU, VALUE\n| display menu=false \n| mimic name="format"\n;\n| metadata name = "CopyOne"\n| resultcopy "Original" # copy the original\n| mimic name="format"\n;\n| metadata name = "Copy"\n| resultcopy "Original", "CopyOne" # copy in reverse order\n| mimic name="format"\n| display as=tiles</code></pre>\n', "commands/command_resultjoin.html": `<p>This command is used to join two results together. This works in a similar way is with SQL joins.
This can become very handy if you cannot use SQL joins. 
For example, if you want to join data from different data sources.
</p>

<h2>Left Join</h2>
<p>Following query does a simple left join on the :
</p>
<pre><code class="language-cfwquery">| source random records = 10000 | keep INDEX, FIRSTNAME # this will be the "left" result
;
| source random records = 10000 | keep INDEX, LASTNAME # this will be the "right" result
| filter (INDEX % 2) == 0
;
| meta title=true name="Joined Result" 
| resultjoin
	on=INDEX # join records where the fields "INDEX" are equals
	join=left # do a left join, this is actually the default on not really needed here
| sort INDEX # sort by INDEX</code></pre>


<h2>Inner Join</h2>
<p>Following example maps categories to records using an inner join:
</p>
<pre><code class="language-cfwquery">| globals multidisplay=3
| record
	[ID, CATEGORY]
	[1, "A"]
	#[2, "B"]
	#[3, "C"]
	[4, "D"]
	[5, "E"]
;
| source random records = 1000
| keep FIRSTNAME
| set CATEGORY_ID = randomfrom([3,4,5])
;
| meta title=true name="Joined" 
| resultjoin
	on=[ID, CATEGORY_ID]
	join="inner"
	remove=false # do not remove the original results</code></pre>


<h2>Expensive Joins with Expressions</h2>
<p>Now this command allows you to use custom expressions to join results. 
However, this can get very expensive and slow, as every record has to be evaluated against every other record. 
Below query evaluates 2 conditions x 1000 records x 1000 records, that totals to 2'000'000 evaluations.
It his highly recommended to set the limit parameter on your sources when using custom expressions.
</p>
<pre><code class="language-cfwquery">| source random records = 1000 limit=2000
| keep INDEX, FIRSTNAME, LIKES_TIRAMISU
;
| source random records = 1000 limit=2000
| keep INDEX, LASTNAME, LIKES_TIRAMISU
| filter (INDEX % 2) == 0
;
| meta title=true name="Joined Result" 
| resultjoin
	on=( INDEX == INDEX AND LIKES_TIRAMISU == LIKES_TIRAMISU)</code></pre>
`, "commands/command_resultremove.html": `<p>This command is used to remove one or more results.</p>

<p>Following example executes 3 queries and deletes the result with the name 'config' as it is empty:
</p>
<pre><code class="language-cfwquery">| metadata name = "config" 
| globals recordCount=7
;
| metadata name = "two"
| source random records=globals(recordCount)
;
| metadata name = "three"
| source random records=globals(recordCount)*2
;
| metadata name = "Concat two &amp; three" title=true
| resultconcat "two", "three" #concatenates and removes originals
| resultremove "config" # remove result "config" as it would be shown as an empty result</code></pre>
`, "commands/command_rsi.html": `<p>Used to calculate Relative Strength Index(RSI) values for a field.
Can group the statistics by specific fields using the by-parameter.
Values should be properly sorted before using this command.
</p>

<p>The following statsrsi example groups by WAREHOUSE AND ITEM and calculates the multiple moving averages for the field COUNT:
</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
	FIELD = "COUNT"
| source random 
	type=series 
	seriesCount=1 
	records=300
| sort TIME
| rsi by=meta(BY) field=META(FIELD) period=6 precision=3
| rsi by=meta(BY) field=META(FIELD) period=12 precision=3
| chart
	by=meta(BY)
	x=TIME
	y=[META(FIELD), 'rsi6', 'rsi12']
	ymin=null
	height="500"</code></pre>
`, "commands/command_score.html": `<p>The score command can be used to calculate a score based on multiple weighted evaluations.
The scores are specified like:
</p>
<pre><code class="language-cfwquery"># name: is the name of the score
# weight: the importance relative to other scores
# scoreValue: the value for the score
name = [weight, scoreValue] 

# example
'myScore' = [ 1.0, if( (VALUE > 50), 100, 0) ]</code></pre>



<p>The final score of a record is calculated by having a sum of all weighted scores (score * weight) divided by the sum of all weights.
Here is some pseudo code to demonstrate what is calculated by this command:
</p>
<pre><code class="language-cfwquery">foreach(scoreRule) {
	sumWeights += scoreRule.weight;
	sumWeightedScores += (scoreRule.value * scoreRule.weight);
}
totalScore = sumWeightedScores / sumWeights;
</code></pre>



<p>In following example, the score will be 82, as the score 'two' has a much higher weight than 'one' ( 410 / 5.0 = 82 ): </p>
<pre><code class="language-cfwquery">| source empty
| score
	'one' 	= [ 1.0, 10]
	'two'	= [ 4.0, 100 ]
| formatfield
	scoredetails = ['list', "bullets", "10px", false]</code></pre>



<p>The following is a more extensive example on how you can use the score command:.</p>
<pre><code class="language-cfwquery">| record
	[GROUP, VALUE] 
	['A', 100]
	['A', 50]
	['B', 50]
	['XXX', 999] # other group between 'B' to show that prev() works grouped
	['B', 100]
| score
	by=[GROUP]
	scorefield="SCORE"
	detailsfield="DETAILS"
	'simple'= [ 1, VALUE ]
	'calc' 	= [ 2.0, VALUE-50 ]
	'if'	= [ 1.0, if(VALUE > 50, 100, 0) ]
	'prev' 	= [ 0.5, if( prev(VALUE) &lt; VALUE, 100, 0)  ]
	'case' 	= [ 3.5
			  , case(
			  		VALUE >= 90
			  			, 100
			  	  , VALUE >= 80
			  	 		, 90
			  	  , VALUE >= 50
			  	 		, 75
			  	  , true
			  	 		, 0
			  	) 
			]
| formatfield
	SCORE = ['align', 'right']
	SCORE = ['postfix', ' %']
	DETAILS = ['list', "bullets", "10px", false]</code></pre>
`, "commands/command_set.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://youtu.be/6aqmGm178Ws">Youtube</a> </p>

<p>Sets a value for a field.
</p>

<p>
</p>
<pre><code class="language-cfwquery">| source random records=100 type=series
| set 
	# use math with fields
	SQUARE=(COUNT*COUNT)
	# use previously set fields 
	ONE_THIRD_SQUARE=(SQUARE/3.3333333)
	# concatenate fields 
	CONCATENATE="https://www.fruittest.sample/query?id="+23+"&warehouse="+encode(WAREHOUSE)+"&item="+ITEM
	# use function calls
	FUNCTION_CALLS=encode(
			trim("  "+WAREHOUSE+" --- "+"ITEM"+"  ")
		)
| formatfield 
	CONCATENATE=['link', "Link", "button", "blank"]
	ONE_THIRD_SQUARE=['decimals', 2]</code></pre>
`, "commands/command_skip.html": '<p>This command skips a certain amount of records at the end or beginning of all records.</p>\n\n\n<p>Following query creates 10 records and skips the last:</p>\n<pre><code class="language-cfwquery">| source random records = 10\n| set INDEX = INDEX + 1\n| skip </code></pre>\n\n\n<p>Following query creates 10 records and skips the last 3:</p>\n<pre><code class="language-cfwquery">| source random records = 10\n| set INDEX = INDEX + 1\n| skip 3 </code></pre>\n\n\n<p>Following query creates 10 records and skips the first 3:</p>\n<pre><code class="language-cfwquery">| source random records = 10\n| set INDEX = INDEX + 1\n| skip 3 \n	first = true</code></pre>\n', "commands/command_sort.html": '<p>Use the sort command to sort the records by one or multiple fields.</p>\n\n<p>The following command sorts by the three fields in ascending order(reverse=false) and puts the nulls in the LASTNAME last while sorting(reversenulls=true). \nThe formatrecord command visualizes the order by adding colors based on the first character of the LASTNAME.\n</p>\n\n<pre><code class="language-cfwquery">| source random records=500\n| sort FIRSTNAME, LASTNAME, LIKES_TIRAMISU reverse=false reversenulls=true\n| formatrecord \n	[(LASTNAME ~="^[A-E]"), "cfw-green"] \n	[(LASTNAME ~="^[F-J]"), "cfw-limegreen"] \n	[(LASTNAME ~="^[K-O]"), "cfw-yellow"] \n	[(LASTNAME ~="^[P-T]"), "cfw-orange"] \n	[(LASTNAME ~="^[U-Z]"), "cfw-red"]\n	[(LASTNAME == null), "#3a0756"] </code></pre>\n', "commands/command_source.html": `<p>Source is the main command of this query language, as it is the one that will bring the data into your query.
It lets you choose one of the registered sources and that will be used to fetch data.</p>

<p>The first parameter of the source command is the source name. 
You can hit Ctrl+Space after typing source to get a list of available sources.
Here a small example of using the command with the source 'random':</p>

<pre><code class="language-cfwquery">source random</code></pre>


<h2>Source Parameters</h2>
<p>A source can have additional parameters, which are given to the command as key=value pairs. 
The 'random' source provides the optional parameter 'records' to specify how many random records should be generated.
</p>
<pre><code class="language-cfwquery">source random records=800</code></pre>



<h2>Fetch Limit</h2>
<p>The source command itself also has its own parameter called 'limit'. This parameter defined the maximum records that are fetched from the source.
The default is 50'000 and the maximum is 250'000 records. The website can change both values with CFWQuery.setConfig("Fetch Limit Default", ...) and CFWQuery.setConfig("Fetch Limit Max", ...).
</p>
<p>For example, if you want to generate 100'000 records, but the default fetch limit is 50'000, you can specify the limit:
</p>

<pre><code class="language-cfwquery">source random records=100000 limit=100000</code></pre>


<h2>Chain Multiple Sources</h2>
<p>To combine data from multiple sources, you can use this command multiple times in the same query.
The sources are read in order. First all data from the first source is read, then all data from the second and so forth. </p>

<p>The following example combines multiple sources in the same query. </p>

<pre><code class="language-cfwquery">| source random records=100
| top 4
| source random records=2
| source json data='
[{"ID": "test", "FIRSTNAME": "Serena", "LASTNAME": "Aloha"},
 ,{"ID": "test", "FIRSTNAME": "Alena", "LASTNAME": "Konnichiwa"},
 ,{"ID": "test", "FIRSTNAME": "Kassandra", "LASTNAME": "Ciaobella"}
]' 
| source random records=42</code></pre>


<p>Be aware that other commands still work the same. They will process the records in the order they are passed through the whole command chain. 
The following top command will take all 10 records from the first source, and the first 2 from the second source:</p>

<pre><code class="language-cfwquery">| source random records=10
| source random records=20
| top 12
</code></pre>




<h2>Fetch For Each</h2>
<p>With the each parameter, you can define a list of values, for which you want to execute the same source.
The values can be retrieved by using the sourceEach()-function. </p>

<p>The following example executes the source "text" and creates a hello message to greet the beautiful ladies:</p>
<pre><code class="language-cfwquery">| source text 
	each = ["Freya"
		,"Hera"
		,"Eclypsia"
	]
	text="Hello " + sourceEach()</code></pre>


<p>The following example executes the source "web" for each of the defined URLs. In a browser this only works for servers that permit it, see source web:</p>
<pre><code class="language-cfwquery">| source web 
	as = "http"
	method = "GET"
	each = [
		 "https://www.xresch.com"
		,"https://github.com/xresch"
		,"https://www.google.com" 
	]
	url = sourceEach() # use the sourceEach()-function to get the value from the source
| keep status, url, headers
| formatfield headers = list
| formatrecord 	
    [(status == null), "cfw-gray"] 
	[(status == 200), "cfw-green"] 
	[(status &lt; 300), "cfw-limegreen"] 
	[(status &lt; 400), "cfw-yellow"] 
	[true, "cfw-red"] 
| display as=panels menu=false titlefields=[url]</code></pre>


<h2>Pagination</h2>
<p>Some sources like 'web' might require the use of pagination to be able to fetch all the data from a source.
Typical example would be a web API that limits the amount of data returned. </p>

<p>The following example sets the various pagination parameters and uses the page-value acquired with the sourcepage()-function to execute the random source several times:</p>
<pre><code class="language-cfwquery">| source random 
	records = 3 					# for demonstration, make 3 random records per page
	pagination = true 				# enable pagination
	pageinitial = 1 				# initial page value, retrievable with sourcepage() 
	page = sourcepage() + 1 		# adjust the initial value after every page
	pageend = ( sourcepage() > 5 )  # checked after page values has been adjusted, return true when last page has been reached
	pagemax = 20 					# the max number of pages to fetch, prevents endless loops</code></pre>


<p><b>Each:&nbsp;</b> Pagination can be combined with the each-parameter, in this case pagination is done for every each value:</p>
<pre><code class="language-cfwquery">| source random 
	each = [10, 10, 10] # every each-value will be fetched in a paginated manner 
	records = sourceEach() # get the each-value
	pagination = true 
	pageinitial = 1 
	page = sourcepage() + 1 
	pageend = ( sourcepage() >= 5 ) 
	pagemax = 20 </code></pre>

<p><b>Using Time Steps:&nbsp;</b> You can use pagination to step through a timeframe. 
In this case you won't use the sourcepage()-function to retrieve the page, 
but you will use earliest() / latest() for fetching parts of the timeframe.
This approach can be useful if you have for example a Web API that highly limits the number of records it returns per call, 
but allows you to filter the data by time. One disadvantage of this is that you have to choose a timeframe which does not reach the APIs data limit.
Following is an example on how to setup a pagination with time steps:</p>
<pre><code class="language-cfwquery">| globals
	"INITIAL_LATEST" = latest() # store the initial latest()
	STEP = 60  # amount to shift the timeframe for each page
	UNIT = 'm' # unit for STEP
| source json 
	# this is what the source will create
	data = object(
			  "INDEX", count() 
			, "INITIAL_LATEST", g("INITIAL_LATEST")			 # will stay the same
			, "earliest", earliest() 						 # use earliest() and latest() to get the time
			, "latest", min([latest(), g("INITIAL_LATEST")]) # makes sure to not overstep latest while still fetching full timeframe
		 )
	pagination 	= true	
	
	pageinitial	= latestSet(earliest(), g(STEP), g(UNIT)) 	# set latest to earliest() +
	
	page 		= timeframeOffset(0, g(STEP), g(UNIT))		# each page, shift the timeframe to the future by PAGE_STEP
	
	pageend		= earliest() >= g("INITIAL_LATEST")	# check if earliest is outside the timeframe
				   
	pagemax = 100 # will define the max timeframe: (pagemax * STEP) - for Example: 
	
| formatfield
	[earliest, latest, INITIAL_LATEST] = timestamp</code></pre>
`, "commands/command_stats.html": '<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=veW82E2phE4">Youtube</a> </p>\n\n<p>Used to create statistical values from records.\n</p>\n\n<p>The following example generates sample records and creates statistical values grouped by LASTNAME and Tiramisu preference:\n</p>\n<pre><code class="language-cfwquery">| source random records=10000\n| stats by=[LASTNAME] \n	# regular count \n	COUNT=count() \n	# count values that are not null or empty string\n	COUNT_NO_NULLS=count(LIKES_TIRAMISU) \n	#count all values, same as count()\n	COUNT_WITH_NULLS=count(LIKES_TIRAMISU, true) \n	# count nulls only\n	NUMBER_OF_NULLS=countnulls(LIKES_TIRAMISU) \n	# various statistics\n	MIN=min(VALUE) \n	AVG=avg(VALUE) \n	MAX=max(VALUE)\n	SUM=sum(VALUE)\n	MEDIAN=median(VALUE)\n	#using percentile function without defining percentile will result in median	\n	"50th"=perc(VALUE)	\n	"80th"=perc(VALUE, 80)	\n	"90th"=perc(VALUE, 90)	\n| sort LASTNAME</code></pre>\n', "commands/command_statsmatrix.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=kX9FGuc7mWY">Youtube</a> </p>

<p>Used to create statistical matrix using the values of one field as columns and one or more fields for grouping the rows.
</p>

<p>The following statsmatrix example uses the values of CLASS for the columns and 3 other fields for grouping the rows:
</p>
<pre><code class="language-cfwquery">| meta BY = [ITEM, BOX_SIZE, CLASS]
| source random records=100 type=series
| sort CLASS # sort by field used as statsmatrix column
| statsmatrix 
	column=CLASS
	row=meta(BY)
	records=count() # number of records aggregated
	COUNT=sum(COUNT) # total count of items
	PRICE_AVG=avg( round(PRICE, 2) ) 
	TOTAL_VALUE=sum( round(PRICE*COUNT, 2) ) 
| sort meta(BY)
| off formatfield # this is not needed anymore, done by statsmatrix out-of-the-box
	fields(meta(BY))=['list', "none"] # for all fields except BY-fields
	meta(BY)=[
		 ['align', "center"]
		,['css','color', "white"]
	]</code></pre>



<h2>Compacting with Crates-Command</h2>
<p>The crates command can be very useful to make the results of statsmatrix more compact.
Following creates a matrix based on alphabet and value ranges:
</p>
<pre><code class="language-cfwquery">| source random records=1000
| crates by=FIRSTNAME 
		 type=alpha
		 step=3
		 name=ALPHA
| crates by=VALUE
		 type=number
		 step=5
		 maxgroups=10
| sort ALPHA
| statsmatrix
		 column=ALPHA
		 row=CRATE
		 MIN=min(VALUE)
		 AVG=avg(VALUE)
		 SUM=sum(VALUE)</code></pre>	

<h2>Combining with displayfields</h2>
<p>For a more visual display of data you can aggregate the records using records()-function for aggregation and displayfields
</p>
<pre><code class="language-cfwquery">| meta BY = [ITEM]
| source random records=100 type=series
| formatrecord
	[(COUNT == null), "cfw-gray"] 
	[(COUNT &lt; 20), "cfw-red"] 
	[(COUNT &lt; 40), "cfw-orange"]  
	[(COUNT &lt; 60), "cfw-yellow"] 
	[(COUNT &lt; 80), "cfw-limegreen"] 
	[true, "cfw-green"] 
| statsmatrix 
	column=CLASS
	row=meta(BY)
	records=records() # makes an array of the whole records
| displayfields
	fields=fields(meta(BY)) # All fields except BY fields
	as=tileandbar
	visiblefields=[FIRSTNAME,LASTNAME]
	height="100px"
	#width="100px"</code></pre>	
	

	
<h2>Making Tables from Flat Record/Fieldname/Value Structures</h2>
<p>This command can help you creating actual tables from flat data structures.
You get such structures for example when you have multiple lines per record, each containing a record ID, the fieldname and the value assigned to the fieldname.
Here an example of such data:</p>
<pre class="card monospace p-3 mb-3">key				|	fieldname	|	text

data.record[0]	|	ID			|	c8e454aa-2cf2-40a4-bb3
data.record[0]	|	FIRSTNAME	|	Hermes
data.record[0]	|	LASTNAME	|	Viklund
data.record[0]	|	LOCATION	|	Quivira

data.record[1]	|	ID			|	2d0c6180-3852-4e8b-961
data.record[1]	|	FIRSTNAME	|	Artemis
data.record[1]	|	LASTNAME	|	Fransson
data.record[1]	|	LOCATION	|	Zerzura	

data.record[2]	|	ID			|	6a07f433-d835-4de4-88c
data.record[2]	|	FIRSTNAME	|	Nike
data.record[2]	|	LASTNAME	|	Lindberg
data.record[2]	|	LOCATION	|	Finias</pre>

<p>Following example extracts records from XML and uses the unbox &amp; statsmatrix command to turn it into a regular table:</p>
<pre><code class="language-cfwquery">| source web
	as = 'xmltree'
	url = "./data.xml"
	/* Above data contained records like the following at some point in human history:
	&lt;data>
		&lt;record>
	   		&lt;firstname>Aurora&lt;/firstname>
	   		&lt;lastname>Testonia&lt;/lastname>
	   		&lt;country>Ireland&lt;/country>
	   		&lt;dessert withcream="true" creamWipped="yes please">Tiramisu&lt;/dessert>
		&lt;/record>
		  ... many more records ... 
	&lt;/data> 
	*/
| unbox replace = true children
| unbox replace = true children
| unbox replace = false children
| unbox replace = true 
		key # keep key
		children.tag
		children.text
		children.attributes
| statsmatrix 
	column = 'tag'
	row = 'key'
	value = first(text) # as there is anyway only one value
| sort key
| remove key</code></pre>
`, "commands/command_stored.html": '<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=POIR-TlCLK0">Youtube</a> </p>\n\n<p>\n	The stored command let\'s you execute a query that you have stored and insert it at the place you specify the command.\n	This is useful to reuse frequently used blocks of commands as a template and have them in a central place for easier maintainability.\n	You can provide the parameters for the query as well.\n</p>\n\n<h3>Basic Example</h3>\n<p>Here is an example of a the stored command executing a query.\nThe easiest way to fill the query parameter is to use Ctrl + Space to get content-assist:</p>\n<pre><code class="language-cfwquery">| stored\n	query = {"id":123,"name":"My Stored Query"} </code></pre>\n\n<h3>Using Parameters</h3>\n<p>When you store your query, store it with a paramdefaults command. First, by doing so, you will \ndocument what are the actual parameters usable in that query.\nSecond, when you use Ctrl + Space for content assist, you will get the list of parameters as well.\nFor example, lets say we have the following stored query:</p>\n<pre><code class="language-cfwquery">| paramdefaults\n	records = 888 			# three times infinity\n	tiramisu = true 		/* filter by dessert */\n	name_filter = "Aurora" 	# Flashy Name\n	"multiline" = `\n		test\n		bla\n		blub\n	`  /*\n		multiline\n		comment\n		*/\n| source random records = p(records)\n| filter\n	LIKES_TIRAMISU == p(tiramisu)\n	FIRSTNAME == p(name_filter)</code></pre>\n\n<p>Now when we use the Ctrl + Space and choose the query, the default parameters are filled in as well.\nThe output will look like follows. The comments are included too, what gives you an easy way to help whoever will use the stored query.\nAny parameter is optional, if not defined, the default value is used.</p>\n<pre><code class="language-cfwquery">| stored\n	query = {"id":88,"name":"Query With Parameters"} \n	params = object(\n		  "records", 888 			# three times infinity\n		, "tiramisu", true 		/* filter by dessert */\n		, "name_filter", "Aurora" 	# Flashy Name\n		, "multiline", `\n		test\n		bla\n		blub\n	`  /*\n		multiline\n		comment\n		*/\n	)</code></pre>\n\n\n\n<h2>JavaScript: Providing the Data</h2>\n<p>A browser does not have a database with stored queries. The website has to provide it with the hook <code>storedQuery</code>.\nWithout this hook, the result contains an error message.</p>\n<pre><code class="language-javascript">CFWQuery.setHooks({\n	// returns the query, or null if it does not exist\n	  storedQuery: id =&gt; myQueries[id]\n	// optional, used by the content assist\n	, listStoredQueries: () =&gt; [ { id: 123, name: "My Stored Query" } ]\n});</code></pre>\n', "commands/command_tail.html": '<p>This command returns only the last N records.</p>\n\n<p>Following code will create 512 random records and return only the last 12 records:</p>\n\n<pre><code class="language-cfwquery">source random records=512\n| tail 12</code></pre>\n', "commands/command_top.html": '<p>This command returns only the first N records.</p>\n\n<p>Following code will create 700 random records and return only the first 42 records:</p>\n\n<pre><code class="language-cfwquery">source random records=700\n| top 42</code></pre>\n', "commands/command_topN.html": '<p>This command returns only the first N records after sorting them by the value field.\nIt also allows to aggregate the remaining records into a single "Others" record</p>\n\n<p>Following an example query that uses the command to create a doughnut chart:</p>\n\n<pre><code class="language-cfwquery">| source random type="series" records = 100 seriesCount=20\n| stats #reduce data points to timegroup\n	by=[ITEM] \n	"COUNT"	= sum("COUNT")\n| topN\n	n=5\n	value="COUNT"\n	label="ITEM"\n	others = true\n| chart \n	by = "ITEM"\n	y= "COUNT"\n	type= "doughnut"\n	height = "400px"\n	legendpos = left</code></pre>\n', "commands/command_unbox.html": `<p>Unboxing(unwrapping) is useful to make data structures more flat and make it easier to process and display it properly.
The unboxing command works differently depending on the value you provide to unbox:</p>
<ul>
	<li><b>Objects:&nbsp;</b>If the unboxed value is an object, take all it's fields and move them to the root record.</li>
	<li><b>Arrays:&nbsp;</b>If the unboxed value is an array, make a copy of the root record for every value in the array. Add the array value to each record with the original array field name. </li>
	<li><b>All Other Types:&nbsp;</b> Strings, Numbers and Booleans Will be kept as is when the field is specified in the unboxing. If the field is not specified it will vanish.  </li>
</ul>

<!-- ============================================================== -->
<!-- ============================================================== -->
<!-- ============================================================== -->

<h3> Unboxing Objects</h3>
<p>Following query will use the unbox command to keep the values from id and name, and unboxes everything from the object field:</p>

<pre><code class="language-cfwquery">| source json data=\`
[
	 {id: 0, name="Cookiena", array: [1,2,3], object: {a: 0, b: 1, c: 3 } }
	,{id: 3, name="Chocolatina", array: ["cacao", "cocoa", "milk"], object: {a: null, b: "string", c: true} }
	,{id: 3, name="Tiramisya", array: [777,888,999, "string"], object: {a: 11, b: 22, c: 33, sugar: "yes!"} }
]
\`
| unbox id, name, object</code></pre>

<p>Above command will give you the following result:</p>

<table class="table table-striped table-hover table-sm">
	<thead>
		<tr>
			<th><div>id</div></th>
			<th><div>name</div></th>
			<th><div>a</div></th>
			<th><div>b</div></th>
			<th><div>c</div></th>
			<th><div>sugar</div></th>
		</tr>
	</thead>
	<tbody>
		<tr class="cfwRecordContainer">
			<td>0</td>
			<td><span>Cookiena</span></td>
			<td>0</td>
			<td>1</td>
			<td>3</td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Chocolatina</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td><span>string</span></td>
			<td><span
				class="format-base text-white text-center bg-success m-0">true</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Tiramisya</span></td>
			<td>11</td>
			<td>22</td>
			<td>33</td>
			<td><span>yes!</span></td>
		</tr>
	</tbody>
</table>

<!-- ============================================================== -->
<!-- ============================================================== -->
<!-- ============================================================== -->

<h3> Unboxing Array</h3>
<p>When unboxing arrays, a copy of the record will be created for every entry of the array. Lets add the field 'array' to the previous example:</p>

<pre><code class="language-cfwquery">| source json data=\`
[
	 {id: 0, name="Cookiena", array: [1,2,3], object: {a: 0, b: 1, c: 3 } }
	,{id: 3, name="Chocolatina", array: ["cacao", "cocoa", "milk"], object: {a: null, b: "string", c: true} }
	,{id: 3, name="Tiramisya", array: [777,888,999, "string"], object: {a: 11, b: 22, c: 33, sugar: "yes!"} }
]
\`
| unbox id name object array</code></pre>

<p>Above query will give you the following result:</p>

<table class="table table-striped table-hover table-sm">
	<thead>
		<th><div>id</div></th>
		<th><div>name</div></th>
		<th><div>a</div></th>
		<th><div>b</div></th>
		<th><div>c</div></th>
		<th><div>sugar</div></th>
		<th><div>array</div></th>
	</thead>
	<tbody>
		<tr class="cfwRecordContainer">
			<td>0</td>
			<td><span>Cookiena</span></td>
			<td>0</td>
			<td>1</td>
			<td>3</td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td>1</td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>0</td>
			<td><span>Cookiena</span></td>
			<td>0</td>
			<td>1</td>
			<td>3</td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td>2</td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>0</td>
			<td><span>Cookiena</span></td>
			<td>0</td>
			<td>1</td>
			<td>3</td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td>3</td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Chocolatina</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td><span>string</span></td>
			<td><span
				class="format-base text-white text-center bg-success m-0">true</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td><span>cacao</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Chocolatina</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td><span>string</span></td>
			<td><span
				class="format-base text-white text-center bg-success m-0">true</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td><span>cocoa</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Chocolatina</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td><span>string</span></td>
			<td><span
				class="format-base text-white text-center bg-success m-0">true</span></td>
			<td><span
				class="format-base text-white text-center badge-primary m-0">NULL</span></td>
			<td><span>milk</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Tiramisya</span></td>
			<td>11</td>
			<td>22</td>
			<td>33</td>
			<td><span>yes!</span></td>
			<td>777</td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Tiramisya</span></td>
			<td>11</td>
			<td>22</td>
			<td>33</td>
			<td><span>yes!</span></td>
			<td>888</td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Tiramisya</span></td>
			<td>11</td>
			<td>22</td>
			<td>33</td>
			<td><span>yes!</span></td>
			<td>999</td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>3</td>
			<td><span>Tiramisya</span></td>
			<td>11</td>
			<td>22</td>
			<td>33</td>
			<td><span>yes!</span></td>
			<td><span>string</span></td>
		</tr>
	</tbody>
</table>

<!-- ============================================================== -->
<!-- ============================================================== -->
<!-- ============================================================== -->

<h3> Unboxing Object Array</h3>
<p>A typical REST API response contains a JSON object, which has a field that contains an array of data objects.
To unbox the data objects in such a structure you would need to call unbox twice for the same field. 
<br>First call to unbox the array from the response object, what gives you a field only containing the array.
<br>Second call to unbox the data objects from the array. Here is an example:</p>

<pre><code class="language-cfwquery">| source json data=\`
{
	success: true,
	code: 200,
	payload: [
		  {id: 111, item: "Apple", price: 0.5, currency: "USD"}
		, {id: 123, item: "Light Bulb", price: 2.7, currency: "EUR"}
		, {id: 123, item: "The Mighty Book", price: 7222.05, currency: "AUD"}
	]
}
\`
| unbox payload
| unbox payload
</code></pre>

<p>Above query will give you the following result:</p>
<table class="table table-striped table-hover table-sm">
	<thead>
		<th><div>id</div></th>
		<th><div>item</div></th>
		<th><div>price</div></th>
		<th><div>currency</div></th>
	</thead>
	<tbody>
		<tr class="cfwRecordContainer">
			<td>111</td>
			<td><span>Apple</span></td>
			<td>0.5</td>
			<td><span>USD</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>123</td>
			<td><span>Light Bulb</span></td>
			<td>2.7</td>
			<td><span>EUR</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td>123</td>
			<td><span>The Mighty Book</span></td>
			<td>7222.05</td>
			<td><span>AUD</span></td>
		</tr>
	</tbody>
</table>

<!-- ============================================================== -->
<!-- ============================================================== -->
<!-- ============================================================== -->

<h3> Advanced Unboxing</h3>
<p>Below query is a more advanced example using the unbox command. It shows you:</p>
<ul>
	<li><b>Using Member Access:&nbsp;</b>You can access elements deeper in the json structure using member access expressions like "properties.legs.count".</li>
	<li><b>Remove Existing:&nbsp;</b> By default existing fields are kept. You can remove existing fields by specifying 'replace=true'. </li>
	<li><b>Unboxing Arrays of Objects:&nbsp;</b> Unbox the array first. Then do another unbox on the objects to get the fields of the objects unboxed as well.  </li>
	<li><b>Post Processing:&nbsp;</b> Using the unboxed values to calculate total cost and format the costs based on a threshold. </li>
</ul>

<pre><code class="language-cfwquery">| source json data=\`[
{product="Table", 
	properties: { legs:{ count: 4, length: 80}, lengthUnit: "cm" }, 
	costs: {
		dollaresPerCM: 0.2, 
		sellerFees: [
			{seller: "Super Market", feeUSD: 30},
			{seller: "Jane's Furniture", feeUSD: 50},
			{seller: "Mega Store", feeUSD: 25} ]
}},
{product="Chair", 
	properties: { legs:{ count: 4, length: 50}, lengthUnit: "cm" }, 
	costs: {
		dollaresPerCM: 0.1, 
		sellerFees: [
			{seller: "Super Market", feeUSD: 25},
			{seller: "Jane's Furniture", feeUSD: 37},
			{seller: "Mega Store", feeUSD: 55} ]
}}
]\`
| unbox 
	replace=true 		   # remove existing fields
	product                # keep product field
	properties.legs.count  # unboxed to count 
	properties.legs.length # unboxed to length
	costs.dollaresPerCM    # unboxed to dollaresPerCM
	costs.sellerFees       # unbox array of objects
| unbox
	sellerFees # unbox the previously unboxed objects
| remove sellerFees
| set totalCostUSD = (count * length * dollaresPerCM) + feeUSD
| formatfield totalCostUSD=[
	['threshold', 0, 60, 70, 80, 90, "bg"]
	, ['align', "right"]
	, ['postfix', " USD"]
]</code></pre>

<p>Above will give you the following result:</p>
<table class="table table-striped table-hover table-sm">
	<thead>
		<th><div>product</div></th>
		<th><div>count</div></th>
		<th><div>length</div></th>
		<th><div>dollaresPerCM</div></th>
		<th><div>seller</div></th>
		<th><div>feeUSD</div></th>
		<th><div>totalCostUSD</div></th>
	</thead>
	<tbody>
		<tr class="cfwRecordContainer">
			<td><span>Table</span></td>
			<td>4</td>
			<td>80</td>
			<td>0.2</td>
			<td><span>Super Market</span></td>
			<td>30</td>
			<td><span
				class="format-base text-right font-weight-bold bg-cfw-red w-100"
				style="color: rgb(255, 255, 255);">94 USD</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>Table</span></td>
			<td>4</td>
			<td>80</td>
			<td>0.2</td>
			<td><span>Jane's Furniture</span></td>
			<td>50</td>
			<td><span
				class="format-base text-right font-weight-bold bg-cfw-red w-100"
				style="color: rgb(255, 255, 255);">114 USD</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>Table</span></td>
			<td>4</td>
			<td>80</td>
			<td>0.2</td>
			<td><span>Mega Store</span></td>
			<td>25</td>
			<td><span
				class="format-base text-right font-weight-bold bg-cfw-orange w-100"
				style="color: rgb(255, 255, 255);">89 USD</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>Chair</span></td>
			<td>4</td>
			<td>50</td>
			<td>0.1</td>
			<td><span>Super Market</span></td>
			<td>25</td>
			<td><span
				class="format-base text-right font-weight-bold bg-cfw-green w-100"
				style="color: rgb(255, 255, 255);">45 USD</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>Chair</span></td>
			<td>4</td>
			<td>50</td>
			<td>0.1</td>
			<td><span>Jane's Furniture</span></td>
			<td>37</td>
			<td><span
				class="format-base text-right font-weight-bold bg-cfw-green w-100"
				style="color: rgb(255, 255, 255);">57 USD</span></td>
		</tr>
		<tr class="cfwRecordContainer">
			<td><span>Chair</span></td>
			<td>4</td>
			<td>50</td>
			<td>0.1</td>
			<td><span>Mega Store</span></td>
			<td>55</td>
			<td><span
				class="format-base text-right font-weight-bold bg-cfw-yellow w-100"
				style="color: rgb(255, 255, 255);">75 USD</span></td>
		</tr>
	</tbody>
</table>


<!-- ============================================================== -->
<!-- ============================================================== -->
<!-- ============================================================== -->

<h3>Unboxing JSON Strings</h3>

<p>String representation of json elements first have to be converted into objects. 
Following code will create example values and converts them into objects using tojson(), then unboxes them:</p>

<pre><code class="language-cfwquery">| source empty records=44
| set 
	# add your own Values
	MESSAGE='{index: '+count()+', message:"Hello World"}'
	ARRAY='[1,2,3, "a", "b", "c", true, false]'
	OBJECT_MESSAGE=tojson(MESSAGE)
	OBJECT_ARRAY=tojson(ARRAY)
| unbox OBJECT_MESSAGE, OBJECT_ARRAY</code></pre>
`, "commands/command_undefinedto.html": `<p>The undefinedto command is used to add values which are not defined(missing field in the record). This is useful to handle situations where undefined would lead to problems, for example when using the filter command.
You can specify the new value and also the fields which you want to replace null values in.
</p>

<p>Following code replaces undefined with 'n/a' in all fields:</p>

<pre><code class="language-cfwquery">| record
	[NAME		, VALUE	, VALUE_B]
	["Aurora"	, 1		,2]
	["Hera"		, 2		, null]
	["Xenia"	, null] # VALUE_B is undefined
	["Marketa"] 		# VALUE AND VALUE_B is undefined
| undefto value="n/a"  # sets all undefined values to "null"
| off filter (VALUE != null) # this filter would not work properly with undefined values
</code></pre>


<p>You can use the parameter 'fields' to limit the fields that are considered to be added to the records.
Following will only add 'n/a' values in the field 'VALUE_B':</p>

<pre><code class="language-cfwquery">| record
	[NAME		, VALUE	, VALUE_B]
	["Aurora"	, 1		,2]
	["Hera"		, 2		, null]
	["Xenia"	, null] # VALUE_B is undefined
	["Marketa"] 		# VALUE AND VALUE_B is undefined
| undefto value="n/a" fields=VALUE_B # sets all undefined values to "null"
| off filter (VALUE != null)</code></pre>
`, "commands/command_unhide.html": `<p>This command unhides the fields that where hidden with the hide-command. 
This could be useful to hide data that often is null, but show it in case there is an actual value.</p>

<p>Following code will create 1'234 random records, and hides some fields and unhides the value column if any of the VALUE is not null:</p>

<pre><code class="language-cfwquery">| source random records=1234
| hide INDEX TIME, FIRSTNAME, LASTNAME, VALUE
| if (VALUE !=  null)
	| unhide VALUE
| end
| display
	download = true</code></pre>
`, "functions/function_abs.html": `<p>Use this function returns the absolute(positive) value of a number.</p>

<p>Following query creates random records and uses the abs-function:</p>

<pre><code class="language-cfwquery">| source empty records=10
| set
	NAMBA=random(-88, -44)
	# round down to integer value
	POZITIF_NAMBA=abs(NAMBA) 
	# all following return 0
	NOTHING_RETURNS_ZERO=abs() 
	RETURNS_ZERO_AGAIN=abs(null)
	STRING_ZERO=abs('returns0')
	BOOL_ZERO=abs(true)</code></pre>
`, "functions/function_array.html": `<p>This function is used to create arrays of values. It supports aggregation and can be used in aggregation commands.
When used outside of an aggregation command, this function will convert non-array values into arrays.</p>

<p>Following query creates random records and uses the array-function for aggregation:</p>
<pre><code class="language-cfwquery">| source random records=100
| set
	VALUE = if(random() < 90, VALUE, null) # add 10% of nulli-ness
| stats by=[FIRSTNAME] 
	COUNT=count() 
	MIN=min(VALUE) 
	AVG=avg(VALUE) 
	MAX=max(VALUE)
	DISTINCT=array(VALUE) # returns a sorted array 
	DISTINCT_NULLS=array(VALUE, true) # returns a sorted array, including null values
	DISTINCT_NOSORT=array(VALUE, false, false) # returns an unsorted array without nulls</code></pre>

<p>Here some examples of the array-function when used outside of an aggregation command:</p>
<pre><code class="language-cfwquery">| source empty
| set
	EMPTY		= array() 		# returns null
	NULL		= array(null) 	# returns [null]
	NUMBER		= array(123) 	# returns [123]
	BOOLEAN		= array(true) 	# returns [true]
	STRING		= array("for fluff's sake") 					# returns ["for fluff's sake"]
	ARRAY		= array(['a', 'B', 'C!']) 						# returns ["a", "B", "C!"]
	OBJECT		= array({a: "one", b: true, c: 3, d: null}) 	# returns [3, "one", true, null]
	NO_NULLS	= array(['a', 'b', null], false) 				# returns ["a", "b"]
	NULLS		= array(['a', 'b', null], true) 				# returns ["a", "b", null]
	DO_SORT 	= array(['c', 'a', 'b', null ], false) 			# returns ["a", "b", "c"]
	DO_NOT_SORT	= array(['c', 'a', 'b', null ], false, false) 	# returns ["c", "a", "b"]</code></pre>
`, "functions/function_arrayAdd.html": '<p>The following query creates sample records with arrays, and uses the arrayAdd to add a value to ARRAY_NUMBERS:</p>\n\n<pre><code class="language-cfwquery">| source random type = arrays\n| keep ARRAY_NUMBERS\n| set  ADDED = arrayAdd(ARRAY_NUMBERS, "Added")</code></pre>\n', "functions/function_arrayConcat.html": '<p>The following query creates sample records with arrays, and uses the arrayConcat function to concatenate arrays and other value types:</p>\n\n<pre><code class="language-cfwquery">| source random type = arrays\n| set\n	CONCAT = arrayConcat(ARRAY_NUMBERS, ["|"], ARRAY_MIXED, "|", null, 1, true, "three")</code></pre>\n', "functions/function_arrayDedup.html": '<p>This function will take an array as input and creates a new array that has no duplicate values.\nThe original array stays untouched, unmodified and blessed with infinite delight for eternity.</p>\n\n<p>The following query creates sample records and does some deduplication of arrays:</p>\n\n<pre><code class="language-cfwquery">| source empty \n| set  \n	ORIGINAL = [1,2,3,3,3]							# returns [1,2,3,3,3]\n	A = arrayDedup(ORIGINAL) 						# returns [1,2,3]\n	B = arrayDedup([1,2,"3",3, 3]) 					# returns [1, 2, "3", 3]\n	C = arrayDedup([null, "null", null, 0, null]) 	# returns [null, "null", 0]\n	D = arrayDedup([true, "true", "true", 1, true]) # returns [true, "true", 1]\n	E = arrayDedup([null, 1, true, "three"\n				  , null, 1, true, "three"]) 		# returns [null, 1, true, "three"]</code></pre>\n', "functions/function_arrayLookup.html": `<p>The objectLookup-function allows you to use an object as a list of key value pairs and lookup a value for keys.
This function is case-sensitive.</p>

<p>The following query creates sample records and show some uses of the objectLookup-function:</p>

<pre><code class="language-cfwquery">| globals
	myArray = [
	  { "FIRSTNAME": "Venus", "LASTNAME": "Johansson", "LIKES_TIRAMISU": false, "INDEX": 0},
	  { "FIRSTNAME": "Victoria", "LASTNAME": "Fredriksson", "LIKES_TIRAMISU": false, "INDEX": 1},
	  { "FIRSTNAME": "Artemis", "LASTNAME": "Eliasson", "LIKES_TIRAMISU": true, "INDEX": 1},
	  { "FIRSTNAME": 1, "LASTNAME": "One", "LIKES_TIRAMISU": true, "INDEX": 1},
	  { "FIRSTNAME": true, "LASTNAME": false, "LIKES_TIRAMISU": true, "INDEX": 1},
	  { "FIRSTNAME": [1, 2, 3], "LASTNAME": ["a", "b", "c"], "LIKES_TIRAMISU": true, "INDEX": 1},
	  { "FIRSTNAME": {"x": "y"}, "LASTNAME": {"zZz": "ZzZ"}, "LIKES_TIRAMISU": true, "INDEX": 1},
	]
| source empty
| set
	testA = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LASTNAME" )		# returns "Johansson"
	testB = arrayLookup( g(myArray), "FIRSTNAME", "Victoria", "LASTNAME" )		# returns "Fredriksson"
	testC = arrayLookup( g(myArray), "FIRSTNAME", "Artemis", "LASTNAME" )		# returns "Eliasson"
	testD = arrayLookup( g(myArray), "FIRSTNAME", "NoneExistent", "LASTNAME" )		# returns null
	
	testNull1 = arrayLookup( null, "FIRSTNAME", "Venus", "LASTNAME" )		# returns null
	testNull2 = arrayLookup( g(myArray), null, "Venus", "LASTNAME" )		# returns null
	testNull3 = arrayLookup( g(myArray), "FIRSTNAME", null, "LASTNAME" )	# returns null
	testNull4 = arrayLookup( g(myArray), "FIRSTNAME", "Venus", null )		# returns null
	
	testOne = arrayLookup( g(myArray), "FIRSTNAME", 1, "LASTNAME")				# returns "One"
	testBool = arrayLookup( g(myArray), "FIRSTNAME", true, "LASTNAME")			# returns "false"
	testArray = arrayLookup( g(myArray), "FIRSTNAME", [1, 2, 3], "LASTNAME")	# returns ["a", "b", "c"]
	testObject = arrayLookup( g(myArray), "FIRSTNAME", {"x": "y"}, "LASTNAME")	# returns {"zZz": "ZzZ"}</code></pre>



<p>This function is very useful in combination with the function fileCSV() to load lookup values from the file manager. 

<p>Let's say the file "people.csv" contains the following data:</p>
<pre><code class="language-cfwquery">"FIRSTNAME","LASTNAME","LOCATION","LIKES_TIRAMISU","VALUE","INDEX","TIME"
"Victoria","Fredriksson","Finias","false","55","1",""
"Artemis","Eliasson","Pandaemonium","true","73","2",""
"Venus","Johansson","Xibalba","true","69","0",""
"Heracles","Jonsson","Dinas Affaraon","true","54","3",""
"Bacchus","Viklund","Garden of Eden","true","91","4",""
"Ares","Fransson","Aztlan","false","82","5",""</code></pre>

<p>The following query would read the file content globally as an array, and will check where the field  FIRSTNAME is equals &quot;Venus&quot;, 
and retrieves the values from the fields LASTNAME, LOCATION and LIKES_TIRAMISU:</p>
<pre><code class="language-cfwquery">| globals
	myArray = fileCSV({"id":197,"name":"people.csv"}, ";")
| source empty
| set
	lastname = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LASTNAME" )
	location = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LOCATION" )
	tiramisu = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LIKES_TIRAMISU" )</code></pre>
`, "functions/function_arrayReverse.html": '<p>The following query creates sample records with arrays, and uses the arrayReverse function to do a total U-turn reversal turnaround of order:</p>\n\n<pre><code class="language-cfwquery">| source random type = arrays\n| keep ARRAY_MIXED\n| set  InversionOfOneHundredEightyDegrees = arrayReverse(ARRAY_MIXED)</code></pre>\n', "functions/function_arraySplit.html": '<p>The following query creates sample records with arrays, and uses the arraySplit function to split the array into smaller chunks:</p>\n\n<pre><code class="language-cfwquery">| source random type = arrays\n| keep ARRAY_NUMBERS\n| set  SPLITTED = arraySplit(ARRAY_NUMBERS, 5)</code></pre>\n', "functions/function_arrayStringify.html": `<p>The following query creates sample records with arrays, and uses the arrayStringify function to stringify the array into a single string of values separated by a separator:</p>

<pre><code class="language-cfwquery">| source random type = arrays
| keep ARRAY_MIXED
| set  STRINGIFICATIONAMENTE = arrayStringify(ARRAY_MIXED, ";", "'")</code></pre>
`, "functions/function_avg.html": `<p>This function is used to calculate averages. It supports aggregation and can be used in aggregation commands.</p>

<p>Following query uses some json example data to demonstrate the average-function:</p>
<pre><code class="language-cfwquery">| source json data=\`
[
	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }
	,{index: 1, array: [1,null,3], object: {a: 11, b: 22, c: null} }
	,{index: 2, array: [null,null,3], object: {a: null, b: 22, c: null} }
	,{index: 3, array: [null,null,null], object: {a: null, b: null, c: null} }
	,{index: 3, array: [1,2,3, "StringsAndBooleans_ignored"], object: {a: 11, b: 22, c: 33, string: "ignored"} }
]
\`
| set 
	# return number of items in array that are null
	AVG_ARRAY=avg(array)
	# treat nulls as zero in the statistics
	AVG_ARRAY_NULLS=avg(array,true)
	# returns the average of all numbers of all fields
	AVG_OBJECT=avg(object)
	# treat nulls as zero in the statistics
	AVG_OBJECT_NULLS=avg(object,true)
	# if input is a single number, returns that number
	AVG_NUMBER=avg(index)
	# following will return null
	AVG_ZERO=avg()
	AVG_NULL=avg(null)
	UNSUPPORTED_A=avg(true)
	UNSUPPORTED_B=avg("some_string")</code></pre>

<p>Following is an example on how to use this function in aggregation commands:</p>
<pre><code class="language-cfwquery">| source random records=10000
| set VALUE=if(random()>30, VALUE, null) # add some nulls
| stats by=[LIKES_TIRAMISU] 	
	"AVG"=avg(VALUE) # ignore nulls, 3 decimal precision
	"AVG2DEC"=avg(VALUE, true, 2) # count nulls as 0, 2 decimals
	"AVG_ZERO_DEC"=avg(VALUE, false, 0) # ignore nulls, no decimals
| formatfield # keep stuff aligned with decimal point
	["AVG", "AVG2DEC", "AVG_ZERO_DEC"] = [ 
		  ['decimals', 3]
		, ['align', "right"] 
	]</code></pre>
`, "functions/function_case.html": `<p>The case-function takes arguments alternating between conditions and values. 
The function returns the value right after the first condition that evaluates to true.</p>


<p>The following example creates sample records and show some example uses of the case-function:</p>
<pre><code class="language-cfwquery">| source random records=3000
| set
	CASE=case(
		 (VALUE >= 80), " >= 80" 
		,(VALUE >= 60), " >= 60" 
		,(VALUE >= 40), " >= 40" 
		,(VALUE >= 20), " >= 20" 
		, true, " &lt; 20" 
	)
	FAVORITE = CASE(
		  (FIRSTNAME == 'Aurora' OR FIRSTNAME == 'Hera' OR FIRSTNAME == 'Venus'), true
		, (LIKES_TIRAMISU == true), true
		, (1 == 1) , false
	)</code></pre>


<p>Here some examples for special cases:</p>
<pre><code class="language-cfwquery">| source random records=300
| keep FIRSTNAME, VALUE
| set
	NULL = case() # returns null
	
	MISSING_VALUE_A = case( (1 == 1) ) # returns null
	
	MISSING_VALUE_B = case( 
			(VALUE > 50), true
			, (1 == 2) 
		) # returns null if first condition does not match, as value for 2nd condition is undefined
		
	NOT_BOOLEAN = case(
					"Panna Cotta", 1
					, true, 2
				) # returns 2 as first argument is not a condition but an Italian dessert(tasty, but not true) 
	
	BOOLEAN_NUMBER_A = case(
					  0   , 1
					, true, 42
				) # returns 42 as first condition is 0 (interpreted as boolean false)
	
	BOOLEAN_NUMBER_B = case(
					  8.8  , 88
					, true , 42
				) # returns 88 as first condition is non-zero (interpreted as boolean true)		
					
	VALUE_IS_CONDITION=case(true, (VALUE >= 50)) # if the value is a condition it will be evaluated and result used as the value
</code></pre>
`, "functions/function_ceil.html": '<p>Use this function to round a number up to the next integer.</p>\n\n<p>Following query create random records and uses the ceil-function:</p>\n\n<pre><code class="language-cfwquery">| source random records=123 type=numbers\n| keep BIG_DECIMAL\n| set\n	# round up to integer value\n	CEILED=ceil(BIG_DECIMAL) \n	# returns 0\n	NOTHING_RETURNS_ZERO=ceil() \n	RETURNS_ZERO_AGAIN=ceil(null)</code></pre>\n', "functions/function_clone.html": '<p>Returns a clone for an array or json object. Useful if you want to avoid to modify the original value.</p>\n\n<p>Following query uses the clone function and manipulates the ARRAY_NUMBERS to demonstrate the clone function:</p>\n\n<pre><code class="language-cfwquery">| source random type=arrays records=5\n| keep ARRAY_NUMBERS\n| set\n	#get first number\n	FIRST_NUMBER=ARRAY_NUMBERS[0]\n	#reference the array\n	NOT_A_CLONE=ARRAY_NUMBERS\n	#create a clone of the array\n	NUMBERS_CLONE=clone(ARRAY_NUMBERS)\n	#override element in array\n	ARRAY_NUMBERS[0]=X</code></pre>\n\n\n<p>Following query uses creates a clone of the GRAPH_DATA JSON object and manipulates the original to demonstrate the clone function:</p>\n\n<pre><code class="language-cfwquery">| source random type=various records=10\n| keep GRAPH_DATA\n| set\n	GRAPH_DATA_CLONE=clone(GRAPH_DATA)\n	GRAPH_DATA.rounded.x=round(GRAPH_DATA.x,2)\n	GRAPH_DATA.rounded.y=round(GRAPH_DATA.y,2)\n| filter \n	GRAPH_DATA.rounded.x &lt;= 5</code></pre>\n', "functions/function_coalesce.html": `<p>The coalesce-function returns the first non-null value given as it's parameters.</p>


<p>The following example creates sample records and show some example uses of the coalesce-function:</p>
<pre><code class="language-cfwquery">| source random 
| keep LASTNAME
| set # add some more nulls for demonstration
	LASTNAME = if(random(0,100) > 50, LASTNAME, null)
| set
	LASTNAME = coalesce(LASTNAME, "N/A")</code></pre>
	
	
<p>If you also need to handle empty strings, use the nullif function to convert the empty strings to null:</p>
<pre><code class="language-cfwquery">| source random 
| keep LASTNAME
| set # add some more nulls for demonstration
	LASTNAME = if(random(0,100) > 50, LASTNAME, '')
| set
	LASTNAME = coalesce(nullif(LASTNAME, ''), "N/A")</code></pre>
`, "functions/function_contains.html": `<p>This function is used to check if an value is contained in another value. 
This function ignores type safety as follows:<p>
<ul>
	<li>If one side is a string, compare values as strings.</li>
	<li>For booleans, case in strings is ignored, so things like 'true', 'False' and 'TRUE' will match.</li>
	<li>Numbers in strings are matched for the numbers string representation. So a string '123.4' will be matched with "3.4".</li>
	<li>Nulls are only matched in strings if the values is a lowercase 'null'.</li>
</ul>

<p>When the first parameter is an array, contains returns true if the second parameter is contained(type unsafe).  </p>
<p>When the first parameter is an object, contains returns true if the second parameter is the name of a member. This will not check any values.</p>

<p>Copy and execute the following examples to get a good feeling for how this function works.  </p>

<p><b>STRINGS:&nbsp;</b>Following query creates random records and uses the contains-function with string values:</p>
<pre><code class="language-cfwquery">| source random records=100
| remove URL, TIME, ID
| set
	# Strings with Strings
	'S1' = contains(FIRSTNAME, "er")
	'S2' = contains("Her name is Aurora.", FIRSTNAME)
	
	# Strings with Booleans
	'B1' = contains("this is true", true) # true
	'B2' = contains("this is TRUE too", true) # true, as booleans are compared case insensitive
	'B3' = contains("this is not false, so it must be true", false) # true, as it contains false
	'B4' = contains("this is false", true) # false, "true" is not found
	
	# Strings with Numbers
	'N1' = contains("tiramisu counter: 42", 42) # true, string contains "42"	
	'N2' = contains("abc_123456_xyz", 5) # true, string contains "5"	
	'N3' = contains("we need 5.4 tiramisu", 5.4) # true
	'N4' = contains("Nightmare: -99999.9 Tiramisu", -99999.9) # true
	'N5' = contains("Nightmare: -99999.9 Tiramisu", -999) # true as well
	'N6' = contains("Nightmare: -99999.9 Tiramisu", 0.99) # false, "0.99" not found
	'N7' = contains("Reality: 1 Tiramisu", 12) # "12" is not found</code></pre>


<p><b>NUMBER:&nbsp;</b>Following query creates random records and uses the contains-function with number values:</p>
<pre><code class="language-cfwquery">| source random records=100
| remove URL, TIME, ID
| set
	# Numbers with Numbers(are evaluated as strings)
	'N1' = contains(42, 42) # true
	'N2' = contains(123456, 34) # true, as compared as strings
	'N3' = contains(-789, -7) # true
	'N4' = contains(999.99, 9.9) # true
	'N5' = contains(8000.88, 1.8) # false
	
	# Numbers with Strings(are evaluated as strings)
	'S1' = contains(42, "42") # true
	'S2' = contains(123456, "34") # true, as compared as strings
	'S3' = contains(-789, "-7") # true
	'S4' = contains(999.99, "9.9") # true
	'S5' = contains(8000.88, "0.8") # false
	'S6' = contains(8000.88, "bla") # false
	
	# Numbers with Booleans(always false)
	'B1' = contains(42, true) # false
	'B2' = contains(1010101, false) # false
	'B3' = contains(0, false) # false
	'B4' = contains(1, true) # false</code></pre>



<p><b>BOOLEANS:&nbsp;</b>Following query creates random records and uses the contains-function with boolean values:</p>
<pre><code class="language-cfwquery">| source random records=100
| remove URL, TIME, ID
| set
	# Booleans with Booleans
	'B1' = contains(true, true) # true
	'B2' = contains(false, false) # true
	'B3' = contains(true, false) # false
	'B4' = contains(false , true) # false

	# Booleans with Strings
	'S1' = contains(true, "true") # true
	'S2' = contains(true, "TruE") # true
	'S3' = contains(false , "false") # also true
	'S4' = contains(false , "als") # true
	'S5' = contains(true , "maybe") # false
	
	# Booleans with Numbers(always false)
	'N1' = contains(true, 1) # false
	'N2' = contains(false, 0) # false
	'N3' = contains(true, 42) # false
	'N4' = contains(true, "0") # false</code></pre>


<p><b>ARRAYS:&nbsp;</b>Following query creates random records and uses the contains-function with array values:</p>
<pre><code class="language-cfwquery">| source random records=100
| keep FIRSTNAME
| set
	# Arrays with Strings
	'S1' = contains(["a", "b", "c"], "a") # true
	'S2' = contains([true, "test", 123], "test") # true
	'S3' = contains(["a", "b", "c"], "A") # false, case sensitive
	'S4' = contains([false, "Hello World", 88], "Hello") # false, partial string
	'SX' = '||' # separator for table
	
	# Arrays with Booleans
	'B1' = contains([true, false], false) # true, array contains false
	'B2' = contains([1, true, "3"], true) # true, array contains true
	'B3' = contains([true, "false", 123], false) # true, string 'false' is considered boolean
	'B4' = contains([false, "TRUE", 123], true) # true, case insensitive
	'B5' = contains([true, true, true], false) # false, array dies not contain false
	'B6' = contains([], true) # false, array is empty
	'BX' = '||' # separator for table
	
	# Arrays with Numbers
	'N1' = contains([1, 2, 3], 2) # true
	'N2' = contains([4, 5, 6], "5") # true, ignores types
	'N3' = contains(["7", "8", "9"], 8) # true
	'N4' = contains([-2.2, -1.1, 0.01], -1.1) # true
	'N5' = contains([1 ,2 ,3], 0) # false
	'N6' = contains([-99.9, -88.8, 7.7], -9.9) # false
	'N7' = contains([], 0.99) # false
	'NX' = '||' # separator for table
	
	# Arrays with Null values
	'Z1' = contains([1, null, 3], null) # true
	'Z2' = contains([9, "null", 99], null) # true, ignores types
	'Z3' = contains(["a", null, "c"], "null") # true
	'Z4' = contains([], null) # false</code></pre>


<p><b>OBJECTS:&nbsp;</b>Following query creates random records and uses the contains-function with array values:</p>
<pre><code class="language-cfwquery">| source random records=100
| keep FIRSTNAME
| set
	# Objects with Strings
	'S1' = contains({"x": 1, "y": 2}, "x") # true, object contains field "x"
	'S2' = contains({"abc_xyz": 123}, "abc_") # false, only matches on full member names
	'S3' = contains({"1": "test", "2": "b"}, "test") # false, only checks member names, not values
	'SX' = '||' # separator for table
	
	# Objects with Booleans
	'B1' = contains({"true":  4242}, true) # true, object contains field "true"
	'B2' = contains({"false": 2424}, false) # true
	'B3' = contains({"TRUE":  4444}, true) # true, case insensitive
	'B4' = contains({"eurt":  2222}, true) # false
	'BX' = '||' # separator for table
	
	# Objects with Numbers
	'N1' = contains({"1":   'a'}, 1) # true
	'N2' = contains({"2":   'a'}, "2") # true
	'N3' = contains({"3.3": 'a'}, 3.3) # true
	'N4' = contains({"-4.4": 'a'}, -4.4) # true
	'N5' = contains({"-5.55":'a'}, -5.5) # false
	'N6' = contains({}, -0.99) # false
	'NX' = '||' # separator for table
	
	# Objects with Null values
	'Z1' = contains({"null":   'a'}, null) # true
	'Z2' = contains({"Null":   'a'}, null) # false, case sensitive</code></pre>


	
<p><b>NULLS:&nbsp;</b>Following shows how null values are handled:</p>
<pre><code class="language-cfwquery">| source random records=100
| remove URL, TIME, ID
| set
	LOCATION = if(LOCATION == null, "null", LOCATION ) # make null strings
| set
	# following returns null, as one or both of the required arguments are null
	'A1' = contains()
	'A2' = contains(FIRSTNAME)
	
	# following are true if value is either null or "null"(string)
	'B1' = contains(LASTNAME, null)
	'B2' = contains(LASTNAME, "null")
	'B3' = contains(LOCATION, null)
	'B4' = contains(LOCATION, "null")
	
	# nulls compared
	'C1' = contains(null, null) # true
	'C2' = contains("contains null", null) # true
	'C3' = contains(null, "ll") # true, "null" contains "ll"
	'C4' = contains("NULL and Null are false", null) # false, only "null" is considered real null
	'C5' = contains("ll", null) # false, "ll" does not contain "null"
	'C6' = contains(null, true) # false on any boolean
	'C7' = contains(null, 0) # false on any number</code></pre>
`, "functions/function_corr.html": `<p>This function is used to calculate Pearson's Correlation Coefficient for two values. 
It supports aggregation and can be used in aggregation commands.</p>

<p>Following is an example on how to use this function in aggregation command:</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random 
	type=series 
	seriesCount=3
| stats 
	by		= meta(BY)
	PRICE 	= avg(PRICE)
	BOX_SIZE= avg(BOX_SIZE)
	TOTAL 	= avg(TOTAL)
	"CORR" 	= corr(TOTAL, BOX_SIZE)</code></pre>

<p>If you have your values in arrays(stored in fields), you can as well use the correlation function directly on those arrays:</p>
<pre><code class="language-cfwquery">| source random 
| keep FIRSTNAME
| set correlation = corr( [1,2,3,4,5] , [5,4,3,2,1] )</code></pre>


<p>If you want to visualize correlation as a chart instead, here is an example how to do that:</p>
<pre><code class="language-cfwquery">| meta 
	BY = ["WAREHOUSE", "ITEM"]
| source random type=series seriesCount=3
| chart 
	by		= meta(BY)
	type	= scatter
	x		= TOTAL
	y		= BOX_SIZE
	height	= "400px"
	width	= "400px"
	xtype	= linear
	xlabel	= "Total Price"
	ylabel	= "Box Size"
	pointradius = 2
</code></pre>
`, "functions/function_cos.html": `<p>Use this function to get the cosine value of a radians or degrees value.</p>

<p>Following query creates a random record and uses the cos-function:</p>

<pre><code class="language-cfwquery">| source empty records=1
| set
	RADIANS=0.872665 # radians for 50 degrees
	DEGREES=50
	COS_RADIANS=round(cos(RADIANS),3) 
	COS_DEGREES=round(cos(DEGREES,true),3) 
	# all following return 0
	NOTHING_RETURNS_ZERO=cos() 
	RETURNS_ZERO_AGAIN=cos(null)
	STRING_ZERO=cos('returns-0')
	BOOL_ZERO=cos(true)</code></pre>
	
<p>Just for fun lets use some math-magic to create a cosine-wavey chart:</p>

<pre><code class="language-cfwquery">| source empty records=100
| meta START=now()
| set # do some math-magic to create a sine-wave
	NAME="WAVE"
	INDEX=count()+1
	TIME=timeoffset(START, INDEX, "h")
	COSINE=cos(INDEX*0.3) 
	VALUE=(COSINE*100)*INDEX
| chart # display as a chart
	by=[NAME]
	type=bar
	x=TIME
	y=VALUE</code></pre>
`, "functions/function_count.html": '<p>This function is used to count elements. It supports aggregation and can be used in aggregation commands.</p>\n\n<p>Following query creates random records and uses the count-function:</p>\n<pre><code class="language-cfwquery">| source random type=arrays\n| set \n	#return a number that increases by 1 every call\n	INDEX=count()\n	# return number of items in array\n	COUNT_NUMBERS=count(ARRAY_NUMBERS)\n	COUNT_CHARS=count(ARRAY_CHARACTERS)\n	COUNT_STRINGS=count(ARRAY_STRINGS)\n	# use count nulls to for getting number of null values in an array\n	COUNT_NULLS=countnulls(ARRAY_MIXED)</code></pre>\n\n\n<p>Some more examples for special cases the count-function:</p>\n<pre><code class="language-cfwquery">| source random type=various\n| set \n	# if value is an object returns number of fields.\n	GRAPH=count(GRAPH_DATA)\n	# returns size of array\n	COUNT=count([3,2,3,4])\n	# returns 1 as value is a single entity\n	COUNT_STRING=count("some_string")\n	COUNT_BOOL=count(true)\n	COUNT_NUMBER=count(123)\n	# returns null as null is considered countable.\n	UNCOUNTABLE_NULL=count(null)</code></pre>\n\n\n\n<p>Following is an example how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=10000\n| stats by=[LIKES_TIRAMISU] \n	# count elements that are not null or empty\n	COUNT=count(LASTNAME) \n	# count all values, including null values\n	INCLUDE_NULLS=count(LASTNAME, true) \n	# use function countnulls to count nulls\n	NULLS=countnulls(LASTNAME) \n| sort COUNT reverse=true</code></pre>\n', "functions/function_countif.html": `<p>This function is used to count number of records matching specified conditions. It supports aggregation and can be used in aggregation commands.</p>

<p>Following is an example how to use this function in aggregation commands:</p>
<pre><code class="language-cfwquery">| source random records=1000
| stats by=[LIKES_TIRAMISU] 
	# whenever the condition is true, count + 1
	COUNT_BIG=countif( VALUE >= 50 )
	COUNT_SMALL=countif( VALUE &lt; 50 ) 
	COUNT_AURORA=countif( FIRSTNAME == "Aurora" ) 
	COUNT_HERA_BIG=countif( 
		FIRSTNAME == "Hera" 
		AND VALUE >= 50
	)
	COUNT_HERA_SMALL=countif( 
		FIRSTNAME == "Hera" 
		AND VALUE &lt; 50
	)
| sort COUNT reverse=true</code></pre>


<p>Following query creates random records and uses the countif-function. 
The count will be increased on records where the condition is met.
This can be useful for time based data to find out 'how many records up to this point have met the condition?'.</p>
<pre><code class="language-cfwquery">| source random records=1000
| set 
	#return a number that increases by 1 every call
	COUNT_ALL=countif(true)
	# return number that increase every time condition is true
	COUNT_NUMBERS=countif(VALUE > 50)
</code></pre>
`, "functions/function_countnulls.html": '<p>This function is used to count null values. It supports aggregation and can be used in aggregation commands.</p>\n\n<p>Following query uses some json example data to demonstrate the countnulls-function:</p>\n<pre><code class="language-cfwquery">| source json data=`\n[\n	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }\n	,{index: 1, array: [1,null,3], object: {a: 11, b: 22, c: null} }\n	,{index: 2, array: [null,null,3], object: {a: null, b: 22, c: null} }\n	,{index: 3, array: [null,null,null], object: {a: null, b: null, c: null} }\n]\n`\n| set \n	#if param is null returns count 1\n	COUNT_IS_ONE=countnulls(null)\n	# return number of items in array that are null\n	NULLS_IN_ARRAY=countnulls(array)\n	# counts the number of fields that have a null value\n	NULLS_IN_OBJECT=countnulls(object)\n	# every other value will result in count 0\n	NUMBER=countnulls(index)\n	BOOLEAN=countnulls(true)\n	STRING=countnulls("some_string")\n	# no params will result in returning null\n	UNCOUNTABLE=countnulls()</code></pre>\n\n<p>Following is an example on how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=10000\n| stats by=[LASTNAME] \n	# count number of nulls in field LIKES_TIRAMISU\n	NUMBER_OF_NULLS=countnulls(LIKES_TIRAMISU)</code></pre>\n', "functions/function_credentials.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=raeSbIi18Ks">Youtube</a> </p>

<p>The credentials function is used to retrieve credentials that are provided by the website.
</p>

<p>Here is a simple example that reads credentials and gets the account and password: </p>
<pre><code class="language-cfwquery">| source empty
| global CREDS = credentials( "myCreds" )
| set
	credentials = g(CREDS) # object with fields
	account = g(CREDS).account # get account
	password = g(CREDS).password # get password</code></pre>



<p>While the query is parsed, the parser checks if the credentials exist.
Therefore it is not possible to use dynamic parameters like &quot;credentials( meta(CREDS) )&quot;. This would give you an error like: </p>
<pre><code class="language-cfwquery"> function credentials(): For security reasons, parameter must be a static value and cannot be dynamic. </code></pre>

<p>To still be able to make it dynamic, you can use a parameter-placeholder as follows: </p>
<pre><code class="language-cfwquery">| source empty
| global CREDS = $environment$ # the parameter environment would be a string like  "credentials('myCreds_PROD')"
| set
	credentials = g(CREDS)</code></pre>




<p>Special cases:</p>
<pre><code class="language-cfwquery">| source random records=10
| set
    # Following returns an object containing the credentials, or:
	#   >> warning and an object with null values: if there are no credentials with the given name
	credentials = credentials("Bla")
	# Following returns null 
	noParams = credentials() 	 	
	# noDynamic = credentials(meta("name"))  # error: function param cannot be dynamic
| formatfield 
	credentials = list</code></pre>


<h2>JavaScript: Providing the Data</h2>
<p><b>Everything that is available in the browser can be read by the user of the page.</b> Never provide passwords or tokens that the user must not know. The website has to provide it with the hook <code>credentials</code>.
Without this hook, the result contains an error message.</p>
<pre><code class="language-javascript">CFWQuery.setHooks({
	// returns the credentials, or null if they do not exist. Fields: name, account, password, token,
	// secret, domain, hostname, port, url, data, custom
	  credentials: idOrName =&gt; ({ name: idOrName, account: "aurora", password: getFromUser() })
	// optional, used by the content assist
	, listCredentials: () =&gt; [ { id: 1, name: "myCreds" } ]
});</code></pre>
`, "functions/function_decode.html": `<p>This function allows you to decode URL strings so they are easier to read for regular and non-regular humans.</p>

<p>Following code will create random series data and creates encoded and decoded values:</p>

<pre><code class="language-cfwquery">| source random records=100 type=series
| set 
	# encode a string
	ENCODED=encode(WAREHOUSE)
	DECODED=decode(ENCODED)
	# encode in URL concatenation
	LINK="https://cfw.fruittest.sample/query?id="+COUNT+"&warehouse="+encode(WAREHOUSE)+"&item="+encode(ITEM)
	# assign value of LINK to another field BUTTON
	BUTTON=LINK
| formatfield
	# create a button from the link
	BUTTON=['link', "Click!"]</code></pre>
`, "functions/function_decodeBase64.html": '<p>This function allows to decode Base64 values to plain strings.</p>\n\n<p>Following code will create random data, encodes and decodes the values for demonstration:</p>\n\n<pre><code class="language-cfwquery">| source random records=100 type=various\n| keep TIME, GRAPH_DATA\n| set \n	ENCODED=encodeBase64(GRAPH_DATA)\n	DECODED=decodeBase64(ENCODED)</code></pre>\n', "functions/function_distinct.html": `<p>This function is used to get lists of distinct values by their string representation. It supports aggregation and can be used in aggregation commands.
Values types are ignored, a string &quot;42&quot; is considered the same as number 42, same with string &quot;true&quot; and boolean true.</p>

<p>Following query creates random records and uses the distinct-function for aggregation:</p>
<pre><code class="language-cfwquery">| source random records=1000
| keep FIRSTNAME
| set VALUE = if( random(0,20) <19
				, random(0,20)
				, null)
| stats by=[FIRSTNAME] 
	# regular count 
	COUNT=count() 
	MIN=min(VALUE) 
	AVG=avg(VALUE) 
	MAX=max(VALUE)
	DISTINCT=distinct(VALUE) # returns a sorted array of distinct values
	DISTINCT_NULLS=distinct(VALUE, true) # returns a sorted array of distinct values, including null values
	DISTINCT_NOSORT=distinct(VALUE, false, false) # returns an unsorted array of distinct values
| sort FIRSTNAME reverse=true</code></pre>

<p>Here some examples of the distinct-function when used outside of an aggregation command:</p>
<pre><code class="language-cfwquery">| source empty
| set
	DISTINCT_EMPTY		= distinct() 		#returns null
	DISTINCT_NULL		= distinct(null) 	#returns null
	DISTINCT_NUMBER		= distinct(123) 	#returns 123
	DISTINCT_BOOLEAN	= distinct(true) 	#returns true
	DISTINCT_STRING		= distinct("for fluff's sake") # returns "for fluff's sake"
	DISTINCT_ARRAY		= distinct(['a', 'a', 'B', 'B', 'C!', 'C!'], true, true) 		# returns ["a", "B", "C!"]
	DISTINCT_OBJECT		= distinct({a: "one", b: true, c: 3, c: "one", d: true, e: 3}) 	# returns [3, "one", true]
	NO_NULLS			= distinct(['a', 'a', 'b', null, null ], false) 				# returns ["a", "b"]
	NULLS				= distinct(['a', 'a', 'b', null, null ], true) 					# returns ["a", "b", null]
	DO_SORT 			= distinct(['c', 'a', 'b', null ], false) 						# returns ["a", "b", "c"]
	DO_NOT_SORT			= distinct(['c', 'a', 'b', null ], false, false) 				# returns ["c", "a", "b"]
	TYPES				= distinct(['1', 1, '2', 2, 'true', true]) 						# returns ["1", "2", "true"]</code></pre>
`, "functions/function_distinctStream.html": `<p>This function is used to get lists of successive distinct values by their string representation. It supports aggregation and can be used in aggregation commands.
Values types are ignored, a string &quot;42&quot; is considered the same as number 42, same with string &quot;true&quot; and boolean true.</p>

<p>Following query creates random records and uses the distinct-function for aggregation:</p>
<pre><code class="language-cfwquery">| source random records=1000
| keep FIRSTNAME
| set VALUE = if( random(0,20) &lt; 19
				, random(0,3)
				, null)
| stats by=[FIRSTNAME] 
	# regular count 
	COUNT=count() 
	MIN=min(VALUE) 
	AVG=avg(VALUE) 
	MAX=max(VALUE)
	DISTINCT=distinctStream(VALUE) 					# returns an array of successive distinct values
	DISTINCT_NONULLS=distinctStream(VALUE, false) 	# returns an array of successive distinct values, excluding null values
	DISTINCT_SORT=distinctStream(VALUE, false, true) # returns an sorted array of successive distinct values
| sort FIRSTNAME reverse=true</code></pre>

<p>Here some examples of the distinct-function when used outside of an aggregation command:</p>
<pre><code class="language-cfwquery">| source empty
| set
	DISTINCT_EMPTY		= distinctStream() 		#returns null
	DISTINCT_NULL		= distinctStream(null) 	#returns null
	DISTINCT_NUMBER		= distinctStream(123) 	#returns 123
	DISTINCT_BOOLEAN	= distinctStream(true) 	#returns true
	DISTINCT_STRING		= distinctStream("for fluff's sake") # returns "for fluff's sake"
	DISTINCT_ARRAY		= distinctStream(['a', 'a', 'B', 'B', 'C!', 'C!']) 						# returns ["a", "B", "C!"]
	DISTINCT_OBJECT		= distinctStream({a: "one", b: true, c: true, d: "one", e: 3, f: 3}) 	# returns ["one", true, "one", 3]
	NULLS				= distinctStream(['a', 'a', null, null, 'b', null, null ]) 				# returns ["a", null, "b", null]
	NO_NULLS			= distinctStream(['a', 'a', 'b', null, null ], false) 					# returns ["a", "b"]
	DO_SORT 			= distinctStream(['c', 'a', 'b', 'c'], false, true) 					# returns ["a", "b", "c", "c"]
	DO_NOT_SORT			= distinctStream(['c', 'a', 'b', 'c']) 									# returns ["c", "a", "b", "c"]
	TYPES				= distinctStream(['1', 1, '2', 2, 'true', true, 1, '1']) 				# returns ["1", "2", "true", 1]</code></pre>
`, "functions/function_earliest.html": `<p>Following query creates example records and does various sample operations with the earliest function:</p>

<pre><code class="language-cfwquery">| source empty records=10
| globals format="yyyy-MM-dd'T'HH:mm:ss" # use globals or metadata to store formats and reuse them
| set
	epoch=earliest() # returns epoch milliseconds 
	epochNull=earliest(null) # return epoch milliseconds
	formatted=earliest(globals(format)) # uses the time zone of the browser
	yearDayMonth=earliest("yyyy-MM-dd")
	browserTime=earliest("HH:mm:ss", false) # use the time zone of the browser for formatting(default)
	utcTime=earliest("HH:mm:ss", true)      # use UTC as time zone for formatting
	Milliseconds=earliest("SSS")		 # placeholder for milliseconds
	DayName=earliest("E / EEEE")         # placeholders for day names >> "Fri / Friday"
	MonthName=earliest("MMM / MMMM")     # placeholders for month names >> "Nov / November"
	Timezones=earliest("z / Z / ZZZZ")   # placeholders for time zones >> "GMT+1 / +0100 / GMT+01:00"
| formatfield 
	LastYearEpoch=['date', "yyyy-MM-ddTHH:mm:ss"] # formatted on client-side by javascript </code></pre>


<p>This command is useful to insert time for filtering in web requests:</p>

<pre><code class="language-cfwquery">| source web
	url = "https://api.example.com/measurements"
		+ "?from=" + encode(earliest("yyyy-MM-dd HH:mm:ss"))
		+ "&amp;to=" + encode(latest("yyyy-MM-dd HH:mm:ss"))</code></pre>
`, "functions/function_earliestSet.html": `<p>Following query uses the function to offset the timeframe for a second query:</p>

<pre><code class="language-cfwquery">| globals multidisplay=2
| source random records = 10
| keep TIME
;
# offset earliest/latest by -11/-10 days, alternatively you can use timeframeOffset()
| execute earliestSet(null, -11, 'd') latestSet(null, -10, 'd')
| source random records = 10
| keep TIME</code></pre>
`, "functions/function_encode.html": `<p>This function allows you to encode strings so they can be used in URLs.</p>

<p>Following code will create random series data and creates encoded links for these records:</p>

<pre><code class="language-cfwquery">| source random records=100 type=series
| set 
	# encode a string
	ENCODED=encode(WAREHOUSE)
	# encode in URL concatenation
	LINK="https://cfw.fruittest.sample/query?id="+COUNT+"&warehouse="+encode(WAREHOUSE)+"&item="+encode(ITEM)
	# assign value of LINK to another field BUTTON
	BUTTON=LINK
| formatfield
	# create a button from the link
	BUTTON=['link', "Click!"]</code></pre>
`, "functions/function_encodeBase64.html": `<p>This function allows you to encode strings to Base64.</p>

<p>Following code will create random series data and creates encoded Base64 values for links:</p>

<pre><code class="language-cfwquery">| source random records=100 type=series
| set 
	# encode a string
	ENCODED=encodeBase64(WAREHOUSE)
	# encode in URL concatenation
	LINK="https://cfw.fruittest.sample/query?id="+COUNT+"&warehouse="+encodeBase64(WAREHOUSE)+"&item="+encodeBase64(ITEM)
	# assign value of LINK to another field BUTTON
	BUTTON=LINK
| formatfield
	# create a button from the link
	BUTTON=['link', "Click!"]</code></pre>
`, "functions/function_endsWith.html": '<p>This function checks if a string ends with a specific suffix.</p>\n\n<p>Following query creates example records and uses the endsWith function:</p>\n\n<pre><code class="language-cfwquery">| source random \n| keep VALUE, FIRSTNAME, LASTNAME\n| set\n	EVAL = endsWith(LASTNAME, "n") # matches if LASTNAME ends with "n"</code></pre>\n', "functions/function_extract.html": '<p>Extracts a value using regular expression. The return value is defined using a regex group.</p>\n<p>Good to know:</p>\n<ul>\n	<li><b>Multi Line Support:&nbsp;</b> The regular expressions can be used for strings containing multiple lines.</li>\n	<li><b>Dot Matches Newline:&nbsp;</b> The dot separator matches line break characters.</li>\n</ul>\n\n<p>Following query creates example records and extracts various values:</p>\n\n<pre><code class="language-cfwquery">| source random records=1000\n| keep ID, URL\n| set\n	# extracts the middle part from the ID\n	MIDDLE=extract(ID, ".*?-(.*?-.*?)-.*")\n	# extracts the host from the url\n	HOST=extract(URL, ".*?www.(.*?).url.*")\n	# use group index if you have more then one group in your regular expression\n	ID_FROM_URL=extract(URL, ".*?www.(.*?).url/.*?id=(.*)", 1)</code></pre>\n', "functions/function_extractAll.html": `<p>Extracts multiple values using regular expressions. The return value is defined using a regex group.
The return value of this function is always an array, and is empty if there are no matches.</p>
<p>Good to know:</p>
<ul>
	<li><b>Multi Line Support:&nbsp;</b> The regular expressions can be used for strings containing multiple lines.</li>
	<li><b>Dot Matches Newline:&nbsp;</b> The dot separator matches line break characters.</li>
</ul>

<p>Following query creates example records and extracts various values:</p>

<pre><code class="language-cfwquery">| source random records=100
| keep ID, URL
| set
	# example ID: f60be92b-194c-472c-afa
	PARTS 		= extractAll(ID, "-?([^-]+)")				# Extracts Part of an ID, results like ["f60be92b", "194c", "472c", "afa"]
	HOST		= extractAll(URL, ".*?www.(.*?).url.*")		# extracts the host from the url
	ID_FROM_URL	= extractAll(URL, ".*?www.(.*?).url/.*?id=(.*)", 1) 	# use group index if you have more then one group in your regular expression
	ESCAPE		= extractAll(\`test(1); foo("true"); bar('three'); acme() \`, \`\\(["']?(.*?)["']?\\)\`, 0) # here an example that escapes '(' and ')' extract parameters from functions </code></pre>
`, "functions/function_extractBounds.html": `<p>Extracts one or more values using a left bound and a right bound without using regular expression. The result is either null, a string or an array for multiple results.
This function is first searching the right bound, then searches backwards for the left bound.
This makes it easier to specify the left bound as it leads to less false extractions that are far to long.</p>
<p>Good to know:</p>
<ul>
	<li><b>Same Bounds:&nbsp;</b> When the left and right bound are the same, the function will consider the last right bound as the next left bound.</li>
	<li><b>Get First Value:&nbsp;</b> You can use 'extractBounds(...)[0]' to always get the first value. This also works when the result is null or not an array.</li>
	<li><b>Match Beginning/End of String:&nbsp;</b> You can add your bounds to the beginning and end of the string to also have a match on those.</li>
	<li><b>Complex Extractions:&nbsp;</b> For more complex extractions use the extract()-function, which also supports regular expressions.</li>
</ul>

<p>Following query extracts, extracts and extracts a bit more using the extractBounds()-function:</p>
<pre><code class="language-cfwquery">| source random records= 10
| keep ID
| set
	# example ID: "edc79766-5213-4ce8-a65"
	ID_PART 		= extractBounds(ID, '-', '-') 			# returns array with two parts, e.g. ["af14", "48ff"]
	START_END 		= extractBounds('-'+ID+'-', '-', '-') 	# Tip: add bounds to begin and end to match full string 
	NUMBER 			= extractBounds('&lt;a href="./page/3">Next&lt;/a>', 'page/', '">Next') 		# returns "3"
	NUMBER_AS_WELL 	= extractBounds('&lt;a href="./page/3">Next&lt;/a>', 'page/', '">Next')[0] 	# returns first result("3"), works also if not an array
	ARRAY 			= extractBounds('&lt;p> &lt;p>A&lt;/p> &lt;p>BB&lt;/p> &lt;p>CCC&lt;/p> &lt;/p>', '&lt;p>', '&lt;/p>')# returns ["A", "BB", "CCC"]
	PARTIAL_MATCH	= extractBounds('a} {bb} ccc} {dddd}', '{', '}') # returns ["bb", "dddd"]
	NOT_FOUND 		= extractBounds('a b c', 'd', 'e') 	# returns null
	MISSING_PARAMS 	= extractBounds(' 1 2 ' , ' ') 		# returns null
	INPUT_NULL		= extractBounds(null , '1', '2') 	# returns null</code></pre>
`, "functions/function_fields.html": `<p>The fields-function returns a array containing all the fieldnames available at that point of time.</p>

<p>This command is useful in cases the fieldnames are dynamic like when using statsmatrix command:</p>

<pre><code class="language-cfwquery">| source random records=100 type=series
| keep COUNT, CLASS ITEM
| source random records=100 type=series
| sort CLASS
| statsmatrix 
	column=CLASS
	row=ITEM
	count=count(COUNT) 
	AVG=avg(COUNT) 
	SUM=sum(COUNT)
| formatfield
	fields()=['list', "none"]</code></pre>

<p>You can exclude fields by adding an array of strings you want to exclude:</p>

<pre><code class="language-cfwquery">| meta BY = [ITEM, BOX_SIZE, CLASS]
| source random records=100 type=series
| statsmatrix 
	column=CLASS
	row=meta(BY)
	count=count(COUNT) 
	AVG=avg(COUNT) 
	SUM=sum(COUNT)
| sort meta(BY)
| formatfield
	fields(meta(BY))=['list', "none"] # for all fields except BY-fields
	meta(BY)=[
		 ['align', "center"]
		,['css','color', "white"]
	]</code></pre>
`, "functions/function_fieldsMatching.html": `<p>The fields-function returns a array containing all the fieldnames that match one or more of the given regular expressions.</p>

<p>This command can be very useful combined with commands like remove, move and fieldformat, here an example:</p>

<pre><code class="language-cfwquery">| source random records=10000	# create random records  			
| keep FIRSTNAME, VALUE			# keep only specified fields
| stats	by=FIRSTNAME			# Create Statistics
		COUNT=count(VALUE)
		AVG=avg(VALUE)
		SUM=sum(VALUE)
; # ==== Start Second Query =====
# copies the commands from the first query to create another result
| mimic
; # ==== Start Third Query =====															
| resultcompare 				# compare the two previous results 
	by=FIRSTNAME
| sort "VALUE_%" reverse=true
| remove fieldsMatching("_Diff")
| move 
	after="SUM_B" 
	fieldsMatching("_%")
| fieldformat
	fieldsMatching("_A") = ['css', "background-color", "purple"]</code></pre>
`, "functions/function_fileCSV.html": `<p>This function has the purpose to load a CSV file provided by the website.
This is especially useful for using a CSV file to lookup values. To autocomplete a file you have two possibilities:</p>
<ul>
	<li>Place your cursor after the opening brace "fileCSV(" and hit Ctrl+Space.</li>
	<li>Place your cursor after "file:{searchTerm}", where searchTerm is a string to filter the list of files, and hit Ctrl+Space.</li>
</ul>

<p>Let's say the file "people.csv" contains the following data:</p>
<pre><code class="language-cfwquery">"FIRSTNAME","LASTNAME","LOCATION","LIKES_TIRAMISU","VALUE","INDEX"
"Victoria","Fredriksson","Finias","false","55","1"
"Artemis","Eliasson","Pandaemonium","true","73","2"
"Venus","Johansson","Xibalba","true","69","0"
"Heracles","Jonsson","Dinas Affaraon","true","54","3"
"Bacchus","Viklund","Garden of Eden","true","91","4"
"Ares","Fransson","Aztlan","false","82","5"</code></pre>

<p>The following query would read the file content globally as an array, and will check where the field  FIRSTNAME is equals &quot;Venus&quot;, 
and retrieves the values from the fields LASTNAME, LOCATION and LIKES_TIRAMISU:</p>
<pre><code class="language-cfwquery">| globals
	myArray = fileCSV({"id":197,"name":"people.csv"}, ";")
| source empty
| set
	lastname = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LASTNAME" )
	location = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LOCATION" )
	tiramisu = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LIKES_TIRAMISU" )</code></pre>
	
	





<h2>JavaScript: Providing the Data</h2>
<p>A browser does not have a file manager. The website has to provide it with the hook <code>file</code>.
Without this hook, the result contains an error message.</p>
<pre><code class="language-javascript">CFWQuery.setHooks({
	// returns the content of the file, or null if it does not exist
	  file: id =&gt; myFiles[id]
	// optional, used by the content assist
	, listFiles: () =&gt; [ { id: 197, name: "people.csv" } ]
});</code></pre>
`, "functions/function_fileExcel.html": `<p>This function has the purpose to load data contained in an Excel file provided by the website.
This is especially useful for using an Excel file to lookup values. To autocomplete a file you have two possibilities:</p>
<ul>
	<li>Place your cursor after the opening brace "fileExcel(" and hit Ctrl+Space.</li>
	<li>Place your cursor after "file:{searchTerm}", where searchTerm is a string to filter the list of files, and hit Ctrl+Space.</li>
</ul>

<p>Let's say the file "data.xlsx" contains the following data:</p>
<pre><code class="language-plain">+------------+-------------+------------------------+----------------+-------+-------+
| FIRSTNAME  | LASTNAME    | LOCATION               | LIKES_TIRAMISU | VALUE | INDEX |
|------------|-------------|------------------------|----------------|-------|-------|
| Victoria   | Fredriksson | Finias                 | false          |    55 |     1 |
| Artemis    | Eliasson    | Pandaemonium           | true           |    73 |     2 |
| Venus      | Johansson   | Xibalba                | false          |    69 |     0 |
| Heracles   | Jonsson     | Dinas Affaraon         | true           |    54 |     3 |
| Bacchus    | Viklund     | Garden of Eden         | true           |    91 |     4 |
| ...        | ...         | ...                    | ...            |   ... |   ... |
+------------+-------------+------------------------+----------------+-------+-------+</code></pre>

<p>The following query would read the file content globally as an array, and will check where the field  FIRSTNAME is equals &quot;Venus&quot;, 
and retrieves the values from the fields LASTNAME, LOCATION and LIKES_TIRAMISU:</p>
<pre><code class="language-cfwquery">| globals
	myArray = fileExcel({"id":358,"name":"data.xlsx"}, "data", true)
| source empty
| set
	lastname = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LASTNAME" )
	location = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LOCATION" )
	tiramisu = arrayLookup( g(myArray), "FIRSTNAME", "Venus", "LIKES_TIRAMISU" )</code></pre>
	
	





<h2>JavaScript: Providing the Data</h2>
<p>Reading Excel files needs a library that is not part of this project, for example SheetJS. The website has to provide it with the hook <code>excel</code>.
Without this hook, the result contains an error message.</p>
<pre><code class="language-javascript">CFWQuery.setHooks({
	// returns the rows as an array of objects, or null if the file does not exist. sheetName is null for the
	// first sheet. Without a header, use the names of the columns: { A: ..., B: ... }
	  excel: (id, sheetName, hasHeader) =&gt; [ { FIRSTNAME: "Aurora", VALUE: 42 } ]
	// optional, used by the content assist
	, listFiles: () =&gt; [ { id: 358, name: "data.xlsx" } ]
});</code></pre>
`, "functions/function_fileJson.html": `<p>This function has the purpose to load a json file provided by the website.
This is especially useful for using a json file to lookup values. To autocomplete a file you have two possibilities:</p>
<ul>
	<li>Place your cursor after the opening brace "fileJson(" and hit Ctrl+Space.</li>
	<li>Place your cursor after "file:{searchTerm}", where searchTerm is a string to filter the list of files, and hit Ctrl+Space.</li>
</ul>

<p>Let's say the file "myList.json" contains the following data:</p>
<pre><code class="language-cfwquery">{
	  "a": "apple"
	, "b": "berry"
	, "c": "cherry"
}</code></pre>

<p>The following query would read the file content globally as an object, and will lookup the value for key &quot;b&quot;, which is &quot;berry&quot;:</p>
<pre><code class="language-cfwquery">| globals
	myList = fileJson({"id":429,"name":"myList.json"})
| source empty
| set
	lookup = objectLookup( g(myList), "b")</code></pre>
	
	
<p>You can also do lookups of nested data. For example. the file "lookupCountries.json" contains the following data:</p>
<pre><code class="language-cfwquery">{
	  "CH": { "name": "Switzerland", "capital": "Bern" }
	, "UK": { "name": "United Kingdom", "capital": "London" }
	, "US": { "name": "United States", "capital": "Washington DC" }
}</code></pre>

<p>The following query would read the name and capital of the country from the nested object:</p>
<pre><code class="language-cfwquery">| globals
	countries = fileJson({"id":461,"name":"lookupCountries.json"})
| record # create example records
	[country]
	["CH"]
	["US"]
	["UK"]
| set
	input = g(countries)
	name = objectLookup( g(countries), country).name
	capital = objectLookup( g(countries), country).capital</code></pre>




<h2>JavaScript: Providing the Data</h2>
<p>A browser does not have a file manager. The website has to provide it with the hook <code>file</code>.
Without this hook, the result contains an error message.</p>
<pre><code class="language-javascript">CFWQuery.setHooks({
	// returns the content of the file, or null if it does not exist
	  file: id =&gt; myFiles[id]
	// optional, used by the content assist
	, listFiles: () =&gt; [ { id: 197, name: "people.csv" } ]
});</code></pre>
`, "functions/function_fileString.html": '<p>This function has the purpose to load the content of a file provided by the website.\nI have no clue why you would ever use this when you also have fileCSV() and fileJson(). If you ever need it, it is ready!</p>\n\n<p>To autocomplete a file you have two possibilities:</p>\n<ul>\n	<li>Place your cursor after the opening brace "fileString(" and hit Ctrl+Space.</li>\n	<li>Place your cursor after "file:{searchTerm}", where searchTerm is a string to filter the list of files, and hit Ctrl+Space.</li>\n</ul>\n\n<p>The following query reads the content of a file:</p>\n<pre><code class="language-cfwquery">| globals\n	myFileContent = fileString({"id": 123, "name":"myFile.txt"} )\n| source empty\n| set\n	myString =  g(myFileContent)</code></pre>\n	\n\n\n\n\n\n<h2>JavaScript: Providing the Data</h2>\n<p>A browser does not have a file manager. The website has to provide it with the hook <code>file</code>.\nWithout this hook, the result contains an error message.</p>\n<pre><code class="language-javascript">CFWQuery.setHooks({\n	// returns the content of the file, or null if it does not exist\n	  file: id =&gt; myFiles[id]\n	// optional, used by the content assist\n	, listFiles: () =&gt; [ { id: 197, name: "people.csv" } ]\n});</code></pre>\n', "functions/function_first.html": '<p>This function is used to get the first value. It supports aggregation and can be used in aggregation commands.</p>\n\n<p>Following query uses some json example data to demonstrate the first-function:</p>\n<pre><code class="language-cfwquery">| source json data=`\n[\n	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }\n	,{index: 1, array: [1,null,4], object: {a: 11, b: 22, c: null} }\n	,{index: 2, array: [null,null,null], object: {x: null, y: 22, z: null} }\n	,{index: 3, array: [null,6,null], object: {AB: null, CD: null, EF: null} }\n	,{index: 3, array: [1,2,3, "null"], object: {a: 11, b: 22, c: 33, string: "ignored"} }\n]\n`\n| set \n	# return the first element in the array that is not null, or null if all entries are null\n	FIRST_ARRAY=first(array)\n	# return the first element in the array, also if it is null\n	FIRST_ARRAY_NULLS=first(array,true)\n	# returns the first members name of the object\n	FIRST_OBJECT=first(object)\n	# if input is a single value, returns that value\n	FIRST_NUMBER=first(index)\n	FIRST_BOOL=first(true)\n	FIRST_STRING=first("some_string")\n	# following will return null\n	FIRST_ZERO=first()\n	FIRST_NULL=first(null)</code></pre>\n\n<p>Following is an example on how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=10000\n| set NULLS=if(random() < 20, true, null) # 80% null values\n| stats by=[LIKES_TIRAMISU] \n	"first:index"=first(INDEX) 	\n	"first:value"=first(VALUE)\n	"first:firstname"=first(FIRSTNAME)\n	"first:nulls"=first(NULLS) # will return first value which is not null\n	"first:include_nulls"=first(NULLS, true) # will return null if null is first (80% chance in this example)\n| sort "first:index" reverse=true</code></pre>\n', "functions/function_floor.html": `<p>Use this function to round a number down to the next integer.</p>

<p>Following query create random records and uses the floor-function:</p>

<pre><code class="language-cfwquery">| source random records=123 type=numbers
| keep BIG_DECIMAL
| set
	# round down to integer value
	FLOORED=floor(BIG_DECIMAL) 
	# all following return 0
	NOTHING_RETURNS_ZERO=floor() 
	RETURNS_ZERO_AGAIN=floor(null)
	STRING_ZERO=floor('returns0')
	BOOL_ZERO=floor(true)</code></pre>
`, "functions/function_globals.html": `<p>Use this function to get the value of a property set with the globals command.
Provide a second parameter to change the global property to that value.</p>


<p>Following queries create random records and both uses the globals-function to get shared values:</p>

<pre><code class="language-cfwquery">| globals 
	id=22
	name="Jane" 
| source random records=5
| keep INDEX
| set
	# Grab the values from the globals
	ID   = globals(id)
	NAME = globals(name)
;
| source random records=7
| keep INDEX
| set
	# same values as above
	ID   = globals(id)
	NAME = globals(name)</code></pre>
	
<p>Following is a more advanced example, it changes the value of 'mySwitch' on every record:</p>

<pre><code class="language-cfwquery">| globals 
	a=3 
	A=14 
	myMessage="Hello you gorgeous Query Engineer!" 
	mySwitch=true
| source random records=5
| keep FIRSTNAME
| set
	# Grab the message from the globals 
	IMPORTANT_MESSAGE = globals(myMessage)
	
	# those globals are case sensitive
	MULTIPLIED = globals(a) * globals(A)
	
	# Print if the lights are on or off
	LIGHTS_ON= if(globals(mySwitch), "It's shiny!", "Good Night!")
	
	# switch the lights on/off on every record
	TOGGLE_LIGHTS=globals(
					mySwitch
					, (NOT globals(mySwitch)) 
				)
;
| source random records=4
| keep FIRSTNAME
| set
	# same values as in previous query
	DIVIDE=globals(A) / globals(a)
	# last status of light 
	LIGHTS_ON= if( (globals(mySwitch))
					, "It's shiny!"
					, "Good Night!"
				)
	</code></pre>
`, "functions/function_if.html": '<p>The following example creates sample records and show some example uses of the if function:</p>\n\n<pre><code class="language-cfwquery">| source random records=42\n| set \n	SERVE=if(LIKES_TIRAMISU,"Tiramisu", "Ice Cream")\n	# default for elseValue will be empty String\n	HIGH_VALUE=if((VALUE>50),"Yes")\n	LONG_NAME=if((length(FIRSTNAME)>5), true, false)\n| keep\n	  LIKES_TIRAMISU\n	, SERVE\n	, VALUE\n	, HIGH_VALUE\n	, FIRSTNAME\n	, LONG_NAME</code></pre>\n', "functions/function_indexof.html": `<p>The indexof-function can be used with any data type. The return values depend on the input type:</p>
<ul>
	<li><b>String, Number, Boolean:&nbsp;</b> Will all be handled as strings. Numbers and booleans are converted to strings. Returns the index of the searched value, -1 if not found. </li>
	<li><b>Array:&nbsp;</b> Returns the array index of the searched value, -1 if not found.</li>
	<li><b>Object:&nbsp;</b> Returns the name of the first field that contains the searched value, null if not found.</li>
	<li><b>Null, Empty String:&nbsp;</b> Returns -1.</li>
</ul>

<p>Following query creates example records and does various sample indexof operations:</p>

<pre><code class="language-cfwquery">| source random type=various
| set
	# find fist occurence of e
	COLOR_INDEXOF_E  = indexof(COLOR, "e")
	# find index of 2, start from index 8
	UUID_INDEXOF_TWO = indexof(UUID, "2", 8)
	# temp store for better performance
	TEMP_INDEX_N=indexof(STATUS, 'n')
	# create a substring from the first occurence of 'n'. Returns full string if 'n' is not found
	STATUS_SUBSTRING = substring(STATUS, TEMP_INDEX_N)
	# Use null if string 'n' was not found
	STATUS_SUBSTRING_NULLS = 
			if( (TEMP_INDEX_N >= 0) 
				, substring(STATUS, TEMP_INDEX_N)
				, null
			)
| keep 
	  UUID  , UUID_INDEXOF_TWO
	, COLOR , COLOR_INDEXOF_E
	, STATUS, STATUS_SUBSTRING, STATUS_SUBSTRING_NULLS </code></pre>
	
	
<p>Following query shows who to use this function with different input types:</p>

<pre><code class="language-cfwquery">| source empty
| set
	FUN_FACT ='The unicorn is the national animal of Scotland.'
| set
	############## SEARCH IN STRINGS  ###############
	'SX'  = "|S|" ## visual separator
	'S0'  = indexof('not found', "hiding in the hiding hole") ## returns -1
	'S1'  = indexof(FUN_FACT , "e") # returns 2
	'S2'  = indexof(FUN_FACT , "e", 2) # returns 2
	'S3'  = indexof(FUN_FACT , "e", 3) # returns 17
	'S4'  = indexof('1234567890.6536', 45) ## returns 3
	'S5'  = indexof('34567890.6536', 90.65) ## returns 6
	'S6'  = indexof("test special... $?!% ...characters", "$?!% .") # returns 16
	'S7'  = indexof('object... {"x":1,"y":2}', {x:1, y:2}) ## returns 10
	'S8'  = indexof('array... [null,1,true,"three"]', [null, 1, true, "three"]) ## returns 9
	'S9'  = indexof('Null... null ', null) ## returns 8
	'S10'  = indexof(null, 'll') ## returns -1

	############## SEARCH IN NUMBERS ###############
	# numbers will be converted to strings
	'NX'  = "|N|" ## visual separator
	'N0'  = indexof(12345, 7) ## returns -1
	'N1'  = indexof(123456789, 45) # returns 3
	'N2'  = indexof(987.6543 , 7.0) # returns 2
	'N3'  = indexof(78787878.78 , 78, 3) # returns 4
	'N4'  = indexof(5605605605.6056, ".") ## returns 10
	'N5'  = indexof(123012301.230, ".2") ## returns 9
	'N6'  = indexof(0, null) # returns -1
	

	############## SEARCH IN BOOLEANS ###############
	# booleans will be converted to strings
	'BX'  = "|B|" ## visual separator
	'B0'  = indexof(true, false) ## returns -1
	'B1'  = indexof(true, true) # returns 0
	'B2'  = indexof(true, 'true') # returns 0
	'B3'  = indexof(false, 'false') # returns 0
	'B4'  = indexof(false, "lse") ## returns 2
	'B5'  = indexof(false, "not found") ## returns -1
	'B6'  = indexof(true, null) # returns -1
	
	############## SEARCH IN ARRAYS ###############
	# the search is type-sensitive when searching in arrays (for performance reasons)
	'AX'  = "|A|" ## visual separator
	'A0'  = indexof([1,2,3], 9) ## returns -1
	'A1'  = indexof([5,6,7], 6) # returns 1
	'A2'  = indexof([null, 1, true, "three"], true) # returns 2
	'A3'  = indexof([null, 1, true, "three"], 'true') # returns -1
	'A4'  = indexof([null, 1, true, "three"], null) # returns 0
	'A5'  = indexof([null, 1, true, "three"], 'null') # returns -1
| remove FUN_FACT
;
| source empty
| set
	############## SEARCH IN OBJECTS ###############
	# the search is type-sensitive when searching in object(for performance reasons)
	# return value is either the name of the fields containing the value, or null if not found
	'JX'  = "|J|" ## visual separator
	'J0'  = indexof({x: 1, y:2, z:3}, 9) ## returns null
	'J1'  = indexof({x: 5, y:6, z:7}, 6) # returns 'y'
	'J2'  = indexof({'zero':'a', 'one':'b', 'two':'c', 'three':'d'}, 'c') # returns 'two'
	'J3'  = indexof({'zero':'a', 'one':'b', 'two':'c', 'three':'d'}, 'x') # returns null
	'J4'  = indexof({'zero': null, 'one':'b', 'two':'c'}, null) # returns 'zero'
	'J5'  = indexof({'zero': null, 'one':'b', 'two':'c'}, 'null') # returns null</code></pre>
`, "functions/function_interval.html": '<p>This function returns the amount of the auto-detected interval for the selected time range.\nThis can be useful for example when limiting the amount of data points on a chart.\nFollowing an example using the function in combination with the crates command: </p>\n\n<pre><code class="language-cfwquery">| source random records = 3000\n| execute intervalpoints(100) # set max number of datapoints\n| crates\n	name=CRATE\n	by=TIME \n	type=time \n	step=interval() \n	timeunit=intervalunit()\n| stats\n	by=[CRATE, LIKES_TIRAMISU]\n	SUM=SUM(VALUE)\n| nullto value="undecided" fields=LIKES_TIRAMISU\n| chart \n	by=[LIKES_TIRAMISU] \n	type=bar\n	x=CRATE\n	y=SUM\n	multichart=true</code></pre>\n', "functions/function_intervalpoints.html": '<p>This function sets the maximum amount of datapoints used in the calculation by the functions interval() and intervalunit().\nFollowing an example using the function in combination with the other interval commands: </p>\n\n<pre><code class="language-cfwquery">| source random records = 3000\n| execute intervalpoints(100) # set max number of datapoints\n| crates\n	name=CRATE\n	by=TIME \n	type=time \n	step=interval() \n	timeunit=intervalunit()\n| stats\n	by=[CRATE, LIKES_TIRAMISU]\n	SUM=SUM(VALUE)\n| nullto value="undecided" fields=LIKES_TIRAMISU\n| chart \n	by=[LIKES_TIRAMISU] \n	type=bar\n	x=CRATE\n	y=SUM\n	multichart=true</code></pre>\n', "functions/function_intervalunit.html": '<p>This function returns the unit of the auto-detected interval for the selected time range.\nThis can be useful for example when limiting the amount of data points on a chart.\nFollowing an example using the function in combination with the crates command: </p>\n\n<pre><code class="language-cfwquery">| source random records = 3000\n| execute intervalpoints(100) # set max number of datapoints\n| crates\n	name=CRATE\n	by=TIME \n	type=time \n	step=interval() \n	timeunit=intervalunit()\n| stats\n	by=[CRATE, LIKES_TIRAMISU]\n	SUM=SUM(VALUE)\n| nullto value="undecided" fields=LIKES_TIRAMISU\n| chart \n	by=[LIKES_TIRAMISU] \n	type=bar\n	x=CRATE\n	y=SUM\n	multichart=true</code></pre>\n', "functions/function_isArray.html": `<p>The following query creates sample records and show some uses of the isArray-function:</p>

<pre><code class="language-cfwquery">| source empty records=10
| set ARRAY_FIELD = [null, 1, true, "three"]
| set
	EMPTY = isArray() 				# returns null
	NULL = isArray(null) 			# returns false
	FIELD = isArray(ARRAY_FIELD) 	# returns true
	ARRAY = isArray([1, 2, 3]) 		# returns true
	ARRAY_EMPTY = isArray([]) 		# returns true
	STRING = isArray('["tiramisu"]')# returns false
	BOOLEAN = isArray(true) 		# returns false
	NUMBA = isArray(42) 			# returns false
	OBJECT = isArray( {"z": 34} ) 	# returns false</code></pre>
`, "functions/function_isboolean.html": '<p>The following query creates sample records and show some uses of the isBoolean-function:</p>\n\n<pre><code class="language-cfwquery">| source random records=100\n| keep FIRSTNAME, LIKES_TIRAMISU\n| filter LIKES_TIRAMISU != null\n| set\n	EMPTY = isBoolean() 				# returns null\n	NULL = isBoolean(null) 				# returns false\n	FIELD = isBoolean(LIKES_TIRAMISU) 	# returns true\n	BOOL_TRUE = isBoolean(true) 		# returns true\n	BOOL_FALSE = isBoolean(false) 		# returns true\n	STRING_A = isBoolean("false") 	 	# returns true\n	STRING_B = isBoolean("true", false) # returns false\n	NUMBA = isBoolean(42) 				# returns false\n	OBJECT = isBoolean( {value: true} ) # returns false\n	ARRAY = isBoolean( [true] ) 		# returns false</code></pre>\n', "functions/function_isnull.html": '<p>The following query creates sample records and show some uses of the isNull-function:</p>\n\n<pre><code class="language-cfwquery">| source random records=100\n| set\n	EMPTY= isNull() 				 	 # returns null\n	ISNULL = isNull(null) 				 # returns true\n	ISNULL_FIELD = isNull(LIKES_TIRAMISU) # returns true or false\n	ISEMPTY_A = isNull("") 				 # returns false\n	ISEMPTY_B = isNull(trim("  	")) 	 # returns false\n	NOTEMPTY = isNull(" ") 				 # returns false\n	BOOLEAN = isNull(true) 				 # returns false\n	NUMBER= isNull(123) 				 # returns false</code></pre>\n', "functions/function_isnullorempty.html": '<p>The following query creates sample records and show some uses of the isNullOrEmpty-function:</p>\n\n<pre><code class="language-cfwquery">| source random records=100\n| set\n	EMPTY= isNullOrEmpty() 						 # returns null\n	ISNULL = isNullOrEmpty(null) 				 # returns true\n	ISNULL_FIELD = isNullOrEmpty(LIKES_TIRAMISU) # returns true or false\n	ISEMPTY_A = isNullOrEmpty("") 				 # returns true\n	ISEMPTY_B = isNullOrEmpty(trim("  	")) 	 # returns true\n	NOTEMPTY = isNullOrEmpty(" ") 				 # returns false\n	BOOLEAN = isNullOrEmpty(true) 				 # returns false\n	NUMBER= isNullOrEmpty(123) 					 # returns false</code></pre>\n', "functions/function_isnumber.html": '<p>The following query creates sample records and show some uses of the isNumber-function:</p>\n\n<pre><code class="language-cfwquery">| source random records=100\n| keep FIRSTNAME, INDEX\n| set\n	EMPTY= isNumber() 				 	# returns null\n	NULL = isNumber(null) 				# returns false\n	FIELD = isNumber(INDEX) 			# returns true\n	NUMBA = isNumber(42) 				# returns true\n	STRING_A = isNumber("88") 	 		# returns true\n	STRING_B = isNumber("88", false) 	# returns false\n	BOOLEAN = isNumber(true) 			# returns false\n	OBJECT = isNumber({value: 8008}) 	# returns false\n	ARRAY = isNumber([222]) 			# returns false</code></pre>\n', "functions/function_isobject.html": `<p>The following query creates sample records and show some uses of the isObject-function:</p>

<pre><code class="language-cfwquery">| source empty records=10
| set OBJECT_FIELD = {a: null, b: 1, c: true, d: "three" }
| set
	EMPTY = isObject() 				# returns null
	NULL = isObject(null) 			# returns false
	FIELD = isObject(OBJECT_FIELD) 	# returns true
	OBJECT = isObject({a: 22}) 		# returns true
	OBJECT_EMPTY = isObject({}) 	# returns true
	STRING = isObject('{b: 99}') 	# returns false
	BOOLEAN = isObject(true) 		# returns false
	NUMBA = isObject(42) 			# returns false
	ARRAY = isObject( [true] ) 		# returns false</code></pre>
`, "functions/function_isstring.html": `<p>The following query creates sample records and show some uses of the isString-function:</p>

<pre><code class="language-cfwquery">| source empty records=1
| set STRING_FIELD = "I am a String"
| set
	EMPTY = isString() 				# returns null
	NULL = isString(null) 			# returns false
	FIELD = isString(STRING_FIELD ) # returns true
	STRING = isString('Yay!')		# returns false
	BOOLEAN = isString(true) 		# returns false
	NUMBA = isString(42) 			# returns false
	OBJECT = isString( {"z": 34} ) 	# returns false
	ARRAY = isString([1, 2, 3]) 	# returns false</code></pre>
`, "functions/function_isundef.html": '<p>This function will return true only if the specified fieldname is undefined for the record.\nThis is different than checking for null, as null is assigned to a fieldname.</p>\n\n<p>The following query creates sample records and show some uses of the iUndef-function:</p>\n\n<pre><code class="language-cfwquery">| record\n	[NAME, VALUE]\n	["Aurora", 42]\n	["Treya"]\n	["Marion", "Panna Cotta"]\n	["Alejandra"]\n	[null, null]\n| set eval = isUndef(VALUE) </code></pre>\n', "functions/function_last.html": '<p>This function is used to get the last value. It supports aggregation and can be used in aggregation commands.</p>\n\n<p>Following query uses some json example data to demonstrate the last-function:</p>\n<pre><code class="language-cfwquery">| source json data=`\n[\n	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }\n	,{index: 1, array: [1,null,4], object: {a: 11, b: 22, c: null} }\n	,{index: 2, array: [null,null,null], object: {x: null, y: 22, z: null} }\n	,{index: 3, array: [null,6,null], object: {AB: null, CD: null, EF: null} }\n	,{index: 3, array: [1,2,3, "null"], object: {a: 11, b: 22, c: 33, string: "ignored"} }\n]\n`\n| set \n	# return the last element in the array that is not null, or null if all entries are null\n	LAST_ARRAY=last(array)\n	# return the last element in the array, also if it is null\n	LAST_ARRAY_NULLS=last(array,true)\n	# returns the last members name of the object\n	LAST_OBJECT=last(object)\n	# if input is a single value, returns that value\n	LAST_NUMBER=last(index)\n	LAST_BOOL=last(true)\n	LAST_STRING=last("some_string")\n	# following will return null\n	LAST_ZERO=last()\n	LAST_NULL=last(null)</code></pre>\n\n<p>Following is an example on how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=10000\n| set NULLS=if(random() < 20, true, null) # 80% null values\n| stats by=[LIKES_TIRAMISU] \n	"last:index"=last(INDEX) 	\n	"last:value"=last(VALUE)\n	"last:firstname"=last(FIRSTNAME)\n	"last:nulls"=last(NULLS) # will return last value which is not null\n	"last:include_nulls"=last(NULLS, true) # will return null if null is last (80% chance in this example)\n| sort "last:index" reverse=true</code></pre>\n', "functions/function_lastindexof.html": `<p>Returns the index of the last occurrence of a substring, or -1 if not found.</p>

<p>Following query creates example records and does various sample lastindexof operations:</p>

<pre><code class="language-cfwquery">| source random type=various
| set
	# find last occurence of e
	COLOR_INDEXOF_E  = lastindexof(COLOR, "e")
	# find last index of 2, searching backwards from string length - 12
	UUID_INDEXOF_TWO = lastindexof(UUID, "2",length(UUID)-12 )
	# temp store for better performance
	TEMP_INDEX_E=lastindexof(STATUS, 'e')
	# create a substring from the last occurence of n. Returns full string if n is not found
	STATUS_SUBSTRING = substring(STATUS, TEMP_INDEX_E)
	# create a substring from the last occurence of n. Returns full string if n is not found
	STATUS_SUBSTRING_NULLS = 
			if( (TEMP_INDEX_E >= 0) 
				, substring(STATUS, TEMP_INDEX_E)
				, null)
| keep 
	  UUID  , UUID_INDEXOF_TWO
	, COLOR , COLOR_INDEXOF_E
	, STATUS, STATUS_SUBSTRING, STATUS_SUBSTRING_NULLS  </code></pre>
`, "functions/function_latest.html": `<p>Following query creates example records and does various sample operations with the latest function:</p>

<pre><code class="language-cfwquery">| source empty records=10
| globals format="yyyy-MM-dd'T'HH:mm:ss" # use globals or metadata to store formats and reuse them
| set
	epoch=latest() # returns epoch milliseconds 
	epochNull=latest(null) # return epoch milliseconds
	formatted=latest(globals(format)) # uses the time zone of the browser
	yearDayMonth=latest("yyyy-MM-dd")
	browserTime=latest("HH:mm:ss", false) # use the time zone of the browser for formatting(default)
	utcTime=latest("HH:mm:ss", true)      # use UTC as time zone for formatting
	Milliseconds=latest("SSS")		 # placeholder for milliseconds
	DayName=latest("E / EEEE")         # placeholders for day names >> "Fri / Friday"
	MonthName=latest("MMM / MMMM")     # placeholders for month names >> "Nov / November"
	Timezones=latest("z / Z / ZZZZ")   # placeholders for time zones >> "GMT+1 / +0100 / GMT+01:00"
| formatfield 
	LastYearEpoch=['date', "yyyy-MM-ddTHH:mm:ss"] # formatted on client-side by javascript </code></pre>


<p>This command is useful to insert time for filtering in web requests:</p>

<pre><code class="language-cfwquery">| source web
	url = "https://api.example.com/measurements"
		+ "?from=" + encode(earliest("yyyy-MM-dd HH:mm:ss"))
		+ "&amp;to=" + encode(latest("yyyy-MM-dd HH:mm:ss"))</code></pre>
`, "functions/function_latestSet.html": `<p>Following query uses the function to offset the timeframe for a second query:</p>

<pre><code class="language-cfwquery">| globals multidisplay=2
| source random records = 10
| keep TIME
;
# offset earliest/latest by -11/-10 days, alternatively you can use timeframeOffset()
| execute earliestSet(null, -11, 'd') latestSet(null, -10, 'd')
| source random records = 10
| keep TIME</code></pre>
`, "functions/function_length.html": '<p>Returns the length of an array, object or string representation of other values.</p>\n\n<p>Following query create an empty record and gets the length of various values:</p>\n\n<pre><code class="language-cfwquery">| source empty records=1\n| set \n	LENGTH_NOPARAM=length() # returns 0\n	LENGTH_NULL=length(null) # returns null\n	LENGTH_ARRAY=length([1, true, "three"]) # returns array size = 3\n	LENGTH_OBJECT=length({one: 1, two: true, three: "three", four: 4}) # returns object member count = 4\n	# all following return length of the string representation of the value\n	LENGTH_STRING=length("string") # returns 6\n	LENGTH_BOOL=length(false) # returns 5\n	LENGTH_INT=length(1234) # returns 4\n	LENGTH_NEGATIVE=length(-1234) # returns 5\n	LENGTH_FLOAT=length(1234.56) # returns 7(BigDecimal), might be unpredicable if number type is float or double</code></pre>\n', "functions/function_literal.html": '<p>The literal function is used to make sure you receive the string and not the value of a field with that fieldname.\nThe opposite of this function is the value()-function.</p>\n\n<pre><code class="language-cfwquery">| source random records=123 \n| keep FIRSTNAME\n| set\n	FIELDVALUE = "FIRSTNAME" # returns the value of the field "FIELDNAME"\n	LITERAL = literal("FIRSTNAME") #returns the string "FIRSTNAME" </code></pre>\n', "functions/function_lowercase.html": '<p>This function allows you to turn a string into a lower case string.</p>\n\n<p>Following code will create random data and uses the lowercase function:</p>\n\n<pre><code class="language-cfwquery">| source random records=100 \n| set \n	LOCATION = lowercase(LOCATION)</code></pre>\n', "functions/function_maparrays.html": '<p>This command will take two or more array fields of a record and merge their values into a new array of objects.\nThis command was introduced to be able to map arrays returned from web APIs. This allows to unbox the arrays while not causing an explosion in the record count.</p>\n\n\n<p>Following query uses the maparrays function to map 4 different arrays into an array of objects:</p>\n<pre><code class="language-cfwquery">| source random type = arrays\n| maparrays \n	ARRAY_NUMBERS, ARRAY_CHARACTERS, ARRAY_STRINGS, ARRAY_MIXED\n	name="merged"\n| formatfield\n	merged = list</code></pre>\n\n\n\n<p>Following example uses the map arrays command to unbox arrays that have been index-mapped-merged or whatever you wanna call it:</p>\n<pre><code class="language-cfwquery">| source random type = arrays\n| maparrays \n	ARRAY_NUMBERS, ARRAY_CHARACTERS, ARRAY_STRINGS, ARRAY_MIXED\n	name="merged"\n	replace=true\n| unbox merged \n| unbox merged replace=true\n| formatfield\n	merged = list</code></pre>\n', "functions/function_matches.html": `<p>This function checks if a string matches a given regular expression.
The regex will have to match the full string, therefore you would in many cases need to include ".*" at the beginning and end of the regex.</p>

<p>Following query creates example records and uses the matches function:</p>

<pre><code class="language-cfwquery">| source random 
| keep VALUE, FIRSTNAME, LASTNAME
| set
	ALWAYS_FALSE = matches(LASTNAME, "[s]") # doesn't work as regex must match full string
	MATCH = matches(LASTNAME, ".*[s].*") # matches if LASTNAME contains s</code></pre>
`, "functions/function_max.html": '<p>This function is used to find maximum values. It supports aggregation and can be used in aggregation commands.</p>\n\n<p>Following query uses some json example data to demonstrate the max-function:</p>\n<pre><code class="language-cfwquery">| source json data=`\n[\n	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }\n	,{index: 1, array: [1,null,3], object: {a: 11, b: 22, c: null} }\n	,{index: 2, array: [null,null,3], object: {a: null, b: 22, c: null} }\n	,{index: 3, array: [null,null,null], object: {a: null, b: null, c: null} }\n	,{index: 3, array: [1,2,3, "StringsAndBooleans_ignored"], object: {a: 11, b: 22, c: 33, string: "ignored"} }\n]\n`\n| set \n	# return the highest number in an array\n	MAX_ARRAY=max(array)\n	# returns the highest of all numbers of all fields\n	MAX_OBJECT=max(object)\n	# if input is a single number, returns the same number\n	MAX_NUMBER=max(index)\n	# following will return null\n	MAX_ZERO=max()\n	MAX_NULL=max(null)\n	UNSUPPORTED_A=max(true)\n	UNSUPPORTED_B=max("some_string")</code></pre>\n\n<p>Following is an example on how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=10000\n| stats by=[LIKES_TIRAMISU] \n	"max:index"=max(INDEX) 	\n	"max:value"=max(VALUE)\n| sort "max:index" reverse=true</code></pre>\n', "functions/function_median.html": `<p>This function is used to calculate median values. It supports aggregation and can be used in aggregation commands.</p>

<p>Following query uses some json example data to demonstrate the median-function:</p>
<pre><code class="language-cfwquery">| source json data=\`
[
	 {index: 0, array: [1,2,3,4,5,6,7,8,9,10]
	 		  , object: {a:11, b:22, c:33, d:44, e:55, f:66, g:77, h:88, i:99, j:111 } 
	 }
	,{index: 1, array: [10,9,8,7,6,5,4,3,2,1,null,null,null,null,null,null,null,null,null,null,null,null,null]
			  , object: {a:11, b:22, c:33, d:44, e:55, f:66, g:77, h:88, i:99, j:111, k:null, l:null,m:null,n:null,o:null,p:null,q:null,r:null,s:null,t:null,u:null } 
	 }
	,{index: 3, array: [1,2,3,4,5,6,7,8,9,10, "StringsAndBooleans_ignored"]
			  , object: {a: 11, b: 22, c: 33, string: "ignored"} 
	}
]
\`
| set 
	# returns the median for the values in the array
	'Median'=median(array)
	# returns the median, null values will be threated as zero
	'MedianNulls'=median(array, true)
	# returns the median for the values in the object fields
	'MedianObject'=median(object)
	# returns the median for the values in the object fields, null values will be handled as zero
	'MedianObjectNulls'=median(object,true)
	# if value is a single number, returns that number
	MEDIAN_NUMBER=median(index)
	# following will return null
	MEDIAN_NONE=median()
	MEDIAN_NULL=median(null)
	UNSUPPORTED_A=median(true)
	UNSUPPORTED_B=median("some_string")</code></pre>

<p>Following is an example on how to use this function in aggregation commands:</p>
<pre><code class="language-cfwquery">| source random records=10000
| stats by=[LIKES_TIRAMISU] 
	median(INDEX)
	median(VALUE)</code></pre>
`, "functions/function_message.html": '<p>The message()-function lets you add messages to the response which are part of the result and are displayed above it.\nThe initial purpose for this function was for debugging values. The return value if this function is the message itself.\nThis allows you to wrap any value in your query and get it displayed on the screen for debugging.</p>\n\n\n\n<p>Here a simple example where the message()-function is used to display the each-value:</p>\n<pre><code class="language-cfwquery">| source random\n	each = [1, 2, 3]\n	records = message(sourceEach())</code></pre>\n\n\n\n<p>With the second parameter you can specify the message type, \nwhat is useful to make distinctions if you have multiple instances of message().\nThe same message will only be printed once, so if you have two SUCCESS-messages saying "true" it will only be printed once. </p>\n<pre><code class="language-cfwquery">| paramdefaults OBJECT = {a: true}\n| source random records = 2\n| set\n	A = message( "" + VALUE / 2.5, "INFO")\n	B = message( round(sin(VALUE), 3) , "SUCCESS")\n	C = message( [1,2,3], "WARNING")\n	D = message( param(OBJECT).a , "ERROR")</code></pre>\n', "functions/function_meta.html": `<p>Use this function to get the value of a property set with the metadata command.
Provide a second parameter to change the metadata property to that value.</p>


<p>Following query creates random records and uses the meta-function to use the metadata property:</p>

<pre><code class="language-cfwquery">| metadata
	mySwitch=true
	herName='Jane'
	hisNumber=42
	yourNull=null
	theDogsArray=["throw", "the", "ball", "woof!"]
	theCatsObject={'I': 'am', 'your': 'god', 'pet': 'and worship me already so that this example stops getting utterly long!'}
| source empty records=1
| set
	LIGHTS_ON=meta(mySwitch)
	LOVELY_PERSON=meta(herName)
	THE_WINNER_IS=meta(hisNumber)
	MOTHING_HERE=meta(yourNull)
	REQUIRED_ACTION=meta(theDogsArray)
	REQUEST_FOR_OBEDIENCE=meta(theCatsObject)
	OBEDIENCE_SCORE=meta(hisNumber) + 45 * sin(45.45)
</code></pre>
	
<p>Following is a more advanced example, it changes the values of the metadata by providing a second argument to the function:</p>

<pre><code class="language-cfwquery">| metadata
	mySwitch=true
	herLastname='Wildcat'
	hisNumber=42
	yourNumber=420
| source random records=10
| keep INDEX
| set
	# changes will first apply and new value will be returned
	HER_NEW_NAME=meta(herLastname, "Battlekitty")
	#turn lights on and of
	LIGHTS_ON=meta(mySwitch, NOT meta(mySwitch))
	#increase hisNumber by 10 on every record
	SUM=meta(yourNumber) + meta(hisNumber, meta(hisNumber)+10)
	HIS_NUMBER=meta(hisNumber)
	</code></pre>
`, "functions/function_min.html": '<p>This function is used to find maximum values. It supports aggregation and can be used in aggregation commands.</p>\n\n<p>Following query uses some json example data to demonstrate the min-function:</p>\n<pre><code class="language-cfwquery">| source json data=`\n[\n	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }\n	,{index: 1, array: [1,null,3], object: {a: 11, b: 22, c: null} }\n	,{index: 2, array: [null,null,3], object: {a: null, b: 22, c: null} }\n	,{index: 3, array: [null,null,null], object: {a: null, b: null, c: null} }\n	,{index: 3, array: [1,2,3, "StringsAndBooleans_ignored"], object: {a: 11, b: 22, c: 33, string: "ignored"} }\n]\n`\n| set \n	# return the smallest number in an array\n	MIN_ARRAY=min(array)\n	# returns the smallest of all numbers of all fields\n	MIN_OBJECT=min(object)\n	# if input is a single number, returns the same number\n	MIN_NUMBER=min(index)\n	# following will return null\n	MIN_ZERO=min()\n	MIN_NULL=min(null)\n	UNSUPPORTED_A=min(true)\n	UNSUPPORTED_B=min("some_string")</code></pre>\n\n<p>Following is an example on how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=10000\n| stats by=[LIKES_TIRAMISU] \n	"min:index"=min(INDEX) 	\n	"min:value"=min(VALUE)\n| sort "min:index" reverse=true</code></pre>\n', "functions/function_now.html": `<p>Following query creates example records and does various sample operations with the now function:</p>

<pre><code class="language-cfwquery">| source random records=10
| globals format="yyyy-MM-dd'T'HH:mm:ss" # use globals or metadata to store formats and reuse them
| keep INDEX
| set
	epoch=now() # returns epoch milliseconds 
	formatted=now(globals(format)) # format while the query is executed, uses the time zone of the browser
	browserTime=now("HH:mm:ss", 0, 'm', false) # use the time zone of the browser for formatting(default)
	utcTime=now("HH:mm:ss", 0, 'm', true)      # use UTC as time zone for formatting
	LastYearEpoch=now(null, -1, 'y') # return milliseconds when format is null, offset by 1 year into the past
	LastYearFormatted=now(globals(format), -1, 'y')
	ThreeMonthsInFuture=now("yyyy-MM-dd", 3, 'M')
	Yesterday=now("yyyy-MM-dd", -1, 'd') # the day before today
	Milliseconds=now("SSS")			# placeholders for milliseconds
	DayName=now("E / EEEE")         # placeholders for day names >> "Fri / Friday"
	MonthName=now("MMM / MMMM")    # placeholders for month names >> "Nov / November"
	Timezones=now("z / Z / ZZZZ")   # placeholders for time zones >> "GMT+1 / +0100 / GMT+01:00"
| formatfield 
	LastYearEpoch=['date', "yyyy-MM-DDTHH:mm:ss"] # formatted on client-side by javascript</code></pre>
`, "functions/function_nullif.html": `<p>The coalesce-function returns the first non-null value given as it's parameters.</p>


<p>The following example creates sample records and uses the nullif-function to turn empty strings into null values:</p>
<pre><code class="language-cfwquery">| source random 
| keep LASTNAME
| set # add some more empty strings for demonstration
	LASTNAME = if(random(0,100) > 50, LASTNAME, '')
| set
	LASTNAME = nullif(LASTNAME, '')</code></pre>
`, "functions/function_nullto.html": '<p>Changes null values to another value.</p>\n\n<p>The following example creates 500 records and replaces null values:</p>\n\n<pre><code class="language-cfwquery">| source random records=999\n| set \n	SAMPLE=null\n	TO_ZERO  = nullto(SAMPLE, 0)\n	TO_EMPTY = nullto(SAMPLE, "")\n	LASTNAME = nullto(LASTNAME, "N/A")\n	LOCATION = nullto(LOCATION, "unknown")</code></pre>\n', "functions/function_object.html": '<p>The object-function is used to create an object and takes arguments alternating between fieldnames and values. \nThe function returns the value right after the first condition that evaluates to true.</p>\n\n\n<p>The following example creates a single empty record and show some example uses of the object-function:</p>\n<pre><code class="language-cfwquery">| source empty\n| set\n	test = object(\n			  "hello", "world"\n			, "boolean", true\n			, "number", 42\n			, "null", null\n			, "array", [null, 1, true, "three"]\n			, "object", {a: 1, b: 2}\n			, "object2", object("sub", "object")\n		)\n| unbox test</code></pre>\n', "functions/function_objectLookup.html": `<p>The objectLookup-function allows you to use an object as a list of key value pairs and lookup a value for keys.
This function is case-sensitive.</p>

<p>The following query creates sample records and show some uses of the objectLookup-function:</p>

<pre><code class="language-cfwquery">| meta
	list = {
		  "A": "aaa"
		, "B": "bbb"
		, "C": "ccc"
		, "1": "111"
		, true: "trueTrue"
		, "[1,2,3]": "arrayArray"
		, "{\\"x\\":\\"y\\"}": "objectObject"
	}
| source empty records = 1
| set
	testA = objectLookup(m(list), "A")		# returns "aaa"
	testB = objectLookup(m(list), "B")		# returns "bbb"
	testD = objectLookup(m(list), "D")		# returns null
	testNull = objectLookup(m(list), null)	# returns null
	testOne = objectLookup(m(list), 1)		# returns "111"
	testBool = objectLookup(m(list), true)		# returns "trueTrue"
	testArray = objectLookup(m(list), [1, 2, 3])	# returns "arrayArray"
	testObject = objectLookup(m(list), {"x": "y"} )	# returns "objectObject"</code></pre>



<p>This function is very useful in combination with the function fileJson() to load lookup values from the file manager. 
Let's say the file "myList.json" contains the following data:</p>
<pre><code class="language-cfwquery">{
	  "a": "apple"
	, "b": "berry"
	, "c": "cherry"
}</code></pre>

<p>The following query would read the file content globally as an object, and will lookup the value for key &quot;b&quot;, which is &quot;berry&quot;:</p>
<pre><code class="language-cfwquery">| globals
	myList = fileJson({"id":429,"name":"myList.json"})
| source empty
| set
	lookup = objectLookup( g(myList), "b")</code></pre>
	
	
<p>You can also do lookups of nested data. For example. the file "lookupCountries.json" contains the following data:</p>
<pre><code class="language-cfwquery">{
	  "CH": { "name": "Switzerland", "capital": "Bern" }
	, "UK": { "name": "United Kingdom", "capital": "London" }
	, "US": { "name": "United States", "capital": "Washington DC" }
}</code></pre>

<p>The following query would read the name and capital of the country from the nested object:</p>
<pre><code class="language-cfwquery">| globals
	countries = fileJson({"id":461,"name":"lookupCountries.json"})
| record # create example records
	[country]
	["CH"]
	["US"]
	["UK"]
| set
	input = g(countries)
	name = objectLookup( g(countries), country).name
	capital = objectLookup( g(countries), country).capital</code></pre>
`, "functions/function_param.html": `<p><b>Video Tutorial:&nbsp;</b> <a href="https://www.youtube.com/watch?v=3lVQxsboyrM">Youtube</a> </p>

<p>The param()-function is used to retrieve values for parameters.</p>

<p>Following query uses the param()-function to get parameter values and print them into an empty record:</p>

<pre><code class="language-cfwquery"># RECOMMENDED: set default values for all parameters to always have a value.
# This also helps in case you want to copy and paste a query
| paramdefaults 
	text="default" 
	hello="hello world"
| source empty
| set
	# returns "default" if not set, parameter value otherwise
	TEXT_VALUE = param('text') 
	# returns "hello world" if not set, parameter value otherwise
	HELLO_VALUE = param('hello') 
	# returns null if not set, as there is no default, parameter value otherwise
	BOOLEAN_VALUE = param('boolean') </code></pre>
	
<p>In case you are dealing with null and empty strings, use the second parameter to define a fallback value:</p>
<pre><code class="language-cfwquery">| paramdefaults
	testA=null
	testB=" "
| source empty
| set 
	TEST_A = param("testA", "use this because Null")
	TEST_B = param("testB", "use this because empty string")
	TEST_C = param("testC", "use this because param undefined")
	TEST_D_NULL = param("testC")</code></pre>
`, "functions/function_perc.html": `<p>This function is used to calculate percentile values. It supports aggregation and can be used in aggregation commands.</p>

<p>Following query uses some json example data to demonstrate the perc-function:</p>
<pre><code class="language-cfwquery">| source json data=\`
[
	 {index: 0, array: [1,2,3,4,5,6,7,8,9,10]
	 		  , object: {a:11, b:22, c:33, d:44, e:55, f:66, g:77, h:88, i:99, j:111 } 
	 }
	,{index: 1, array: [10,9,8,7,6,5,4,3,2,1,null,null,null,null,null,null,null,null,null,null,null,null,null]
			  , object: {a:11, b:22, c:33, d:44, e:55, f:66, g:77, h:88, i:99, j:111, k:null, l:null,m:null,n:null,o:null,p:null,q:null,r:null,s:null,t:null,u:null } 
	 }
	,{index: 3, array: [1,2,3,4,5,6,7,8,9,10, "StringsAndBooleans_ignored"]
			  , object: {a: 11, b: 22, c: 33, string: "ignored"} }
]
\`
| set 
	# returns the 50th percentile(median) for the values in the array
	'50Perc'=perc(array)
	# returns the 90th percentile for the values in the array
	'90Perc'=perc(array, 90)
	# returns the 90th percentile, null values will be threated as zero
	'90PercNulls'=perc(array, 90, true)
	# returns the 70th percentile for the values in the object fields
	'70PercObject'=perc(object, 70)
	# returns the 70th percentile for the values in the object fields, null values will be handled as zero
	'70PercObjectNulls'=perc(object, 70,true)
	# if value is a single number, returns that number
	PERCE_NUMBER=perc(index, 90)
	# following will return null
	PERC_NONE=perc()
	PERC_NULL=perc(null)
	UNSUPPORTED_A=perc(true)
	UNSUPPORTED_B=perc("some_string")</code></pre>

<p>Following is an example on how to use this function in aggregation commands:</p>
<pre><code class="language-cfwquery">| source random records=10000
| stats by=[LIKES_TIRAMISU] 
	perc(INDEX,90) 	
	perc(VALUE,70)</code></pre>
`, "functions/function_prev.html": `<p>This function returns a previous value that was passed to the function. 
This is useful for comparing current record data to previous record data.
The offset can be defined with the second parameter, so you can as well get values further back.
By default, the function returns null if there are not yet enough values. This default value can be set with the third parameter. </p>


<p>Following query uses the prev function and does various calculations:</p>
<pre><code class="language-cfwquery">| source random type=trading
| set
	PREV_CLOSE = prev(CLOSE) # get previous value
	PREV_PREV = prev(CLOSE, 2) # offset by 2, get value before previous value
	DEFAULT_ZERO = prev(CLOSE, 10, 0) # offset by 10, return 0 for the first 10 values
	
	INCREASED = (PREV_CLOSE &lt; CLOSE) # check has value increased
	
	# check has increased twice
	INCREASED_TWICE = (
				PREV_PREV &lt; PREV_CLOSE 
			AND PREV_CLOSE &lt; CLOSE
			) 
	
	# calculating is value up or down
	TREND = if( (PREV_CLOSE - CLOSE) == 0
			  , 0
			  , if( (PREV_CLOSE - CLOSE) &lt; 0, 1, -1 )
			)
			
	# Calculating time difference
	PREV_TIME = prev(TIME)
	TIME_DIFF = if(PREV_TIME == null, null, (TIME - PREV_TIME) )
	
| formatfield
	TIME_DIFF = ['duration', "ms"]
	PREV_TIME = timestamp
	TREND = ['align', "right"]
	TREND = ['threshold', 1, 0.5, 0, -0.5, -1, "bg"]</code></pre>
`, "functions/function_random.html": '<p>Following query uses the function to create random integers:</p>\n\n<pre><code class="language-cfwquery">| source empty records= 100\n| set\n  index = count()\n  percent = random()\n  fiftyToHundred = random(50)\n  zeroToMillion = random(0, 1000000)\n  ThirtyPercentNull = random(0, 100, 30)\n  A_or_B = if(random() &lt;= 50, "A", "B")\n  X_Y_Z = if(random() &lt;= 10\n  				, "X"\n  				, if(random() &lt;= 30\n  					, "Y"\n  					, "Z")\n  			)\n</code></pre>\n', "functions/function_randomColorGroup.html": '<p>Creates a random HSL CSS color string for a Group. \nThe default parameters are set to values to be able to maintain readability when using the color as a background with white text.</p>\n\n<p>Simple example that colors firstnames: </p>\n<pre><code class="language-cfwquery">| source random\n| sort FIRSTNAME\n| formatcss\n	fields = [LOCATION, FIRSTNAME]\n	style = "background-color: "+randomColorGroup(FIRSTNAME)\n			+"; color: white"</code></pre>\n\n<p>Here is a more complex example to color boxplots by a group: </p>\n<pre><code class="language-cfwquery">| globals\n	BY = ["NAME"]\n| source random type=trading seriesCount = 3 records = 10\n| formatboxplot\n	by = g(BY)\n	relative = true\n	min = "LOW"\n	low = "OPEN"\n	high = "CLOSE"\n	max = "HIGH"\n	color = randomColorGroup("NAME",50, 100, 40, 80)\n| off formatfield\n	Boxes = none\n| sort g(BY)</code></pre>\n', "functions/function_randomColorHSL.html": '<p>Creates a random HSL CSS color string. The default parameters are set to values to be able to maintain readability when using the color as a background with white text.</p>\n\n<pre><code class="language-cfwquery">| source random\n| formatcss\n	fields = [LOCATION, FIRSTNAME]\n	style = "background-color: "+randomColorHSL(50, 70, 20, 50)\n			+"; color: white"\n</code></pre>\n', "functions/function_randomfloat.html": '<p>Following query uses the function to create random float numbers:</p>\n\n<pre><code class="language-cfwquery">| source empty records= 100\n| set\n  index = count()\n  zeroToOne= randomFloat()\n  specialRange= randomFloat(0.55, 0.75)\n  zeroToThousand = randomFloat(0, 1000)\n  ThirtyPercentNull = randomFloat(50, 100, 30)\n  A_or_B = if(randomFloat() &lt;= 0.5, "A", "B")\n  X_Y_Z = if(randomFloat() &lt;= 0.1\n  				, "X"\n  				, if(randomFloat() &lt;= 0.3\n  					, "Y"\n  					, "Z")\n  			)\n</code></pre>\n', "functions/function_randomfrom.html": `<p>Following query uses the function to pick random values from an array:</p>

<pre><code class="language-cfwquery">| source empty records= 100
| set
  index = count()
  alwaysNull = randomFrom() # returns null
  char = randomFrom(["A", "B", "C"]) # returns A, B or C
  twentyPercentNull = randomFrom([true,false], 20) # returns true or false, with 20% chance to get null
  # basically you can pick anything from an array, even the values of other fields
  chaos = randomFrom(
 		[
  			42
  			, "test"
  			, true
  			, null
  			, "char:"+char
  			, "index:"+index
  			, ['a','b', 'c']
  			, {a: "AAAH!!"}
  		]
  	)</code></pre>




<p>You can as well retrieve random member names and their values from objects:</p>

<pre><code class="language-cfwquery">| source empty records= 100
| set
  index = count()
  #########################################
  # Preparing Objects
  #########################################
  object = {}
  object.percent = random()
  object.float = randomFloat()
  object.category = randomFrom(['X', 'Y', 'Z'])
  object.subobject.value = randomFrom([111, 222, 333])
  #########################################
  # Random from Object
  #########################################
  randomMember = randomFrom(object) # get a random member name from the object
  memberValue = object.[randomMember] # get the value of the random member
  memberSubValue = object.[randomMember].value # access a value of a sub object</code></pre>
`, "functions/function_record.html": '<p>Returns a copy of the current record as an object. \nThis could potentially be useful to compare to an original state before any data manipulations take place.</p>\n\n\n<p>Example usage:</p>\n<pre><code class="language-cfwquery">| source random \n| set original = record()</code></pre>\n', "functions/function_records.html": '<p>This function is used to create an array of records in aggregation function. \nThis is useful in case you want to group records and format them in a table cell.\nIn many cases this function is combined with the displayfields and chartfields command.</p>\n\n	\n<p>Following is an example on how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=20 \n| keep FIRSTNAME, LASTNAME, LIKES_TIRAMISU\n# Aggregate the records into multiple arrays\n| stats\n	by = meta(BY)\n	"All" = records( ) # makes an array of all the records\n	"Lovers" = records( (LIKES_TIRAMISU == true) ) # tiramisu lovers only \n	"Haters" = records( (LIKES_TIRAMISU == false) ) # tiramisu haters only)</code></pre>\n	\n	\n<p>Here an example how to combine it with the displayfields and chartfields command:</p>\n<pre><code class="language-cfwquery"># set metadata\n| meta \n	BY = [WAREHOUSE, ITEM]\n	HEIGHT = "50px"\n	WIDTH = "25vw"\n\n# create sample records\n| source random records=100 type=series\n\n# Add formats before aggregating\n| formatrecord\n	[(COUNT == null), "cfw-gray"] \n	[(COUNT &lt; 20), "cfw-red"] \n	[(COUNT &lt; 40), "cfw-orange"]  \n	[(COUNT &lt; 60), "cfw-yellow"] \n	[(COUNT &lt; 80), "cfw-limegreen"] \n	[true, "cfw-green"] \n# Aggregate the records into multiple array\n| stats\n	by = meta(BY)\n	"Status Bar" = records() # makes an array of the records\n	"Count Chart" = records()\n	"Price Chart" = records() \n	\n| displayfields # format one records-array as status bar\n	fields = "Status Bar" \n	as = statusbar\n	height = meta(HEIGHT)\n	width = meta(WIDTH)\n	\n| chartfields # format another records-array as a count chart\n	fields = "Count Chart" \n	by = meta(BY)\n	type = sparkarea\n	x = TIME\n	y = COUNT\n	height = meta(HEIGHT)\n	width = meta(WIDTH)\n	\n| chartfields  # format the last records-array as a price chart\n	fields = "Price Chart" \n	by = meta(BY)\n	type = sparkarea\n	x = TIME\n	y = PRICE\n	height = meta(HEIGHT)\n	width = meta(WIDTH)</code></pre>\n\n	\n<p>Following uses the records function outside of an aggregation context. This will just return a copy of the current record:</p>\n<pre><code class="language-cfwquery">| source json data=`\n[\n	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }\n	,{index: 1, array: [1,null,3], object: {a: 11, b: 22, c: null} }\n	,{index: 2, array: [null,null,3], object: {a: null, b: 22, c: null} }\n	,{index: 3, array: [null,null,null], object: {a: null, b: null, c: null} }\n	,{index: 3, array: [1,2,3, "StringsAndBooleans_ignored"], object: {a: 11, b: 22, c: 33, string: "ignored"} }\n]\n`\n| set \n	# return a copy of the current record\n	record=records()</code></pre>\n', "functions/function_replace.html": '<p>Use this function whenever you need to replace something in a string.</p>\n\n<p>Following query creates example records and does various sample replace operations:</p>\n\n<pre><code class="language-cfwquery">| source random \n| keep VALUE, FIRSTNAME, LASTNAME, LOCATION, URL, LIKES_TIRAMISU\n| set\n	# no parameters will result in null\n	DEFAULT = replace()\n	# only one parameter will return the same value\n	FIRSTNAME_A = replace(FIRSTNAME)\n	# if no replacement is provided the occurences will be removed from the string\n	LASTNAME_A = replace(LASTNAME, "son")\n	# replacement will replace all the occurences of the searched string\n	URL = replace(URL, "example", "yayalot")\n	# if more than one thing has to be replaced just use the function again\n	URL = replace(URL, "mightyperson", "royalbeing")\n	# booleans and number inputs will be treated as string\n	BOOL = replace(LIKES_TIRAMISU, "true", "maybe")\n	NUMBER = replace(VALUE, "8", "-eight-")</code></pre>\n', "functions/function_replaceFirst.html": '<p>Use this function whenever you need to replace the first occurrence of a regular expression in a string.</p>\n\n<p>Following query creates example records and uses the replaceFirst function to replace a regex in the values of LASTNAME:</p>\n\n<pre><code class="language-cfwquery">| source random \n| keep VALUE, FIRSTNAME, LASTNAME\n| set\n	REPLACE = replaceFirst(LASTNAME, "[s]", "z") # replaces first "s" with "z"	</code></pre>\n', "functions/function_replaceRegex.html": '<p>Use this function whenever you need to replace a regular expression in a string.</p>\n\n<p>Following query creates example records and does various sample replacements with regex:</p>\n\n<pre><code class="language-cfwquery">| source random \n| keep VALUE, FIRSTNAME, LASTNAME, LOCATION, URL, LIKES_TIRAMISU\n| set\n	DEFAULT = replaceRegex()					# no parameters will result in null \n	NO_REPLACE = replaceRegex(LASTNAME) 		# only one parameter will return the same value\n	REMOVE = replaceRegex(LASTNAME, "[s]*on") 	# if no replacement is provided the occurences will be removed from the string\n	REPLACE = replaceRegex(LASTNAME, "[s]*on", "ddaughter") 		# replace with ddaughter\n	URL = replaceRegex(URL, "....example.*?\\/", "test.acme.com/")	# replacement will replace all the occurences of the searched string\n	URL = replaceRegex(URL, "mightyperson", "/godlikeMortal") 		# if more than one thing has to be replaced just use the function again\n	BOOL = replaceRegex(LIKES_TIRAMISU, "true", "maybe") 			# booleans inputs will be treated as string\n	NUMBER = replaceRegex(VALUE, "8", "-eight-") 					# number inputs will be treated as string</code></pre>\n', "functions/function_round.html": `<p>Use this function to round the .</p>

<p>Following query create random records and gets the length of certain values:</p>

<pre><code class="language-cfwquery">| source random records=123 type=numbers
| keep BIG_DECIMAL
| set
	# round to integer value: '123'
	ROUND=round(BIG_DECIMAL) 
	# round to number with 2 decimal positions: '123.45'
	PRECISION_TWO=round(BIG_DECIMAL,2) 
	# round to number with 3 decimal positions_ '123.456'
	PRECISION_THREE=round(BIG_DECIMAL,3) 
	# will concat unrounded value, results in something like: "lot of decimals: 798626.18120908735465" 
	CONCAT_UNROUNDED="lot of decimals: "+BIG_DECIMAL
	# will concat rounded value, results in something like: "lot of decimals: nice and clean: 44987.2" 
	CONCAT_ROUNDED="nice and clean: "+round(BIG_DECIMAL, 1)
	</code></pre>
`, "functions/function_separators.html": '<p>This function adds separators to numbers and converts them into a formatted string representation of that number.</p>\n\n<p>Following query creates example records and uses the separators-function:</p>\n\n<pre><code class="language-cfwquery">| source random type = numbers\n| set\n	SEP = separators(THOUSANDS * random(-999, 999))\n	SEP_B = separators(FLOAT * randomFloat(-999.1, 999.1) )</code></pre>\n', "functions/function_sin.html": `<p>Use this function to get the sine value of a radians or degree value.</p>

<p>Following query creates random records and uses the sin-function:</p>

<pre><code class="language-cfwquery">| source empty records=1
| set
	RADIANS=0.872665 # radians for 50 degrees
	DEGREES=50
	SIN_RADIANS=round(sin(RADIANS),3) 
	SIN_DEGREES=round(sin(DEGREES,true),3) 
	# all following return 0
	NOTHING_RETURNS_ZERO=sin() 
	RETURNS_ZERO_AGAIN=sin(null)
	STRING_ZERO=sin('returns-0')
	BOOL_ZERO=sin(true)</code></pre>
	
<p>Just for fun lets use some math-magic to create a sine-wavey chart:</p>

<pre><code class="language-cfwquery">| source empty records=100
| meta START=now()
| set # do some math-magic to create a sine-wave
	NAME="WAVE"
	INDEX=count()+1
	TIME=timeoffset(START, INDEX, "h")
	SINE=sin(INDEX*0.3) 
	VALUE=(SINE*100)*INDEX
| chart # display as a chart
	by=[NAME]
	type=bar
	x=TIME
	y=VALUE</code></pre>
`, "functions/function_sourceEach.html": '<p>This function can be used in the source-command to retrieve the current each value.</p>\n\n<p>The following example executes the source "text" and creates a hello message to greet the beautiful ladies:</p>\n<pre><code class="language-cfwquery">| source text \n	each = ["Freya"\n		,"Hera"\n		,"Eclypsia"\n	]\n	text="Hello " + sourceEach()</code></pre>\n', "functions/function_sourceWebResponse.html": `<p>The function sourceWebResponse() can be used inside of the source 'web' command to get the last http response.
It was introduced to give a possibility to check for the end of pages when using pagination.
It will return an object containing the same data you would get if you would set the parameter 'as=http'. As of the time when this documentation was written, the following fields where available:</p>
<ul>
	<li>url</li>
	<li>status</li>
	<li>duration</li>
	<li>headers</li>
	<li>body</li>
</ul>

<p>The following loads all pages of a public test API. It uses the function sourcepage() to create the URL, and the function sourceWebResponse() to extract the next page and for the pageend-condition:</p>
<p>The response of this server contains the address of the next page, for example <code>"next":"https://rickandmortyapi.com/api/episode?page=2","prev":null</code>. On the last page, "next" is null. The function extractBounds() does then not find anything, and the pagination stops.</p>
<pre><code class="language-cfwquery">| source web
	url = "https://rickandmortyapi.com/api/episode?page="+sourcepage()
	pagination = true
	pageinitial = 1
	page = extractBounds(sourceWebResponse().body, 'page=', '","prev"') # extract next page, stop if not found(null)
	pagemax = 10
	pageend = (sourceWebResponse().status >= 400 # stop pagination if status is bad
			OR contains(sourceWebResponse().body, '"results"') == false ) # stop pagination if body does not contain the string
| unbox results replace=true # one record for every episode
| unbox results replace=true # one column for every value
| keep id, episode, name, air_date</code></pre>
`, "functions/function_sourcepage.html": '<p>This function can be used in the source-command to retrieve the current page value for pagination.</p>\n\n<p>The following example sets the various pagination parameters and uses the page-value acquired with the sourcepage()-function to execute the random source several times:</p>\n<pre><code class="language-cfwquery">| source random \n	records = sourcepage() # for demonstration, take page value as number of records\n	pagination = true # enable pagination\n	pageinitial = 1 # initial page value \n	page = sourcepage() + 1 # adjust the initial value every time\n	pageend = ( sourcepage() >= 5 ) # return true when end condition has been reached\n	pagemax = 20 # the max number of pages to fetch, prevents endless loops</code></pre>\n', "functions/function_split.html": '<p>This function splits values as a string with a regex delimiter. If there is nothing between two delimiters, an empty string will be added to the resulting array.</p>\n\n<p>Following query creates example records and does various sample split-operations:</p>\n\n<pre><code class="language-cfwquery">| source random \n| keep VALUE, LOCATION, URL, LIKES_TIRAMISU\n| set VALUE = round( VALUE * randomFloat(), 3)\n| set \n	# no parameters will result in null\n	DEFAULT = split()\n	# will return the value wrapped in an array\n	SPLIT_NONE = split(LOCATION)\n	# Split by blanks\n	SPLIT_LOC = split(LOCATION, " ")\n	# Splits by regular expression, in this case by dots "." and slashes "/"\n	SPLIT_URL = split(URL, "[./]")\n	# booleans and number inputs will be treated as string\n	BOOL = split(LIKES_TIRAMISU, "u")\n	NUMBER = split(VALUE, "[.]")</code></pre>\n', "functions/function_startsWith.html": '<p>This function checks if a string starts with a specific prefix.</p>\n\n<p>Following query creates example records and uses the startsWith function:</p>\n\n<pre><code class="language-cfwquery">| source random \n| keep VALUE, FIRSTNAME, LASTNAME\n| set\n	EVAL = startsWith(LASTNAME, "B") # matches if LASTNAME starts with "B"</code></pre>\n', "functions/function_stdev.html": `<p>This function is used to calculate standar deviations. It supports aggregation and can be used in aggregation commands.</p>

<p>Following query uses some json example data to demonstrate the stdev-function:</p>
<pre><code class="language-cfwquery">| source json data=\`
[
	 {index: 0, array: [1,2,3], object: {a: 0, b: -1, c: 3 } }
	,{index: 1, array: [1,null,3], object: {a: 11, b: 22, c: null} }
	,{index: 2, array: [null,null,3], object: {a: null, b: 22, c: null} }
	,{index: 3, array: [null,null,null], object: {a: null, b: null, c: null} }
	,{index: 3, array: [1,2,3, "StringsAndBooleans_ignored"], object: {a: 11, b: 22, c: 33, string: "ignored"} }
]
\`
| set 
	# returns the standard deviation(population) for the values in the array 
	STDEV_ARRAY=stdev(array)
	# returns the standard deviation(population) for the values in the array, nulls will be threated as zero
	STDEV_ARRAY_NULLS=stdev(array, true)
	# returns the standard deviation(population) for the values of all fields in the object, nulls will be ignored, precision of the result will be 5
	STDEV_OBJECT=stdev(object, false, 5)
	# returns the standard deviation(sample) for the values of all fields in the object, nulls will be threated as zeros, precision of the result will be 2
	STDEV_OBJECT_NULLS=stdev(object, true, 2, false)
	# if input is a single number, returns 0, as there is no deviation from a single number
	STDEV_NUMBER=stdev(index)
	# following will return null
	STDEV_ZERO=stdev()
	STDEV_NULL=stdev(null)
	UNSUPPORTED_A=stdev(true)
	UNSUPPORTED_B=stdev("some_string")</code></pre>

<p>Following is an example on how to use this function in aggregation commands:</p>
<pre><code class="language-cfwquery">| source random records=100
| set VALUE=if(random() &gt; 30, VALUE, null) # add some nulls
| stats by=[LIKES_TIRAMISU] 
	"COUNT"=count(VALUE) # just a count
	"STDEV"=stdev(VALUE) # ignore nulls, 3 decimal precision
	"STDEV2DEC"=stdev(VALUE, true, 2) # count nulls as 0, 2 decimals
	"STDEV_ZERO_DEC"=stdev(VALUE, false, 0) # ignore nulls, no decimals
	"STDEV_SAMPLE"=stdev(VALUE, false, 5, false) # ignore nulls, 5 decimals, use sample formula
	"VALUES"=array(VALUE) # array of all values
| formatfield # keep stuff aligned with decimal point
	["STDEV", "STDEV2DEC", "STDEV_ZERO_DEC"] = [ 
		  ['decimals', 3]
		, ['align', "right"] 
	] </code></pre>
`, "functions/function_subquery.html": `<p class="bg-danger" >WARNING: Subqueries can have a heavy performance impact on the application, use with caution.</p>

<p>Executes a query and returns the results as an array.
This function is useful to fetch additional data from another source for each record.</p>


<p>Following query executes a subquery to get a simulated IS_BUSY status for each person:</p>
<pre><code class="language-cfwquery">| source random records=10
| keep FIRSTNAME, LASTNAME
| set 
	# lets simulate a call to another datasource that returns a single value as the result
	BUSY_BUSY = subquery("
		| source empty
		| set IS_BUSY=randomFrom([true, false])
		| keep IS_BUSY
		") </code></pre>

<p>Above subquery()-executions will return all the results as a value(like 'true'), as there is only a single record and only one column.
This might lead to issues when you need a consistent data format. Therefore two additional parameters  doUnpack and doSimplify are provided so you can turn of this behavior:</p>
<pre><code class="language-cfwquery">| source random records=10
| keep FIRSTNAME, LASTNAME
| set 
	UTTERLY_BUSY = subquery("
		| source empty
		| set IS_BUSY=randomFrom([true, false])
		| keep IS_BUSY
		", false, false) # if only one result, do not unpack the array and do not convert object to value</code></pre>
		
	
<p>If you have multiple records in your subquery results, you can use unbox to convert them to fields of your main query:</p>
<pre><code class="language-cfwquery">| source random records=100
| keep FIRSTNAME, VALUE
| set
	DETAILS = subquery("
		| source random type=various records=50
		| distinct FRUIT, COLOR
		| keep FRUIT, COLOR
		| top "+random(1,3)+" # limit to 3
	", false, false)
| unbox DETAILS # unbox array, create additional records for every entry
| unbox DETAILS # unbox object create additional records for every object member
| remove DETAILS # remove the details field</code></pre>
`, "functions/function_substring.html": `<p>Returns a string which is a substring of the input string.</p>

<p>Following query creates example records and does various sample substring operations:</p>

<pre><code class="language-cfwquery">| source random records=999 
| keep ID,FIRSTNAME, LASTNAME
| set 
	# get first 4 characters
	FIRST_FOUR=substring(FIRSTNAME,0,4)
	# get all characters after the first 4 
	AFTER_FIRST_FOUR= substring(FIRSTNAME,4)
	# retrieve last 4 characters of a string
	LAST_FOUR=substring(LASTNAME, length(LASTNAME)-4)
	# if an index is out of bounds it will get set to max or min value
	OUT_OF_BOUNDS=substring(LASTNAME, -100, 999999)
	# if indexes are swapped result is empty string
	START_BIGGER_END=substring(LASTNAME, 10, 1)
	'ID_1stPart'=substring(ID,0,8)
	'ID_2ndPart'=substring(ID,9,13)</code></pre>
`, "functions/function_sum.html": '<p>This function is used to calculate the sum of values. It supports aggregation and can be used in aggregation commands.</p>\n\n<p>Following query uses some json example data to demonstrate the sum-function:</p>\n<pre><code class="language-cfwquery">| source json data=`\n[\n	 {index: 0, array: [1,2,3], object: {a: 0, b: 1, c: 3 } }\n	,{index: 1, array: [1,null,3], object: {a: 11, b: 22, c: null} }\n	,{index: 2, array: [null,null,3], object: {a: null, b: 22, c: null} }\n	,{index: 3, array: [null,null,null], object: {a: null, b: null, c: null} }\n	,{index: 3, array: [1,2,3, "StringsAndBooleans_ignored"], object: {a: 11, b: 22, c: 33, string: "ignored"} }\n]\n`\n| set \n	# return the sum of all numbers in an array\n	SUM_ARRAY=sum(array)\n	# returns the sum of all numbers of all fields\n	SUM_OBJECT=sum(object)\n	# if input is a single number, returns the same number\n	SUM_NUMBER=sum(index)\n	# following will return null\n	SUM_ZERO=sum()\n	SUM_NULL=sum(null)\n	UNSUPPORTED_A=sum(true)\n	UNSUPPORTED_B=sum("some_string")</code></pre>\n\n<p>Following is an example on how to use this function in aggregation commands:</p>\n<pre><code class="language-cfwquery">| source random records=100\n| stats by=[LIKES_TIRAMISU] \n	sum(INDEX) 	\n	sum(VALUE) 	\n| sort "sum(INDEX)"</code></pre>\n', "functions/function_sumif.html": '<p>This function is used to calculate the sum of values based on conditions. It is only supported for aggregation commands.</p>\n\n<p>Following query uses some json example data to demonstrate the sumif-function:</p>\n<pre><code class="language-cfwquery">| source random records=1000\n| stats by=[LIKES_TIRAMISU] \n	SUM_SMALL = sumif(VALUE, (VALUE &lt; 50) ) # add to sum if VALUE &lt; 50\n	SUM_BIG = sumif(VALUE, (VALUE >= 50) )  # add to sum if VALUE >= 50	\n	SUM_GIRL_WITH_GOOD_TASTE = 				# add to sum based on multiple conditions\n		sumif(VALUE, \n			(\n				FIRSTNAME == "Aurora" \n				AND LIKES_TIRAMISU \n			) \n		) 	\n	TOTAL = sumif(VALUE) # sums all values\n	TOTAL_AGAIN = sumif(VALUE, true) # sums all values\n	ZERO = sumif() # results in 0 as nothing is specified\n	ZERO_AGAIN = sumif(VALUE, false)  # results in 0 as condition always false\n| sort LIKES_TIRAMISU reverse=true</code></pre>\n\n<p>When this function is used outside of an aggregation command, it always returns null:</p>\n<pre><code class="language-cfwquery">| source random records=10\n| set\n	# all return null as not supported\n	NULL_A = sumif(VALUE, (VALUE > 50) ) \n	NULL_B = sumif(VALUE) \n	NULL_C = sumif()</code></pre>\n', "functions/function_tan.html": `<p>Use this function to get the tangent value of a radians or degree value.</p>

<p>Following query creates random records and uses the tan-function:</p>

<pre><code class="language-cfwquery">| source empty records=1
| set
	RADIANS=0.872665 # radians for 50 degress
	DEGREES=50
	TAN_RADIANS=round(tan(RADIANS),3) 
	TAN_DEGREES=round(tan(DEGREES,true),3) 
	# all following return 0
	NOTHING_RETURNS_ZERO=tan() 
	RETURNS_ZERO_AGAIN=tan(null)
	STRING_ZERO=tan('returns-0')
	BOOL_ZERO=tan(true)</code></pre>
	
<p>Just for fun lets use some math-magic to create a tan-wavey chart:</p>

<pre><code class="language-cfwquery">| source empty records=100
| meta START=now()
| set # do some math-magic to create a sine-wave
	NAME="WAVE"
	INDEX=count()+1
	TIME=timeoffset(START, INDEX, "h")
	TANGENT=tan(INDEX*0.1) 
	VALUE=(TANGENT*100*INDEX
| chart # display as a chart
	by=[NAME]
	type=bar
	x=TIME
	y=VALUE</code></pre>
`, "functions/function_timeOffset.html": `<p>Following query uses the function to do various offsets of time:</p>

<pre><code class="language-cfwquery">| source empty
| set
	now =timeoffset() # returns epoch milliseconds of present time 
	oneYear = timeoffset(null, 1, 'y') #takes current time and offsets it by +1 year
	oneMonth = timeoffset(now(),  -1, 'M') #takes current time and and offsets it by -1 month
	oneDay = timeoffset(latest(),  -1, 'd') #takes latest time and and offsets it by -1 day
	oneHour = timeoffset(latest(), -1, 'h') #takes latest time and and offsets it by -1 hour
	oneMinute = timeoffset(latest(), -1, 'm') #takes latest time and and offsets it by -1 minute
	oneSecond = timeoffset(latest(), -1, 's') #takes latest time and and offsets it by -1 second
	fiftyMillis = timeoffset(latest(), -50, 'ms') #takes latest time and and offsets it by -50 millisecond
| formatfield
	# just some formatters
	[now] = ['timestamp', "yyyy-MM-DD HH:mm:ss"]
	[oneYear, oneMonth, oneDay] = ['date']
	[oneHour, oneMinute, oneSecond, fiftyMillis] = ['timestamp', "HH:mm:ss.SSS"]</code></pre>
`, "functions/function_timeformat.html": `<p>Following query creates example records and does various sample operations with the earliest function:</p>

<pre><code class="language-cfwquery">| source empty records=10
| globals 
	epochMillis=1693829701889 # 2023-09-04T12:15:01 UTC
	format="yyyy-MM-dd'T'HH:mm:ss" # use globals or metadata to store formats and reuse them
	
| set
	formatted=timeformat(globals(format), globals(epochMillis) ) # format while the query is executed, uses the time zone of the browser
	yearDayMonth=timeformat("yyyy-MM-dd", globals(epochMillis))
	browserTime=timeformat("HH:mm:ss", globals(epochMillis), false) # use the time zone of the browser for formatting(default)
	utcTime=timeformat("HH:mm:ss", globals(epochMillis), true)      # use UTC as time zone for formatting
	millis=timeformat("SSS", globals(epochMillis))		 # placeholder for milliseconds
	DayName=timeformat("E / EEEE", globals(epochMillis))         # placeholders for day names >> "Mon / Monday"
	MonthName=timeformat("MMM / MMMM", globals(epochMillis))     # placeholders for month names >> "Sep / September"
	Timezones=timeformat("z / Z / ZZZZ", globals(epochMillis))   # placeholders for time zones >> "GMT+2 / +0200 / GMT+02:00"
	# all following return null
	epochNoParams=timeformat() 
	epochFormatOnly=timeformat("yyyy-MM-dd")
	epochFormatNull=timeformat(null, globals(epochMillis)) 
	epochTimeNull=timeformat("yyyy-MM-dd", null) </code></pre>
`, "functions/function_timeframeDuration.html": `<p>This function returns the duration of the selected timeframe. T
This function was introduced as some API calls are easier created by providing an offset in the size of the duration, 
instead of making an offset of the whole timeframe used by the query and making a second call.
</p>

<p>Following query uses the function to get the duration in various time units:</p>

<pre><code class="language-cfwquery">| source empty
| set
	seconds = timeframeDuration('s') + "s"
	minutes = timeframeDuration('m') + "m"
	hours = timeframeDuration('h') + "h"</code></pre>

<p>This function ignores fractions and always returns integer values that are rounded down. 
If after rounding the value is 0, the function will return 1 to at least have a duration.
If you select a time unit that is far bigger than your selected timeframe, this might lead to unwanted behaviour.
For example, if you select a timeframe with a duration of 1 hour, and you request a duration in years, the function will return 1 year:
</p>
<pre><code class="language-cfwquery">| source empty
| set
	# will result in "1y"
	years= timeframeDuration('y') + "y"</code></pre>
`, "functions/function_timeframeMax.html": `<p>This function is used to limit the maximum allowed timeframe the query can run with.
This function used to limit the impact of expensive queries.
</p>

<p>Following query uses the function to set the max duration to 1 hour:</p>

<pre><code class="language-cfwquery">| execute timeframeMax(1, 'h')
| source random records = 10</code></pre>
`, "functions/function_timeframeOffset.html": `<p>This function manipulates the selected earliest and later time. 
It's main use is to select a second timeframe based on the current timeframe to get data for comparison purposes:</p>

<p>Following query uses the function to offset the timeframe for a second query:</p>

<pre><code class="language-cfwquery">| globals multidisplay=2
| source random records = 10
| keep TIME
;
# offset the selected timeframe earliest/latest into the past one time
# e.g. if the selected timeframe is 2 days, will shift the previous two days
| execute timeframeOffset(-1) 
| source random records = 10
| keep TIME</code></pre>


<p>You can use further offset parameters to specify the amounts to offset the timeframe.
Following will offset the timeframe by one day:</p>

<pre><code class="language-cfwquery">| globals multidisplay=2
| source random records = 10
| keep TIME
;
# offset earliest/latest by one day, alternatively you can use earliestSet() or latestSet()
| execute timeframeOffset(0,-1,'d') 
| source random records = 10
| keep TIME</code></pre>

<p>Here a slightly more advanced example using metadata as a parameter and the mimic command to execute the same query with different timeframes:</p>
<pre><code class="language-cfwquery">| globals multidisplay=2
| metadata shiftBy=0
| execute timeframeOffset(meta(shiftBy))
| source random records=10000
| keep FIRSTNAME, VALUE, TIME		
| stats	by=FIRSTNAME			
		COUNT=count(VALUE)
		VALUE=avg(VALUE)
		TIME=first(TIME)
; 
| metadata shiftBy=-1
| mimic	</code></pre>
`, "functions/function_timeparse.html": `<p>Following query uses the function to execute various parsing actions:</p>

<pre><code class="language-cfwquery">source empty records=100
| metadata name="Test"
| set
	A=timeparse("yyyy-MM-dd HH:mm:ss", "2023-04-20 18:50:52") # returns  epoch milliseconds
	B=timeparse("yyyy/dd/MM", "2023/20/04") # 
	C=timeparse("HH:mm:ss.SSS", "05:22:44.567") # will return milliseconds for time
	CF=C # will be formatted based on client time zone, e.g:  06:22:44
	CDuration=C
	D=timeparse("yyyy-MM-dd HH:mm:ssZ", "2023-04-20 18:50:52+0500") # parsed as UTC with offset +0500
	EVariable = randomFrom(["05:22:44 2024-04-14", "2002-02-22", "11:09:02"]) # create variable example with variable format
	E=timeparse("yyyy-MM-dd", EVariable) # returns false if not parsable
	EE=if(E == false, timeparse("HH:mm:ss yyyy-MM-dd", EVariable), E) # example retry with differnt format, you can assign to "E" instead of "EE" to overwrite

| formatfield # formatting 
	[A, D] = ['timestamp', "yyyy-MM-DD HH:mm:ss"]
	[B, EE] = ['date', "YYYY-MM-DD"]
	C = ['timestamp', "HH:mm:ss"] 
	CDuration = ['duration', "ms"]</code></pre>
`, "functions/function_timeround.html": `<p>Following query uses the function to round the time in various ways:</p>

<pre><code class="language-cfwquery">| execute earliestSet(now, -1, 'y')
| source random records=42
| keep TIME
| set
	ONE_MIN = timeround(TIME)
	FIVE_MIN = timeround(TIME, 5, 'm')
	TWO_HOURS = timeround(TIME, 2, 'h')
	SEVEN_DAYS = timeround(TIME, 7, 'd')
	ZE_MONTH = timeround(TIME, 1, 'M')
| formatfield
	[ONE_MIN, FIVE_MIN, TWO_HOURS, SEVEN_DAYS, ZE_MONTH ] = 
			['timestamp', "yyyy-MM-DD HH:mm:ss"]</code></pre>
`, "functions/function_timetruncate.html": '<p>Following query uses the function to demonstrate the time truncation:</p>\n\n<pre><code class="language-cfwquery">| source empty records=10\n| metadata name="Test"\n| set\n	TIME = 1682016652888  # millis for 2023-04-20 18:50:52.888 UTC\n	SEC = timetruncate(TIME, "s") # millis for 2023-04-20 18:50:52.000 UTC\n	MIN = timetruncate(TIME, "m") # millis for 2023-04-20 18:50:00.000 UTC\n	HOUR= timetruncate(TIME, "h") # millis for 2023-04-20 18:00:00.000 UTC\n	DAY = timetruncate(TIME, "d") # millis for 2023-04-20 00:00:00.000 UTC\n	MONTH = timetruncate(TIME, "M") # millis for 2023-03-31 00:00:00 UTC\n	YEAR = timetruncate(TIME, "y") # millis for 2022-12-31 00:00:00 UTC\n| set # using timeformat with useUTC = true to show UTC\n	TIME = timeformat("yyyy-MM-dd HH:mm:ss.SSS", TIME, true)\n	SEC = timeformat("yyyy-MM-dd HH:mm:ss.SSS", SEC, true)\n	MIN = timeformat("yyyy-MM-dd HH:mm:ss", MIN, true)\n	HOUR= timeformat("yyyy-MM-dd HH:mm", HOUR, true)\n	DAY = timeformat("yyyy-MM-dd HH:mm", DAY, true)\n	MONTH = timeformat("yyyy-MM-dd HH:mm", MONTH, true)\n	YEAR = timeformat("yyyy-MM-dd HH:mm", YEAR, true)</code></pre>\n', "functions/function_tojson.html": `<p>Converts a string value, which is a json object or array, into an object. This is needed if the value should be unboxed.</p>

<p>Following code will create example values and converts them into objects, then unboxes them:</p>

<pre><code class="language-cfwquery">| source empty records=44
| set 
	# add your own Values
	MESSAGE='{index: '+count()+', message:"Hello World"}'
	ARRAY='[1,2,3, "a", "b", "c", true, false]'
	OBJECT_MESSAGE=tojson(MESSAGE)
	OBJECT_ARRAY=tojson(ARRAY)
| unbox OBJECT_MESSAGE, OBJECT_ARRAY</code></pre>
`, "functions/function_trim.html": '<p>This function allows you to trim away those whitespaces from the start and end of a string.</p>\n\n<p>Following code will create random series data and trims white spaces that were added for no reason but having something to demonstrate:</p>\n\n<pre><code class="language-cfwquery">| source random records=100 type=series\n| set \n	# create string with leading and trailing white spaces\n	WHITESPACES="   "+WAREHOUSE+" "+ITEM+"   "\n	# make spaces visible with encode\n	ENCODED=encode(WHITESPACES)\n	# use trim to remove them\n	TRIMMED=encode( trim(WHITESPACES) )</code></pre>\n', "functions/function_type.html": '<p>Returns the type of a value. This is especially useful to validate if a value is an actual object or an object array. \nJSON strings can be converted into objects and arrays using the tojson()-function.</p>\n\n<p>Following code will return the types for the given values:</p>\n\n<pre><code class="language-cfwquery">| source empty records=44\n| set \n	NULLS_A=type()\n	NULLS_B=type(null)\n	BOOLEAN=type(true)\n	NUMBER=type(222)\n	STRING=type("string")\n	ARRAY=type([1,3,"bla", false])\n	OBJECT=type({number: 1, text: "bla", bool: true })</code></pre>\n', "functions/function_uppercase.html": '<p>This function allows you to turn a string into an upper case string.</p>\n\n<p>Following code will create random data and uses the uppercase function:</p>\n\n<pre><code class="language-cfwquery">| source random records=100 \n| set \n	LASTNAME = uppercase(LASTNAME)</code></pre>\n', "functions/function_userdata.html": `<p>Following query uses the function to demonstrate it's usage:</p>

<pre><code class="language-cfwquery">| source empty
| set
	currentuser = userdata() # return an object with data of current user
	byUsername = userdata("admin") # return data by username
	byEmail = userdata("admin@emp.ch") # return data by email
	unknown = userdata("userDoesNotExist") # returns an object with null values
	username = userdata().username # directly get the username
	id = userdata().id # directly get the username
	firstname= userdata().firstname # directly get the username
	lastname= userdata().lastname # directly get the username
	email = userdata().email # directly get the username</code></pre>



<h2>JavaScript: Providing the Data</h2>
<p>A browser does not know who the user of the website is. The website has to provide it with the hook <code>user</code>.
Without this hook, the result contains an error message.</p>
<pre><code class="language-javascript">CFWQuery.setHooks({
	// usernameOrMail is null for the current user. Return null if the user does not exist
	user: usernameOrMail =&gt; ({ id: 42, username: "aurora", firstname: "Aurora", lastname: "Testonia", email: "aurora@example.com", status: "Active" })
});</code></pre>
`, "functions/function_value.html": '<p>The value function is used in the rare cases where you are unable to retrieve a value for a fieldname.\nThe opposite of this function is the literal()-function.</p>\n\n<pre><code class="language-cfwquery">| source random\n| set # one of the rare known cases where you cannot use a fieldname is in array expressions\n	array = []\n	array[value(INDEX)] = FIRSTNAME </code></pre>\n' };

// src/manual/CFWQueryManual.js
var CFWQueryManual = class _CFWQueryManual {
  static {
    __name(this, "CFWQueryManual");
  }
  /******************************************************************************************************
   * Returns all pages in the order of the manual: [ { type, name, title } ]. Aliases of commands have their
   * own page, which only contains a link to the page of the command.
   ******************************************************************************************************/
  static getPages() {
    const result = [];
    for (const [path, html] of Object.entries(virtual_manual_pages_default)) {
      if (!path.startsWith("general/")) {
        continue;
      }
      const title = html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1] ?? path;
      result.push({ type: "GENERAL", name: path.substring("general/".length), title });
    }
    for (const name of CFWQueryRegistry.getSourceList().keySet()) {
      result.push({ type: "SOURCE", name, title: name });
    }
    for (const name of CFWQueryRegistry.getCommandList().keySet()) {
      result.push({ type: "COMMAND", name, title: name });
    }
    for (const name of CFWQueryRegistry.getFunctionList().keySet()) {
      result.push({ type: "FUNCTION", name, title: name + "()" });
    }
    return result;
  }
  /******************************************************************************************************
   * Returns the name of the page in lower case, for an alias the name of the command.
   ******************************************************************************************************/
  static resolveAlias(type, name) {
    name = String(name).trim().toLowerCase();
    if (type !== "COMMAND" || !CFWQueryRegistry.commandExists(name)) {
      return name;
    }
    return CFWQueryRegistry.createCommandInstance(new CFWInternalQuery(), name).getUniqueName().toLowerCase();
  }
  /******************************************************************************************************
   * Returns the page as HTML, or null if it does not exist.
   ******************************************************************************************************/
  static getPageHTML(type, name) {
    const escape = CFWSecurity.escapeHTMLEntities;
    name = String(name).trim().toLowerCase();
    switch (String(type).toUpperCase()) {
      case "GENERAL":
        return virtual_manual_pages_default["general/" + name] ?? null;
      case "SOURCE": {
        if (!CFWQueryRegistry.sourceExists(name)) {
          return null;
        }
        const source = CFWQueryRegistry.createSourceInstance(new CFWInternalQuery(), name);
        return "<h1>Source: " + escape(source.uniqueName()) + "</h1><p>" + source.descriptionShort() + "</p><h2>Parameters</h2>" + source.getParameterListHTML() + "<h2>Time Handling</h2><p>" + source.descriptionTime() + "</p><h2>Usage</h2>" + source.descriptionHTML();
      }
      case "COMMAND": {
        if (!CFWQueryRegistry.commandExists(name)) {
          return null;
        }
        const command = CFWQueryRegistry.createCommandInstance(new CFWInternalQuery(), name);
        const mainName = command.getUniqueName().toLowerCase();
        if (name !== mainName) {
          return "<h1>Command: " + escape(name) + '</h1><p>This is an alias for the command <a href="#" data-manual-type="COMMAND" data-manual-name="' + escape(mainName) + '">' + escape(command.getUniqueName()) + "</a>.</p>";
        }
        const names = [...command.uniqueNameAndAliases()];
        return "<h1>Command: " + escape(command.getUniqueName()) + "</h1><p>" + command.descriptionShort() + "</p>" + (names.length > 1 ? "<p><b>Aliases:&nbsp;</b>" + names.slice(1).map(escape).join(", ") + "</p>" : "") + '<h2>Syntax</h2><pre><code class="language-cfwquery syntax">' + escape(command.descriptionSyntax()) + "</code></pre>" + (command.descriptionSyntaxDetailsHTML() ?? "") + "<h2>Usage</h2>" + command.descriptionHTML();
      }
      case "FUNCTION": {
        if (!CFWQueryRegistry.functionExists(name)) {
          return null;
        }
        const func = CFWQueryRegistry.createFunctionInstance(new CFWQueryContext(), name);
        return "<h1>Function: " + escape(func.uniqueName()) + "()</h1><p>" + func.descriptionShort() + '</p><h2>Syntax</h2><pre><code class="language-cfwquery syntax">' + escape(func.descriptionSyntax()) + "</code></pre>" + (func.descriptionSyntaxDetailsHTML() ?? "") + "<h2>Usage</h2>" + func.descriptionHTML();
      }
      default:
        return null;
    }
  }
  /******************************************************************************************************
   * Creates the element with a page.
   *
   * @param onTry (optional) function(query): shows a button "Try it" for every example
   * @param onOpen (optional) function(type, name): opens another page, called for links between the pages. The
   *        default is to show it in a window
   ******************************************************************************************************/
  static createPage(type, name, onTry = null, onOpen = (otherType, otherName) => _CFWQueryManual.openPage(otherType, otherName, onTry)) {
    const html = _CFWQueryManual.getPageHTML(type, name);
    const page = $("<div>").addClass("cfwq-manual-page");
    if (html === null) {
      return page.append(RenderUtils.createMessage("WARNING", "There is no manual page for '" + name + "'."));
    }
    page.append(HTMLSanitizer.toFragment(html));
    page.on("click", "a[data-manual-type]", (event) => {
      event.preventDefault();
      onOpen(event.currentTarget.dataset.manualType, event.currentTarget.dataset.manualName);
    });
    page.find("code.language-cfwquery").each((index, code) => {
      const query = code.textContent.trim();
      CFWQueryMode.highlight(code, query, Libraries.get("CodeMirror"));
      $(code).closest("pre").addClass("cm-s-" + CFWQueryMode.THEME);
      if (onTry !== null && !code.classList.contains("syntax") && _CFWQueryManual.isQuery(query)) {
        $(code).parent().after(RenderUtils.createButton("Try it", () => onTry(query)).addClass("cfwq-try"));
      }
    });
    return page;
  }
  /******************************************************************************************************
   * Returns true if the text can be executed. Some examples only show data, results or a part of a query.
   * A query starts with a pipe or with a command after its comments. It does not need the command source,
   * records can also be created with others like "record" or "stored".
   ******************************************************************************************************/
  static isQuery(text) {
    const query = text.replace(/^(?:\s|#[^\n]*|\/\*[\s\S]*?\*\/)+/, "");
    return query.startsWith("|") || CFWQueryRegistry.commandExists(/^\w*/.exec(query)[0].toLowerCase());
  }
  /******************************************************************************************************
   * Shows the whole manual in a window, see render(). The window is closed when an example is tried.
   *
   * @param type (optional) type of the page to start with, the default is the first page
   * @param name (optional) name of the page to start with
   * @return function that closes the window
   ******************************************************************************************************/
  static openPage(type = null, name = null, onTry = null) {
    const container = $("<div>").addClass("cfwq-manual-window");
    const close = Overlays.showModal("Manual", container);
    _CFWQueryManual.render(container[0], onTry === null ? null : (query) => {
      close();
      onTry(query);
    }, type, name);
    return close;
  }
  /******************************************************************************************************
   * Creates the element with the results of a search.
   *
   * @param results as returned by ManualSearch.search()
   * @param getPath function(page) that returns the text shown below the title
   * @param onOpen function(page) that is called when a title is clicked
   ******************************************************************************************************/
  static createSearchResults(results, getPath, onOpen) {
    const element = $("<div>").addClass("cfwq-manual-page").append($("<h1>").text("Search: " + results.length + (results.length === 1 ? " Result" : " Results")));
    for (const { page, snippet } of results) {
      const link = $("<a>").attr("href", "#").text(page.title).on("click", (event) => {
        event.preventDefault();
        onOpen(page);
      });
      element.append($("<div>").addClass("cfwq-manual-result").append(
        $("<h3>").append(link),
        $("<div>").addClass("cfwq-muted").append($("<b>").text("Path: "), document.createTextNode(getPath(page))),
        $("<p>").append(snippet.map(({ text, isHit }) => isHit ? $("<mark>").text(text) : document.createTextNode(text)))
      ));
    }
    return element;
  }
  /******************************************************************************************************
   * Shows the whole manual with a list of all pages and two fields:
   *   - Search Manual: searches in the content of the pages and shows the results instead of a page
   *   - Filter Menu: only shows the pages in the list which have the text in their title
   *
   * As long as the manual is visible, the address of the browser is a link to the page, see ManualLink.
   *
   * @param onTry (optional) function(query): shows a button "Try it" for every example
   * @param startType (optional) "GENERAL", "SOURCE", "COMMAND" or "FUNCTION", the default is the first page
   * @param startName (optional) name of the page to start with, like "sort"
   ******************************************************************************************************/
  static render(element, onTry = null, startType = null, startName = null) {
    RenderUtils.clear($(element));
    const list = $("<nav>").attr("aria-label", "Pages of the manual");
    const content = $("<div>").addClass("cfwq-manual-content");
    const search = $("<input>").attr({ type: "search", placeholder: "Search Manual...", "aria-label": "Search Manual", title: "Searches in the content of all pages, press Enter to start" });
    const filter = $("<input>").attr({ type: "search", placeholder: "Filter Menu...", "aria-label": "Filter Menu", title: "Filters the titles in the list" });
    const manual = RenderUtils.createRoot().addClass("cfwq-manual").append($("<div>").addClass("cfwq-manual-list").append(search, filter, list), content);
    const link = new ManualLink(manual[0]);
    const labels = { GENERAL: "General", SOURCE: "Sources", COMMAND: "Commands", FUNCTION: "Functions" };
    const allPages = _CFWQueryManual.getPages();
    const groups = [];
    const findPage = /* @__PURE__ */ __name((type, name) => {
      const mainType = String(type).toUpperCase();
      const mainName = _CFWQueryManual.resolveAlias(mainType, name);
      return allPages.find((other) => other.type === mainType && [mainName, mainName + ".html"].includes(other.name.toLowerCase()));
    }, "findPage");
    const showByName = /* @__PURE__ */ __name((type, name) => {
      const page = findPage(type, name);
      if (page !== void 0) {
        show(page);
      }
    }, "showByName");
    const show = /* @__PURE__ */ __name((page) => {
      content.empty().append(_CFWQueryManual.createPage(page.type, page.name, onTry, showByName)).scrollTop(0);
      for (const other of allPages) {
        other.button.attr("aria-current", other === page ? "page" : null);
      }
      link.setPage(page);
      const box = list[0].getBoundingClientRect();
      const { top, bottom } = page.button[0].getBoundingClientRect();
      if (top < box.top || bottom > box.bottom) {
        list.scrollTop(list.scrollTop() + top - box.top - box.height / 2);
      }
    }, "show");
    for (const [type, label] of Object.entries(labels)) {
      const pagesOfType = allPages.filter((page) => page.type === type);
      const group = $("<div>").append($("<h4>").text(label));
      for (const page of pagesOfType) {
        page.button = $("<button>").attr("type", "button").text(page.title).on("click", () => show(page));
        group.append(page.button);
      }
      groups.push({ group, pagesOfType });
      list.append(group);
    }
    const manualSearch = new ManualSearch(allPages, (page) => _CFWQueryManual.getPageHTML(page.type, page.name));
    search.on("keydown", (event) => {
      if (event.key !== "Enter") {
        return;
      }
      event.preventDefault();
      const query = String(search.val()).trim();
      if (query === "") {
        return;
      }
      const results = manualSearch.search(query);
      content.empty().append(_CFWQueryManual.createSearchResults(results, (page) => labels[page.type] + " >> " + page.title, show)).scrollTop(0);
      for (const page of allPages) {
        page.button.attr("aria-current", null);
      }
      link.setPage(null);
    });
    filter.on("input", () => {
      const parts = String(filter.val()).trim().split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
      const regex = new RegExp(parts.join(".*"), "i");
      for (const { group, pagesOfType } of groups) {
        let count = 0;
        for (const page of pagesOfType) {
          const isVisible = regex.test(page.title);
          page.button.toggle(isVisible);
          if (isVisible) {
            count++;
          }
        }
        group.toggle(count > 0);
      }
    });
    $(element).append(manual);
    const startPage = startName === null ? allPages[0] : findPage(startType, startName);
    if (startPage !== void 0) {
      show(startPage);
    } else {
      content.append(_CFWQueryManual.createPage(startType, startName));
    }
  }
};

// src/manual/ManualPages.js
function registerManualPages() {
  for (const [path, content] of Object.entries(virtual_manual_pages_default)) {
    const [folder, filename] = path.includes("/") ? path.split("/") : ["", path];
    CFWFiles.addPackageResource(FeatureQuery.PACKAGE_MANUAL + (folder === "" ? "" : "." + folder), filename, content);
    if (/^(source_web|function_sourceWebResponse)\.html$/.test(filename)) {
      CFWFiles.addPackageResource(FeatureWebExtensions.PACKAGE_RESOURCES, filename, content);
    }
  }
}
__name(registerManualPages, "registerManualPages");

// src/manual/index.js
registerManualPages();
ManualAccess.manual = CFWQueryManual;
ManualLink.openRequestedPage();
CFWQuery.CFWQueryManual = CFWQueryManual;
return core;
});
