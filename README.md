# CFWQuery in JavaScript

The query language of the Core Framework (CFWQL) in pure JavaScript. Queries are executed completely in the browser, without a server.

```js
let result = new CFWQuery("| source text data = 'This is my text' | display as=table").execute();
```

- Only two files: `dist/cfwquery.js` with the language, the display of results, the editor and the manual, and `dist/cfwquery.css` with the styles.
- The sources `csv`, `direct`, `empty`, `json`, `random`, `text` and `web`, and all commands and functions of the Java version.
- External libraries are not included, they are loaded from a CDN.

| Folder or file | Content |
|---|---|
| `dist/cfwquery.js`, `dist/cfwquery.css` | The files for your website |
| `index.html` | Example page with editor, API examples and manual. Can be opened with a double click, needs internet access for the libraries |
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

This creates `dist/cfwquery.js` and `dist/cfwquery.css`. The manual pages in `docs` are part of the first one, so build again after changing one of them. The second one contains all css files that are imported in `src/index.css`.

| Command | What it does |
|---|---|
| `npm run build` | Creates `dist/cfwquery.js` and `dist/cfwquery.css` |
| `npm test` | Executes all tests with the built file |
| `npm run test:java` | Only the tests taken over from the Java project |
| `npm run test:browser` | Uses `index.html` in an installed Chrome or Edge. Needs internet access |
| `npm run check:code` | Searches for mistakes in the code |
| `npm run check:gates` | Compares everything with the Java project and evaluates the quality gates. Needs the report of `npm test` |
| `npm run porting` | Creates `docs/PORTING.md` again. Needs the Java project in the parent folder |
| `npm run all` | Build, check of the code, tests and quality gates |

The test `testParameterPlaceholderSubstitution` depends on chance, in Java as well: it fails if one of its random records has exactly the value 20. If only this test fails, execute the tests again. The reason is explained in `docs/PORTING.md`.


## Integrate It into a Website

### 1. Load the Files

Load only the libraries you need:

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

<!-- CFWQuery -->
<link rel="stylesheet" href="cfwquery.css">
<script src="cfwquery.js"></script>
```

The file `cfwquery.css` is needed for everything that is shown: results, the editor and the manual. Load it before the styles of your website, so that you can override them. Keep `cfwquery` in the name of the file: the print view of the data viewer opens a new window and uses the name to load the styles there.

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

`execute()` returns the result directly. `executeAsync()` returns a Promise with the same result, so that the browser can update the page before the query starts.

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
let targetElement = $('#result'); // or a DOM element, or a CSS selector

// execute and show
new CFWQuery("| source random | display as=table").execute(targetElement);

// or do something with the result first
let result = new CFWQuery("| source random | display as=table").execute();
CFWQuery.render(targetElement, result);
```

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

The time frame picker next to the button "Execute" sets the earliest and the latest time for the query. It starts with the last hour, or with the option `timeframe`, for example `timeframe: { offset: "7-d" }` or an instance of `CFWQuery.CFWTimeframe`. To hide it, use `timeframePicker: false`.

The button "Manual" above the editor opens the whole manual in a window.

### 5. Add the Manual

The pages of the manual are part of `cfwquery.js`, there are no other files to copy. Add an empty element to your page and call `renderManual()`. The only library it needs is jQuery:

```html
<div id="manual"></div>

<link rel="stylesheet" href="cfwquery.css">
<script src="https://cdn.jsdelivr.net/npm/jquery@3.6.0/dist/jquery.min.js"></script>
<script src="cfwquery.js"></script>
<script>
	CFWQuery.renderManual("#manual");
</script>
```

This shows the list of all pages, a search field and the selected page. The examples have colors if CodeMirror is loaded as well.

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

### 6. Provide Data for Files, Users and Stored Queries

The functions `fileCSV()`, `fileExcel()`, `fileJson()`, `fileString()`, `credentials()` and `userdata()`, and the command `stored`, read data of the server in the Java version. In a browser, your website provides this data:

```js
CFWQuery.setHooks({
	  file: id => myFiles[id] ?? null
	, storedQuery: id => myQueries[id] ?? null
});
```

Without the needed hook, the result contains an error message. All hooks and settings are described in `docs/general/900_query_api.html`.


## Good to Know

- **Browsers:** Chrome 112, Edge 112, Firefox 116, Safari 17 or newer.
- **Source `web`:** the page waits until the response has arrived. Other servers have to permit the request (CORS). Only basic authentication is possible, `digest` and `ntlm` create an error message. If `index.html` is opened with a double click, most servers do not permit requests.
- **Security:** use `param('name')` for values entered by a user, and not the placeholder `$name$`, which becomes a part of the query. Do not execute queries of people you do not trust, because a query can send requests with the source `web`.
- **Dark pages:** if the text of the page is light, dark colors are used for everything that is created from then on. The function `setTheme()` in `index.html` shows how to switch while the page is open. The text field of the editor and the queries in the manual are always dark: like in the original, they have the colors of the style "Dark Armament" (`src/editor/darkarmament.css`).
- **Names:** the class `CFWQuery` is the public API. The port of the Java class with the same name is `CFWInternalQuery`.


## License

MIT License, see `LICENSE`. The Core Framework and XRUtils are published under the MIT License. One file taken over from XRUtils, `src/runtime/ported/XRCSV.js`, has a header with a different statement in the original (`EPL-License`), although the `pom.xml` of XRUtils says MIT. Please clarify this with the author before you publish the file.
