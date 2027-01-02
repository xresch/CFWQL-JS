# CFWQuery in JavaScript

The query language of the Core Framework (CFWQL) in pure JavaScript. Queries are executed completely in the browser, without a server.

```js
let result = new CFWQuery("| source text data = 'This is my text' | display as=table").execute();
```

## Features of the Query Language

A query reads data from a source, and passes the records from one command to the next one. Commands are separated with `|`:

```
| source json data='[
	  {"PRODUCT": "Table", "PRICE": 120, "SOLD": 3}
	, {"PRODUCT": "Chair", "PRICE": 45, "SOLD": 8}
	, {"PRODUCT": "Chair", "PRICE": 50, "SOLD": 2}
	, {"PRODUCT": "Pen", "PRICE": 2, "SOLD": 30}
]'
| filter PRICE >= 10                  # only keep some of the records
| set REVENUE = PRICE * SOLD          # calculate a new field
| stats by=PRODUCT                    # one record for every product
	ORDERS = count(PRODUCT)
	REVENUE = sum(REVENUE)
| sort REVENUE reverse=true
| formatfield REVENUE=['postfix', " $"]
| display as=table                    # or: chart type=bar x=PRODUCT y=REVENUE
```

| PRODUCT | ORDERS | REVENUE |
|---|---|---|
| Chair | 2 | 460 $ |
| Table | 1 | 360 $ |

### What You Can Do with It

| Feature | Description | Commands |
|---|---|---|
| **Read data** | Data of your website, web servers, CSV, JSON, XML, HTML and text. Multiple sources can be combined in one query. Random data for tests | `source`, `record`, `parsecsv` |
| **Filter and sort** | Conditions with AND, OR, NOT, functions and regular expressions. Remove duplicates, take the first, last or highest records | `filter`, `sort`, `distinct`, `top`, `tail`, `skip`, `topn` |
| **Change fields** | Calculate, rename, reorder, hide and remove fields, replace missing values | `set`, `keep`, `remove`, `rename`, `move`, `hide`, `unhide`, `nullto`, `forwardfill` |
| **Statistics** | Group records and calculate count, sum, average, median, percentiles, standard deviation, correlation and more. Pivot tables and ranges of values | `stats`, `aggregate`, `statsmatrix`, `crates`, `percentiles` |
| **Analyze time series** | Moving averages and differences, outliers, points where the level changes, trend and seasonality, scores | `movavg`, `movdiff`, `movstdev`, `movoutlier`, `outlier`, `changepoint`, `decompose`, `index`, `score` |
| **Analyze prices** | Relative strength index, Bollinger bands, parabolic SAR | `rsi`, `bollbands`, `psar` |
| **Objects and arrays** | Read and change values inside of them, convert them to rows or columns | `set`, `unbox`, `maparrays` |
| **Multiple results** | Compare, join, combine and copy the results of multiple queries | `resultcompare`, `resultjoin`, `resultconcat`, `resultcopy`, `resultremove` |
| **Reuse queries** | Repeat the commands of another query, insert stored queries, use parameters with default values | `mimic`, `stored`, `paramdefaults`, `globals`, `metadata` |
| **Conditions** | Execute commands only for some of the records | `if`, `else`, `end` |
| **Display results** | Tables, panels, cards, tiles, status maps, CSV, JSON, XML and more, also inside of a single field | `display`, `displayfields` |
| **Charts** | Line, area, bar, scatter, pie, doughnut, radar, polar, Gantt and sparklines, also inside of a single field | `chart`, `chartfields` |
| **Format values** | Colors by thresholds or conditions, dates, durations, units, links, box plots, buttons that execute a query | `formatfield`, `formatrecord`, `formatcss`, `formatlink`, `formatboxplot`, `formatquery` |
| **Show messages** | Inform the user about problems in the data | `message` |

### Functions

Functions can be used wherever a command accepts a value, for example `| set NAME = uppercase(trim(NAME))`:

| Topic | Examples |
|---|---|
| **Statistics** | `count()`, `countif()`, `sum()`, `avg()`, `min()`, `max()`, `median()`, `perc()`, `stdev()`, `corr()` |
| **Numbers** | `round()`, `ceil()`, `floor()`, `abs()`, `random()` |
| **Text** | `contains()`, `replace()`, `substring()`, `split()`, `extract()` with regular expressions, `extractBounds()`, `encodeBase64()` |
| **Time** | `now()`, `earliest()`, `latest()`, `timeformat()`, `timeparse()`, `timeoffset()`, `timetruncate()`, `interval()` |
| **Conditions** | `if()`, `case()`, `coalesce()`, `nullif()`, `isNull()`, `isNumber()` |
| **Objects and arrays** | `object()`, `array()`, `arrayAdd()`, `arrayLookup()`, `objectLookup()`, `length()`, `tojson()` |
| **Other records and queries** | `prev()` for the previous value, `subquery()` for the result of another query, `param()` for a parameter |

### Syntax

| Element | Syntax |
|---|---|
| **Calculate** | `+`, `-`, `*`, `/`, `%` (modulo), `^` (power), and round brackets. Text is joined with `+` |
| **Compare** | `==`, `!=`, `<`, `<=`, `>`, `>=`, and `~=` for regular expressions |
| **Combine conditions** | `AND`, `OR`, `NOT` |
| **Text** | In single quotes, double quotes or backticks, can have multiple lines |
| **Names of fields** | Without quotes, for example `PRICE`. Values of objects with a dot: `ADDRESS.CITY` |
| **Arrays and objects** | `[1, 2, 3]` and `{name: "Juno", value: 29}` |
| **Multiple queries** | Separated with `;`. Every query has its own result |
| **Comments** | `#` until the end of the line, or `/* ... */`. Write `off` in front of a command to turn it off |

All sources, commands and functions are described in the manual, with examples. Open `index.html` and click on "Manual", or see the [manual online](https://xresch.github.io/CFWQL-JS/). The examples in `index.html` show most of the features.


## About this Project

- Load one single file with everything, or only the files you need, see [Files in the Folder dist](#files-in-the-folder-dist).
- The sources `csv`, `direct`, `empty`, `json`, `random`, `text` and `web`, and all commands and functions of the Java version.
- External libraries are loaded from a CDN, or are already included if you use the single file.

| Folder or file | Content |
|---|---|
| `dist` | The files for your website |
| `index.html` | Example page with editor, API examples and manual. Can be opened with a double click, needs internet access for the libraries |
| `index-noManual.html` | Example page that does not load the manual, to test the links to the manual on the website of the project |
| `index-bundle.html` | Example page that only loads the bundle, works without internet access |
| `examples.js` | The example queries of `index.html`, grouped by tab. Add your own examples here, the beginning of the file describes how |
| `docs` | Documentation of the language: `general`, `sources`, `commands` and `functions` |
| `docs/general/900_query_api.html` | Documentation of the JavaScript API |
| `docs/PORTING.md` | List of everything that has been ported, and the differences to the Java version |
| `README-AI.md` | How this project was created with AI: tools and prompts |
| `src` | Source code, one file for every source, command and function |
| `test` | `java`: tests taken over from the Java project, `js`: additional tests |


## Build the Project

Needs [Node.js](https://nodejs.org) 22 or newer.

```
cd queryJS
npm install
npm run build
```

This creates the files in the folder `dist`. Build again after changing something in `src` or a manual page in `docs`.

| Command | What it does |
|---|---|
| `npm run build` | Creates the files in the folder `dist` |
| `npm test` | Executes all tests with the built files |
| `npm run test:java` | Only the tests taken over from the Java project |
| `npm run test:browser` | Uses `index.html` in an installed Chrome or Edge, clicks on every tab and every example, and checks the print view. Needs internet access |
| `npm run check:code` | Searches for mistakes in the code |
| `npm run check:gates` | Compares everything with the Java project and evaluates the quality gates. Needs the report of `npm test` |
| `npm run porting` | Creates `docs/PORTING.md` again. Needs the Java project in the parent folder |
| `npm run format:lock` | Makes `package-lock.json` readable again, after npm has changed it |
| `npm run all` | Build, check of the code, tests and quality gates |


## Files in the Folder dist

| File | Size | Minified | Content |
|---|---|---|---|
| `cfwquery-bundle.js` | 2.0 MB | 1.6 MB | Everything in one file: the core, the manual, the styles and all external libraries |
| `cfwquery-core.js` | 1.1 MB | 0.7 MB | The language, the display of results and the editor, including the short descriptions for the suggestions of the editor |
| `cfwquery-manual.js` | 0.3 MB | 0.3 MB | The manual. Optional, needs `cfwquery-core.js` |
| `cfwquery.css` | 32 KB | 27 KB | The styles for results, the editor and the manual |

The names of the files also contain the version, for example `cfwquery-core-1.0.0.js`. It is left out in the texts of this document, but not in the examples. A new version has new names, so browsers never use an old file that they have saved.

To change the version, edit `version` in `package.json` and execute `npm run build`. This also updates the names in the example pages and in this document. Files of earlier versions stay in the folder `dist` until you delete them.

Every file exists in two forms that do the same:

- **Minified:** `.min.js` and `.min.css`, for example `cfwquery-core.min.js`. Use these on your website, they load faster. The example pages use them too.
- **Readable:** `.js` and `.css`, without the comments of the source code. Only the external libraries in the bundle are minified.

The files `.min.js.map` contain the source code for the developer tools of the browser. They are only loaded if the tools are open, and can be left away.

Use either the bundle, or the core with the other files:

| | Bundle | Separate files |
|---|---|---|
| Files to load | 1 | `cfwquery-core.js`, `cfwquery.css`, the libraries you need, and `cfwquery-manual.js` if you want |
| External libraries | Included, no internet access needed | From a CDN or your own server |
| Good for | A quick start, pages without internet access | Small pages, websites that already use some of the libraries |


## Integrate It into a Website

### 1. Load the Files

The examples use the readable files. Replace `.js` with `.min.js` and `.css` with `.min.css` for the minified ones.

#### Option A: One File

```html
<script src="cfwquery-bundle-1.0.0.js"></script>
```

Load it in the `<head>`, before the styles of your website, so that you can override the styles of CFWQuery. Do not load any of the other files.

The libraries in the bundle are only used by CFWQuery. They do not create global variables like `$`, `moment` or `Chart`, and do not replace the ones of your website. So use a CSS selector or a DOM element instead of `$('#result')`, if your website does not load jQuery itself.

#### Option B: Separate Files

```html
<link rel="stylesheet" href="cfwquery-1.0.0.css">
<script src="cfwquery-core-1.0.0.js"></script>

<!-- the manual, can be left away -->
<script src="cfwquery-manual-1.0.0.js"></script>
```

- **`cfwquery-core.js`** is always needed.
- **`cfwquery-manual.js`** has to be loaded after `cfwquery-core.js`. Without it, the button "Manual" of the editor opens the website [xresch.github.io/CFWQL-JS](https://xresch.github.io/CFWQL-JS/) in a new tab. The suggestions of the editor still show the short descriptions.
- **`cfwquery.css`** is needed for everything that is shown: results, the editor and the manual. Load it before the styles of your website, so that you can override them. Keep `cfwquery` in the name of the file: the print view of the data viewer opens a new window and uses the name to load the styles there.

In addition, load the libraries you need:

| You want to | Libraries |
|---|---|
| Execute queries and use the result in your code | None |
| Show the manual | jQuery |
| Show results | jQuery, Moment.js |
| Show charts | In addition Chart.js with the adapter for Moment.js and the plugins annotation, datalabels and zoom |
| Use the editor | In addition CodeMirror 5 with the addon show-hint |

```html
<!-- show results -->
<script src="https://cdn.jsdelivr.net/npm/jquery@3.6.0/dist/jquery.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/moment@2.29.4/min/moment.min.js"></script>

<!-- charts -->
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-adapter-moment@1.0.1/dist/chartjs-adapter-moment.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-annotation@3.1.0/dist/chartjs-plugin-annotation.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2.2.0/dist/chartjs-plugin-datalabels.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-zoom@2.2.0/dist/chartjs-plugin-zoom.min.js"></script>

<!-- editor -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/codemirror@5.65.18/lib/codemirror.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/codemirror@5.65.18/addon/hint/show-hint.css">
<script src="https://cdn.jsdelivr.net/npm/codemirror@5.65.18/lib/codemirror.js"></script>
<script src="https://cdn.jsdelivr.net/npm/codemirror@5.65.18/addon/hint/show-hint.js"></script>
```

`index.html` contains the same list with checksums (`integrity`), which are recommended for a public website.

### 2. Execute a Query

```js
let result = new CFWQuery("| source direct | filter FIRSTNAME == param('filterName') | display as=param('displayAs')")
	.data([
		  {"FIRSTNAME": "Juno", "LASTNAME": "Jakobsson", "VALUE": 29}
		, {"FIRSTNAME": "Minerva", "LASTNAME": "Gustafsson", "VALUE": 68}
	])
	.param("filterName", "Minerva")
	.param("displayAs", "table")
	.execute();

if(result.success) {
	console.log(result.payload[0].records);
} else {
	console.log(result.messages);
}
```

`execute()` returns the result directly. `executeAsync()` returns a Promise with the same result. Use it for queries that need more time: the page still reacts while the query is running or waits for a web server. The editor uses it too, and shows "Loading ..." in the meantime.

#### Pass Data to the Query

The method `data()` accepts an array of objects, a single object, or a string with a text like CSV, JSON or XML. The source `direct` reads it:

```js
// objects and arrays
new CFWQuery("| source direct").data({ "NAME": "Juno", "VALUE": 29 }).execute();

// text: JSON, CSV and XML are detected automatically
new CFWQuery("| source direct").data("NAME,VALUE\nJuno,29\nPan,68").execute();

// or define how the text is parsed
new CFWQuery("| source direct as=csv csvSeparator=';'").data("NAME;VALUE\nJuno;29").execute();
new CFWQuery("| source direct as=lines").data("first line\nsecond line").execute();
```

The options for `as` are `auto` (default), `csv`, `html`, `htmltables`, `htmltree`, `http`, `json`, `jsonlines`, `lines`, `plain`, `xml` and `xmltree`. If `auto` cannot determine the format, the text is parsed as `plain` and the result contains a warning.

#### Set the Time Frame

The method `timeframe()` sets the earliest and the latest time. They are used by sources that filter by time, by functions like `earliest()` and `latest()`, and for the placeholders `$earliest$` and `$latest$`. Without it, the last 30 minutes are used.

```js
const HOUR = 60 * 60 * 1000;
let queryString = "| source random type=series | display as=table";

// milliseconds since epoch
let latestMillis = Date.now();
let earliestMillis = latestMillis - 2 * HOUR;
new CFWQuery(queryString).timeframe(earliestMillis, latestMillis).execute();

// dates, or objects of Moment.js
let earliestDate = new Date(2026, 0, 1);
let latestDate = new Date(2026, 0, 31, 23, 59);
new CFWQuery(queryString).timeframe(earliestDate, latestDate).execute();

// only the earliest time: until now
new CFWQuery(queryString).timeframe(earliestDate).execute();

// an instance of CFWTimeframe, can be used for multiple queries
let lastTwoHours = new CFWQuery.CFWTimeframe().setOffset(2, "h");
new CFWQuery(queryString).timeframe(lastTwoHours).execute();

let january = new CFWQuery.CFWTimeframe().setEarliest(earliestDate).setLatest(latestDate);
new CFWQuery(queryString).timeframe(january).execute();

// an object with an offset from now, or with earliest and latest
new CFWQuery(queryString).timeframe({ offset: "2-h" }).execute();
new CFWQuery(queryString).timeframe({ earliest: earliestDate, latest: latestDate }).execute();
```

The units for an offset are `s`, `m` (minutes), `h`, `d`, `M` (months) and `y`. An offset is calculated from the current time whenever the query is executed.

### 3. Show the Result

```js
let targetElement = $('#result'); // or a DOM element, or a CSS selector like '#result'

// execute and show
new CFWQuery("| source random | display as=table").execute(targetElement);

// or do something with the result first
let result = new CFWQuery("| source random | display as=table").execute();
CFWQuery.render(targetElement, result);
```

Messages of the query are shown above the results. Each one can be removed with its "x", all of them with the link "Remove All".

### 4. Add the Editor

```js
const editor = CFWQuery.createEditor("#container", {
	  query: "| source direct | filter VALUE > param('min')"
	, execute: true
	, data: myArray
	, params: { min: 10 }
});
```

This adds an editor with an area for the results. **Ctrl + Enter** executes the query, **Ctrl + Space** shows suggestions.

The description of the suggestions covers the lower half of the page. If the line of the cursor would be covered, the page is scrolled. The description is closed by a click outside of it, by Escape, and when a query is executed or the manual is opened.

The time frame picker next to the button "Execute" sets the earliest and the latest time for the query. It starts with the last hour, or with the option `timeframe`, for example `timeframe: { offset: "7-d" }` or an instance of `CFWQuery.CFWTimeframe`. To hide it, use `timeframePicker: false`.

The buttons next to "Execute" have icons, their name is shown when the mouse is over them.

The button "Fullscreen" shows the editor and the results on the whole page. The editor is as high as the query, up to 66% of the height, and the results use the rest.

The button "History" shows the last 500 executed queries, the latest one first. "Execute" shows the results of a query above the lower half of the page: the history stays open, and the editor and its results stay as they are. A click outside or Escape closes the results. "Edit" copies the query to the editor. The history is saved in the browser (`localStorage`), separately for every domain, and stays there until the user deletes the data of the website. A warning above the table tells the user to keep important queries saved in another place. If the queries are very long, fewer of them are kept. To turn the history off, use `history: false`.

The button "Manual" above the editor opens the whole manual in a window. If `cfwquery-manual.js` is not loaded, it opens the website [xresch.github.io/CFWQL-JS](https://xresch.github.io/CFWQL-JS/) in a new tab. The buttons in the suggestions open their page there, for example [?cfwqueryPage=command|sort](https://xresch.github.io/CFWQL-JS/?cfwqueryPage=command%7Csort).

The button "Copy Link" copies a link to the clipboard: the address of the page with the parameter `cfwquery`, which contains the query. Everybody who opens the link gets the same page, with this query in the first editor that is created on it.

- The query of a link replaces the option `query`, and is not executed until the user does it, even with `execute: true`. A link can come from anybody, and a query can read the data of your website and send requests to other servers.
- The link contains the query, but not the data of the option `data`, and not the selected time frame.
- Servers limit the length of an address, often to about 8000 characters. Links with very long queries might not work.

### 5. Add the Manual

The manual with all of its pages is in the file `cfwquery-manual.js`, there are no other files to copy. The bundle already contains it. Add an empty element to your page and call `renderManual()`. The only library it needs is jQuery:

```html
<div id="manual"></div>

<link rel="stylesheet" href="cfwquery-1.0.0.css">
<script src="https://cdn.jsdelivr.net/npm/jquery@3.6.0/dist/jquery.min.js"></script>
<script src="cfwquery-core-1.0.0.js"></script>
<script src="cfwquery-manual-1.0.0.js"></script>
<script>
	CFWQuery.renderManual("#manual");
</script>
```

This shows the list of all pages and the selected page. The field "Search Manual" searches in the content of all pages when Enter is pressed, and shows the results with links to the pages. The field "Filter Menu" filters the titles in the list, `*` stands for any text. The examples have colors if CodeMirror is loaded as well.

To show the same manual in a window, for example with a button of your page:

```html
<button type="button" onclick="CFWQuery.openManual()">Manual</button>
```

Both methods have the same options, and all of them can be left away:

```js
CFWQuery.renderManual("#manual", {
	// page to start with. Types: GENERAL, SOURCE, COMMAND, FUNCTION
	  type: "COMMAND"
	, name: "sort"
	// adds a button "Try it" to the examples, here to execute them in the editor of chapter 4
	, onTry: query => {
		editor.setQuery(query);
		editor.execute();
	}
});
```

As long as the manual is visible, the address of the browser is a link to the page that is shown: `?cfwqueryPage={type}|{name}`, for example `?cfwqueryPage=command|sort`. The parameter is removed when the manual is closed, hidden (`display: none`) or removed from the page. All other parameters of your website stay as they are, and no entries are added to the history of the browser.

When somebody opens your website with such a link, `renderManual()` shows the page of the link instead of the one in the options. If no manual is visible after your website has been loaded, the page is shown in a window.

### 6. Provide Data for Files, Users and Stored Queries

The functions `fileCSV()`, `fileExcel()`, `fileJson()`, `fileString()`, `credentials()` and `userdata()`, and the command `stored`, read data of the server in the Java version. In a browser, your website provides this data:

```js
CFWQuery.setHooks({
	  file: id => myFiles[id] ?? null
	, storedQuery: id => myQueries[id] ?? null
});
```

Without the needed hook, the result contains an error message. All hooks and settings are described in `docs/general/900_query_api.html`.


## Extend the Query Language

You can add your own sources, commands and functions: extend the base class, and register an instance with the `CFWQueryRegistry`. All classes are available in `CFWQuery.internals`:

| Component | Base class | Register |
|---|---|---|
| Source | `CFWQuerySource` | `CFWQueryRegistry.registerSource(new MySource(null));` |
| Command | `CFWQueryCommand` | `CFWQueryRegistry.registerCommand(new MyCommand(null));` |
| Function | `CFWQueryFunction` | `CFWQueryRegistry.registerFunction(new MyFunction(null));` |

Put them into your own script, and load it directly after `cfwquery-core.js` or `cfwquery-bundle.js`, before the editor or the manual is created. They are then available in all queries, in the suggestions of the editor and in the manual. The project does not have to be built again.

- The base classes read the name, the tags and the descriptions from constants like `NAME`, `TAGS` and `SUMMARY`. If a text cannot be a constant, override the method instead, for example `summary()`. `autocomplete()`, `aggregate()` and `canAggregate()` of commands and functions are only needed if your component uses them.
- The names have to be unique. If a name already exists, the component is not registered: call `CFWQuery.enableConsole()` first to see the error in the console.
- The descriptions are HTML for the editor and the manual, except `SYNTAX`, which is shown as text.
- Errors thrown in `execute()` are shown as messages in the result. The method cannot wait for a Promise, so load your data before the query is executed.
- All methods are described in the base classes in `src/core`. The folders `src/sources`, `src/commands` and `src/functions` contain many more examples.

### Add a Source

Reads data from somewhere and adds the records to `outQueue`:

```js
const { CFWField, CFWObject, CFWQueryRegistry, CFWQuerySource, EnhancedJsonObject, FormFieldType, fromPlainValue } = CFWQuery.internals;

const tasks = [
	  { TITLE: "Write documentation", STATUS: "open" }
	, { TITLE: "Fix the build", STATUS: "done" }
];

class TasksSource extends CFWQuerySource {

	static SUMMARY = "Reads the tasks of the project.";

	uniqueName() { return "tasks"; }
	descriptionTime() { return "Not applicable"; }
	descriptionHTML() { return "<p>Returns one record for every task.</p>"; }
	descriptionRequiredPermission() { return "None"; }
	hasPermission(user) { return true; }
	parametersPermissionCheck(parameters) { /* nothing to check */ }
	autocomplete(result, helper) { /* no additional suggestions */ }

	getParameters() {
		return new CFWObject()
			.addField(
				CFWField.newString(FormFieldType.TEXT, "status")
					.setDescription("(Optional) Only read tasks with this status.")
					.setValue(null)
					.disableSanitization() // take the value as it is, without escaping HTML
			);
	}

	execute(parameters, outQueue, earliestMillis, latestMillis, limit) {
		const status = parameters.getField("status").getValue();
		for(const task of tasks) {
			if(status === null || task.STATUS === status) {
				outQueue.add(new EnhancedJsonObject(fromPlainValue(task)));
			}
		}
	}
}

CFWQueryRegistry.registerSource(new TasksSource(null));
```

```
| source tasks status=open
```

### Add a Command

Takes the records from `inQueue`, and passes them to the next command with `outQueue`:

```js
const { CFWQueryCommand, CFWQueryRegistry, ParseException, QueryPartAssignment } = CFWQuery.internals;

class RowNumberCommand extends CFWQueryCommand {

	static NAME = "rownumber";
	static TAGS = ["general"];
	static SUMMARY = "Adds a field with the number of the row.";
	static SYNTAX = "rownumber [name=<fieldname>]";
	static SYNTAX_DETAILS = "<ul><li><b>name:&nbsp;</b>(Optional) Name of the new field. (Default: ROW)</li></ul>";

	fieldname = "ROW";
	counter = 0;

	uniqueNameAndAliases() { return ["rownumber", "rownum"]; } // only needed for aliases
	descriptionHTML() { return "<p>The first row has the number 1.</p>"; }

	// called when the query is parsed: only check the parameters here
	setAndValidateQueryParts(parser, parts) {
		this.parts = parts;
	}

	// called before the first command is executed: read the values
	initializeAction() {
		for(const part of this.parts) {
			if(!(part instanceof QueryPartAssignment) || part.getLeftSideAsString(null) !== "name") {
				throw new ParseException("rownumber: only the parameter 'name' is supported.", -1);
			}
			this.fieldname = part.determineValue(null).asString();
		}
		// new fields are only shown if they are added here
		this.fieldnameAdd(this.fieldname);
	}

	execute(context) {
		while(this.keepPolling()) {
			const record = this.inQueue.poll();
			record.addProp(this.fieldname, ++this.counter);
			this.outQueue.add(record);
		}
		this.setDoneIfPreviousDone();
	}
}

CFWQueryRegistry.registerCommand(new RowNumberCommand(null));
```

```
| source tasks
| rownumber name=NR
```

Use the methods `fieldnameRemove()`, `fieldnameRename()` and `fieldnameKeep()` if your command removes or renames fields.

### Add a Function

Returns a `QueryPartValue`, created with a method like `newString()`, `newNumber()`, `newBoolean()` or `newNull()`:

```js
const { CFWQueryFunction, CFWQueryRegistry, QueryPartValue } = CFWQuery.internals;

class InitialFunction extends CFWQueryFunction {

	static NAME = "initial";
	static TAGS = ["strings"];
	static SUMMARY = "Returns the first letter of a text.";
	static SYNTAX = "initial(textOrFieldname)";
	static SYNTAX_DETAILS = "<ul><li><b>textOrFieldname:&nbsp;</b>The text or the name of a field.</li></ul>";

	descriptionHTML() { return "<p>Returns null if there is no text.</p>"; }

	// for commands like stats: return true, collect the values in aggregate(), return the result in execute()
	canAggregate() { return false; }
	aggregate(object, parameters) { /* not supported */ }

	// the parameters are already evaluated: names of fields are replaced with the values of the record
	execute(object, parameters, unevalParams) {
		if(parameters.size() === 0 || parameters.get(0).isNullOrEmptyString()) { return QueryPartValue.newNull(); }
		return QueryPartValue.newString(parameters.get(0).asString().charAt(0));
	}
}

CFWQueryRegistry.registerFunction(new InitialFunction(null));
```

```
| source tasks
| set INITIAL = initial(TITLE)
```


## Good to Know

- **Browsers:** Chrome 112, Edge 112, Firefox 116, Safari 17 or newer.
- **Source `web`:** with `execute()`, the page does not react until the response has arrived. The editor and `executeAsync()` do not have this problem, except for sources in the function `subquery()`. Other servers have to permit the request (CORS). Only basic authentication is possible, `digest` and `ntlm` create an error message. If `index.html` is opened with a double click, only servers that permit requests from everywhere can be used, like the ones of the examples in the tab "Web".
- **Security:** use `param('name')` for values entered by a user, and not the placeholder `$name$`, which becomes a part of the query. Do not execute queries of people you do not trust, because a query can send requests with the source `web`. The history of the editor saves queries as readable text, also passwords in them: use `history: false` if this is a problem.
- **Dark pages:** if the text of the page is light, dark colors are used for everything that is created from then on. The function `setTheme()` in `index.html` shows how to switch while the page is open. The text field of the editor and the queries in the manual are always dark: like in the original, they have the colors of the style "Dark Armament" (`src/editor/darkarmament.css`).
- **Names:** the class `CFWQuery` is the public API. The port of the Java class with the same name is `CFWInternalQuery`.


## License

MIT License, see `LICENSE`. The licenses of the libraries in `dist/cfwquery-bundle.js` are at the end of that file, all of them are MIT too. The Core Framework and XRUtils are published under the MIT License.
