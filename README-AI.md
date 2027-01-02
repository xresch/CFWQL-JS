# How This Project Was Created with AI

The code, the tests and the documentation in this project have been written by an AI, following the prompts in this file. The template was the query language of the Core Framework in Java, including its tests and its manual.

The idea behind this project was to get the Query Language, which operates on GSON data on server side, into the browser to make it usable for working with Javascript Objects and Arrays.

Initial version was created in December 2026. The information comes from the journal of Craft Anything and from the session logs of Claude Code. What they do not contain is marked as unknown.

## Tools

| Tool | Version | Used for |
|---|---|---|
| Craft Anything | 0.7.0 | Desktop application that managed the project: passed the request to the builder, asked for approvals, kept a journal, and checked the result |
| Claude Code | 2.1.358 | The "builder", started by Craft Anything. Read the Java code, wrote all files and executed the tests |
| Claude Opus 5.6 | `claude-opus-5-6` | The AI model used by Claude Code, in all sessions |
| AI assistant in a chat | unknown | Was connected to Craft Anything. Studied the Java project before the start, reviewed the work of the builder and sent it notes. Its model is not part of the records |

Programs used by the builder: Node.js 26.15.1 (portable, only in this folder), the Java 17 compiler, Google Chrome 156 for the tests of the page, and the packages in `package.json`.


## Who Did What

- **Owner:** wrote the specification with the quality gates and the change requests, and decided about approvals. According to the prompt, the owner also executed the original Java tests.
- **AI assistant in the chat:** added facts and working rules to the specification (part 2 of the first prompt), and sent 84 notes during the first build.
- **Claude Code:** did the work in this folder.

It is not recorded whether a person has reviewed the code.


## How It Was Done

1. **Conversion:** Claude wrote a converter (`scripts/bootstrap`) that translated the Java sources and tests to JavaScript as a starting point. It was used once. Build and tests do not need it.
2. **Revision:** The result was corrected. The parts of Java and of the libraries it depends on were written again in JavaScript (`src/runtime`).
3. **New parts:** API, source `direct`, display of results, charts, editor, example page and additional tests.
4. **Documentation:** The manual pages were taken over from the Java project by a script and corrected for the browser.
5. **Checks:** `npm test`, `npm run test:browser` and `npm run check:gates`, which compares the project with the Java files.

The differences to the Java version are listed in `docs/PORTING.md`.

### Sessions of Claude Code

Times in UTC. The first build was interrupted multiple times. Every new session received the first prompt again and continued with the existing files.

| Session | Time | Main work |
|---|---|---|
| 1 | 28 Dec, 12:14 | Stopped after a few seconds |
| 2 | 28 Dec, 12:22 - 12:45 | Converter, conversion, first corrections |
| 3 | 28 Dec, 13:08 - 13:36 | Runtime, API, build. All 176 Java tests passed for the first time |
| 4 | 28 Dec, 13:52 - 14:21 | Display of results, charts, editor |
| 5 | 28 Dec, 14:26 - 14:34 | Corrections of the tokenizer |
| 6 | 28 Dec, 15:15 - 15:45 | Manual, additional tests, example page, scripts for the quality gates |
| 7 | 28 Dec, 16:01 - 16:02 | Stopped after a short time |
| 8 | 28 Dec, 16:01 - 16:21, and 29 Dec | README, final checks, dark mode, this file, time frame picker, data types for the time frame |


## Prompts

The prompts are unchanged, including spelling. Craft Anything adds general instructions for the builder to every prompt, for example how to report progress. They belong to the application and are not included here.

### Prompt 1: Create the Project

````text
PART 1 is the owner's specification and is authoritative. PART 2 adds facts already found in the source and working rules. If they ever conflict, PART 1 wins.
````

#### Part 1: Specification of the Owner

````text
# Main Instructions
There is a full DSL called CFWQuery in this project to query manipulate and display data, consisting mainly of sources, commands and functions.
The main package containing the language is: com.xresch.cfw.features.query

I want to create a full copy of that DSL(CFWQuery) in pure Javascript to run it in a browser.

The project should compile to a single javascript file that can be imported and used in a website.

Do not compile external libaries like jquery, lodash or code mirror, but load them separately in html from a CDN.
Try to stick as much as possible to the javascript libraries already used in the original Java Project.
The javascript should ship with a code editor that can easily be shown on the website. Use a distribution of code mirror for the editor if possible.

Add a subfolder "./queryJS" where you create the new javascript project.
Add a subfolder "./queryJS/docs" containing all the documentation on how to use the query language.
Add a file "./queryJS/index.html" containing a test example that uses the resulting javascript.
Add a file "./queryJS/README.md" that explains how to build the project and how to integrate it into a website.

XRUtils code can be found in following repository: https://github.com/xresch/XRUtils

# Instruction for new Javascript
Make the Javascript version have the following additional properties:

## Existing Sources: csv, empty, json, text, random, web
Recreate the existing sources csv, empty, json, text, random and web in the new Javascript project.
Do not recreate other sources like postgres, applog, appdb threaddump etc...

## New Source direct
Add a source "direct" to the query language, which allows to pass Javascript Objects and Arrays directly from Javascript. Check source "json" for an example.

## Usage in Javascript
Will be executed with "new CFWQuery({queryString}).data({JsonArrayOrObject}).param({key},{value}).param({key},{value}).execute()" and returns the result as the JsonObject structure that is already used by the original Query Language.

## Basic Call Example
let result = new CFWQuery("| source text data = 'This is my text' | display as=table").execute()

## Basic Call Example with Rendering
Render the results to the targetElement:
let targetElement = $('div'); // or a plain javascript dom element
new CFWQuery("| source text data = 'This is my text' | display as=table").execute(targetElement)

## Manual Rendering
let result = new CFWQuery("| source text data = 'This is my text' | display as=table").execute();
// ... let developer do something with results
let targetElement = $('div'); // or a plain javascript dom element
CFWQuery.render(targetElement, result);

## Example Call with JS Array input and parameters
let result = new CFWQuery("| source direct | filter FIRSTNAME == param('filterName') | display as=param('displayAs')")
	.data([
		{"FIRSTNAME":"Juno","LASTNAME":"Jakobsson","VALUE":29,"INDEX":0}
		,{"FIRSTNAME":"Uranus","LASTNAME":"Bergqvist","VALUE":20,"INDEX":1}
		,{"FIRSTNAME":"Venus","LASTNAME":"Bergqvist","VALUE":46,"INDEX":2}
		,{"FIRSTNAME":"Minerva","LASTNAME":"Gustafsson","VALUE":68,"INDEX":3}
		,{"FIRSTNAME":"Pan","LASTNAME":"Jansson","VALUE":68,"INDEX":4}
	])
	.param("filterName","Minerva")
	.param("displayAs", "table")
	.execute()

## Example Structure of the Result
{"success":true,"messages":[{"type":"INFO","message":"Value is: 43 --- Value is: 45"},{"type":"WARNING","message":"Value is: 56"},{"type":"ERROR","message":"Value is: 92 --- Value is: 96 --- Value is: 83 --- Value is: 71 --- Value is: 68"},{"type":"SUCCESS","message":"Value is: 10 --- Value is: 32"}],"payload":[{"globals":{"myGlobal":"globalsInfo"},"metadata":{"myMetaInfo":"metaInfo"},"displaySettings":{"fieldFormats":{"FIRSTNAME":[["align","center"]],"LASTNAME":[["css","font-weight","bold"]]},"bgstylefield":"_bgcolor","textstylefield":"_textcolor","as":"table"},"detectedFields":["FIRSTNAME","LASTNAME","VALUE"],"execTimeMillis":5,"records":[{"FIRSTNAME":"Bacchus","LASTNAME":"Eliasson","VALUE":92,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Aurora","LASTNAME":"Arvidsson","VALUE":43,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Apollo","LASTNAME":"Engstroem","VALUE":10,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Heracles","LASTNAME":"Forsberg","VALUE":96,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Saturn","LASTNAME":"Lindqvist","VALUE":83,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Somnus","LASTNAME":"Lindqvist","VALUE":56,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Mercury","LASTNAME":"Engstroem","VALUE":45,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Somnus","LASTNAME":"Nystroem","VALUE":71,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Cupid","LASTNAME":"Bergman","VALUE":68,"_bgcolor":"cfw-green","_textcolor":"white"},{"FIRSTNAME":"Hermes","LASTNAME":"Holm","VALUE":32,"_bgcolor":"cfw-green","_textcolor":"white"}],"resultCount":10}]}

## Example Structure: Query
Above example structure was created with the following DSL query:
| meta
	myMetaInfo = "metaInfo"
| globals
	myGlobal = "globalsInfo"
| source random records = 10
| keep FIRSTNAME LASTNAME VALUE
| message
	mode='all'
	separator=" --- "
	[(VALUE > 60), "ERROR", "Value is: "+VALUE]
	[(VALUE > 50), "WARNING", "Value is: "+VALUE]
	[(VALUE > 40), "INFO", "Value is: "+VALUE]
	[(VALUE > 0), "SUCCESS", "Value is: "+VALUE]
| formatfield
	FIRSTNAME  = ['align', "center"]
	LASTNAME = ['css', "font-weight", "bold"]
| formatrecord
	[true, "cfw-green"]
| display as=table

# Testing and Quality Gates
Recreate all the tests of the existing Java Project related to the query language: \src\test\java\com\xresch\cfw\tests\features\query) for testing the new Javascript project.
Check all Quality Gates until all success criteria are fullfilled and none of the fail criteria are failing.

1. Quality Gate A - Code: All query features have been recreated in the Javascript project, plus new source "direct".
	* Success Criteria: Sources sources csv, empty, json, text, random and web have been recreated.
	* Success Criteria: New source direct has been created.
	* Success Criteria: All commands of the the CFWQuery language have been recreated.
	* Success Criteria: All functions of the the CFWQuery language have been recreated.
	* Fail Criteria: Any of the sources csv, empty, json, text, random are missing.
	* Fail Criteria: Source "direct" is missing.
	* Fail Criteria: Any of the commands of the the CFWQuery language is missing.
	* Fail Criteria: Any of the functions of the CFWQuery language is missing.

2. Quality Gate B - Code Structure: Make sure the new code is maintainable:
	* Success Criteria: New javascript code is properly commented with a similar commenting style as in the original Java project.
	* Success Criteria: The code for the CFWQuery sources, commands and functions are split up into their own files.
	* Fail Criteria: New javascript code is not properly commented.
	* Fail Criteria: The code for the CFWQuery sources, commands and functions are not split up into their own files.

3. Quality Gate C - Tests: Check if all the tests have been recreated for the new project.
	* Success Criteria: All tests recreated, except tests related to sources that are not recreated.
	* Success Criteria: All tests use the same CFWQuery queries for the test.
	* Success Criteria: All assertions have been recreated for the testing of the new javascript project.
	* Fail Criteria: Any of the tests is missing, except tests related to sources that are not recreated.
	* Fail Criteria: CFWQuery queries have been altered.
	* Fail Criteria: Assertions have been removed.

4. Quality Gate D - Test Execution: The tests run successfully. Adapt code until every single test passes.
	* Success Criteria: Every test has been executed successfully.
	* Fail Criteria: Any of the test fails.
````

#### Part 2: Facts and Working Rules

Added by the AI assistant in the chat, before the build was started.

````text
WRITE SCOPE
- Create and edit files only under ./queryJS. Everything else in this repository is read-only reference. Do not commit, push or publish.

FACTS FROM THE SOURCE (check them, then rely on them)
- The owner ran the Java tests manually today: all query-related Java tests pass. Treat the Java tests as a correct baseline. If a recreated test fails, the JavaScript code or its test harness is wrong, not the test.
- src/main/java/com/xresch/cfw/features/query/FeatureQuery.java register() is the main registration list. By manual count: 68 commands (NoMessage is commented out there), 116 functions.
- Source "web" is NOT in that package. It is src/main/java/com/xresch/cfw/extensions/web/CFWQuerySourceWeb.java, registered by FeatureWebExtensions.java together with one more function, sourceWebResponse (CFWQueryFunctionSourceWebResponse.java). Port both. Their manual pages are in extensions/web/resources. Search for any other registerCommand/registerFunction calls in the repository too.
- Commands and functions can have aliases; port them all.
- Language manuals: features/query/manual (general pages, commands, functions, sources).
- Existing browser code to reuse: features/query/resources (cfw_query_rendering.js, cfw_query_editor.js, hightlight_cfwquery.js, cfw_query.css) and features/core/resources/js (core/*.js, rendering/*.js). Library versions in that folder: jQuery 3.6.0, lodash 4.17.15, moment 2.29.4, Chart.js 4.4.1 with its moment adapter, annotation, datalabels and zoom plugins, highlight.js, bootstrap bundle. Load the ones needed from a CDN.
- Tests: TestCFWQueryCommands, TestCFWQueryFunctions, TestCFWQueryGeneral, TestCFWQueryParsing, TestCFWQueryParts, TestCFWQueryTokenizer, TestTokenizerOld, plus testdata/*.json. They extend a database test master and assert on internals (CFWQueryTokenizer, CFWQueryParser, QueryPart classes, command lists, queues), not only on results. Mirror the Java class structure closely enough that those assertions can be recreated one for one.
- CFWQueryExecutor.java defines $param$ substitution (user params first, then defaultparams), the parser debug result on errors, and removal of results marked as template.
- In Java, commands of one query are piped and run in parallel; queries run one after another. JavaScript can process sequentially, but record order, streaming/limit behaviour and results must match.

DESIGN DECISIONS
- Name clash: the public class is CFWQuery with the API from PART 1. The port of the internal Java class CFWQuery needs another name; document the mapping.
- execute() is synchronous and returns the result object directly, as specified. A browser can only support source web in a synchronous call with a synchronous XMLHttpRequest, so use that there and document its limits (main thread blocks, CORS applies, digest/ntlm authentication not controllable from page code). Also add an optional executeAsync() returning a Promise with the same result.
- Server-bound items that still count as commands/functions (for example stored, credentials, userdata, fileCSV, fileExcel, fileJson, fileString): they must exist, parse and be documented. Read each Java implementation, then back it with a small documented hook through which the website supplies the data. Without a configured hook they add a clear error message to the result. Never stub silently or return fake data.
- External libraries are never bundled: the output holds only this project's own code and CSS. Core query execution without rendering should need as few of them as possible.
- CodeMirror: choose a distribution that loads with a plain script tag from a CDN. Provide a CFWQuery highlighting mode, autocomplete for sources, commands, functions and parameters, Ctrl+Enter to execute, and one documented call that places editor plus results area into a container.
- Never use eval or new Function on query text. Escape data when rendering unless the original deliberately outputs HTML; document those cases.

METHOD
1. Write queryJS/docs/PORTING.md first: every registered source, command, function and alias, and every Java test method with its number of assertions. Generate the lists from the Java files with a script kept in queryJS, not by memory.
2. Read each Java implementation before porting it. Match names, parameters, defaults, precedence, null handling, type coercion, number formatting and error cases. Look up behaviour that lives in dependencies (Gson, Joda/java.time, XRUtils) instead of guessing.
3. One file per source, command and function, with comment blocks in the Java project's style and its MIT licence notice.
4. Convert the tests without altering query strings or assertions. Run them against the built single file, using the same library versions as the CDN ones as dev dependencies. Add separate tests for source direct, source web (local mock server), the public API examples and rendering.
5. If a test seems impossible to pass, find out why by comparing with the Java code. Do not weaken, skip or special-case it. Never detect test data in production code. If a test depends on infrastructure that does not exist in JavaScript, leave the assertion in place and report it.
6. Add a gate-check script (npm run check:gates) that compares PORTING data with the code: every registered item has its own file and is registered in the bundle, every Java test method exists in JavaScript with at least as many assertions, and every query string in the Java tests appears unchanged in the JavaScript tests.
7. Documentation in docs/ must cover the general language, every source, command and function, corrected where the JavaScript version differs.

BEFORE FINISHING
- Run the build, the full test suite and the gate check. Open index.html in a browser if one is available and run its sample queries.
- Report real numbers: tests passed/failed/skipped, items ported/adapted, each gate with its evidence, known differences from Java, and anything not verified. A gate that is not met must be reported as not met.
````

### Notes During the First Build

84 notes of the AI assistant in the chat, the complete text is in [docs/AI-PROMPTS.md](docs/AI-PROMPTS.md).

| Notes | Topics |
|---|---|
| 1 - 6 | Node.js without an installation, number of tests to expect, rules for the conversion |
| 7 - 18 | Review of the converted code: overloaded methods, numbers, interfaces, source `web` |
| 19 - 48 | JSON, time, regular expressions, null values, security of the display, defects of the original |
| 49 - 69 | Display of results, charts, editor, content assist, styles, missing tests |
| 70 - 84 | Causes of failed tests, licenses, differences to document, order of the final checks |

The chat also asked the builder one question:

````text
In at most 12 short lines: what is your plan and order of work, which Java behaviours do you expect to be hardest to match in JavaScript, and is anything blocking you?
````

### Prompt 2: Continue

Created by Craft Anything after an interruption, not written by the owner.

````text
Your last run stopped before it finished (it was paused, or the app or the computer stopped). Everything you made so far is in app/. Pick up where you left off: see what's done and what's left (your checklist and core_unknowns_show), finish the task, then build it again, fix any errors. Check it with rebuild_check. Reply with 1-3 plain sentences on what you did.
````

### Prompt 3: Dark Mode

````text
Okay, now make the index.html use a dark-theme by default, and add a switch in the navigation bar to change between light and dark mode.
````

### Prompt 4: This File

````text
Okay, now create a file ./queryJS/README-AI.md, documenting what tools (Craft Anything and Claude) and what prompts have been used to create the new project.
````

### Prompt 5: Time Frame Picker

Was interrupted as well, and continued with prompt 2.

````text
In the original project, the Query Editor has a Timeframe Picker, which sets the time earliest and latest used for the Query.
Tasks:
1. Check if you have already recreate the Javascript time picker, if not do so.
2. Add the Javascript time picker to the Editor when it is created by default.
````

### Prompt 6: Data Types for the Time Frame

````text
Tasks:
1. Add methods to the builder chain that allows to set the timeframe with different data types.
2. Add examples to the existing documentation in README.md 
3. Add tests and execute them to make sure the new methods work.

Pseudo Code methods:
new CFWQuery("| source random | display as=table")
     .timeframe(earliestMillis, latestMillis)
     .timeframe(earliestDate, latestDate)
     .timeframe(instanceOfTimeframe)
````

### Prompt 7: Swapped Names in Tables

````text
There is a bug that seems to occur for large tables.
Query: "| source random records=100 type=rpgcharacters"

Problem: Part of the table header names is swapped with the values in the second row.

Tasks:
1. Find the source of the bug.
2. Fix the bug.
3. Add a test case with the above query to validate it works.
4. Run all test cases.
````

### Prompt 8: Numbers in Multiple Lines

````text
Bug: On large tables, numbers are squashed into multiple lines.
Query: "| source random records=100 type=rpgcharacters"
Cause: CSS class cfwq-format attribute "overflow-wrap: anywhere;"

Tasks:
1. Remove the problemativ CSS attribute.
2. Explain why this attribute was added.
3. If this attribute is required, suggest alternatives without implemementing them yet.
````

### Prompt 9: Manual

````text
Problem A: Developer does not know how to add the Manual content to the HTML page.
Expected A: Simple way to add the manual content and documentation how to add it.

Problem B: Manual Button Only shows a single page in a modal panel.
Expected B: When clicking the Manual Button above the editor, open a modal panel and show the same menu, search and page content as in the Tab "Manual".

Tasks:
1. If not already implemented, provide a simple way for a developer to display the manual.
2. Add an example to the existing documentation in the README.md how to add the Manual to the HTML.
3. Change the Manual button to display a modal panel with the Manuals menu, search and page content.
4. Add test cases for both.
5. Run all the test cases.
````

### Prompt 10: Colors of the Syntax Highlighting

````text
Problem: Colors of Syntax Highlighting missmatch.
Expected: Colors of the original Editor are used, which are defined in the highlight js style highlightjs_darkarmament.css

Tasks:
1. Inspect the styles and colors of the original editor.
2. Recreate the syntax highlighting theme using the dark armament colors with the recommended approach for CodeMirror.
3. Add a test to check that the style is loaded, do not test every single color.
4. Run all tests and check if all are successful.
````

### Prompt 11: Separate CSS File

````text
Problem: CSS is included in the javascript file.
Expected: CSS is delivered in its separate file, added to the dist folder during the build.

Tasks:
1. Change the project to not merge CSS into cfwquery.js.
2. Change the project to merge all related CSS files into ./queryJS/dist/cfwquery.css
3. Change the html page to load the merged file cfwquery.css
4. Do not write additional tests.
5. Execute all tests to validate changes.
````

### Prompt 12: Separate Files for Core and Manual, Bundle

````text
Problem: The manual is a rather big part of the final cfwquery.js.
Expected A: All manual pages and related code is in it's separate file "cfwquery-manual.js". Do not create a separate CSS file for the manual.
Expected B: The short descriptions for the autocomplete are still in cfwquery.js
Expected C: Developer can load cfwquery-manual.js if he wishes to do so or not.
Expected D: The manual button of the editor will open the manual as it is currently implemented if cfwquery-manual.js is loaded, else it will open the github repositories website https://xresch.github.io/CFWQL-JS/ in a new tab.

Tasks:
1. Implement the changes needed to create a separate file dist/cfwquery-manual.js
2. Change the build to rename dist/cfwquery.js to be dist/cfwquery-core.js
3. Implement the changes needed to create a separate file dist/cfwquery-bundle.js, which contains everything needed to run cfwqueryJS, including CSS and dependencies like codemirror.
4. Update the documentation in README.md and add information about the dist files and how to integrate them in a webpage.
5. Validate the changes by executing all tests.
````

### Prompt 13: Results in Fullscreen

````text
Problem: Results are not shown when Editor is in fullscreen mode.
Expected A: Results area is also part of the fullscreen.
Expected B: Editor takes up to 66% of height depending on it's contents, rest is used by result area.

Tasks:
1. Implement the changes to fix the fullscreen problem.
2. Execute all tests.
````

### Prompt 14: Autocomplete Description as Overlay

````text
Problem: Autocomplete description area below editor does not vanish and takes up additional space. This is not the same behavior as in the original Project.
Expected A: Autocomplete description is shown as in the orginial Project: As 50% overlay sticking to bottom of the screen, closing on any click outside or when query is executed to not block the results.
Expected B: The overlay will also work in fullscreen.
Expected C: The overlay will vanish when the manual page is opened.

Tasks:
1. Fix the position and display of the autocomplete description. Do not change other functionality triggered by CodeMirror "show hint".
2. Add tests to check if the overlay works properly.
3. Execute all tests
````

### Prompt 15: Removable Messages

````text
Problem: Messages displayed on the UI are not removable.
Expected: Messages are removable with an "x" button on each message, and removable with a "Remove All" link that also removes the link itself.

Tasks:
1. Implement the improvements.
2. Add tests to check removal with "x" and removal with "Remove All".
3. Check the build by running all tests.
````

### Prompt 16: Download Button by Default

````text
Problem: command display doesn't show download button by default.
Expected: Show download button by default.

Tasks:
1. Implement the changes.
2. Do not create additional tests, run all existing tests to validate build.
````

### Prompt 17: Try it Buttons for All Examples

````text
Bug: Manual - some query examples do not have a Try it Button.
Expected: All CFWQuery code examples have a try button.

Tasks:
1. Find the problem.
2. Fix the problem.
3. Run all existing tests.
````

### Prompt 18: Command parsecsv

````text
Bug: command parsecsv does not work.
Expected A: parsecsv works as in original Project.
Expected B: All example queries of parsecsv in the manual work.

Tasks:
1. Fix the bug.
2. Implement tests for testing parsecsv.
3. Run all tests to verify build.
````

### Prompt 19: Commands chartfields and displayfields

````text
Bug: commands chartfields and displayfields not rendering.
Expected: Both commands should work as in the original project.

Tasks:
1. Fix the bugs.
2. Implement test cases to test the two commands.
3. Run all tests to verify the build.
````

### Prompt 20: Default label of formatquery

````text
Bug: formatquery button is empty
Expected: the button contains a "+" symbol as a default label.

Tasks:
1. Fix the bug.
2. Implement or update a test case to test that default button contains "+".
3. Run all tests to verify the build.
````

### Prompt 21: Default height of the results

````text
- Bug: Sometimes height of results is very small, for example with:
	| source random type=series seriesCount=1
	| set COUNT = random(0, 100, 50) # make series with 50% null values for demonstration
	| forwardfill "COUNT"
	| chart
		by= meta(BY)
		x=TIME
		y=["COUNT"]

- Another Example:
	| source random records=2000
	| remove _source
	| formatrecord 
		[(VALUE >= 80), "cfw-red"] 
		[(VALUE >= 40), "cfw-yellow"] 
		[(VALUE >= 0), "cfw-green"] 
	| sort VALUE reverse=true
	| formatfield 
		VALUE=postfix,"%" 
		VALUE=css,"font-size","24px"
	| display 
		as=statusmap 
		menu=false
		
Expected: The default height of the result container is bigger, so that charts and dateviewer content is better visible.

Tasks:
1. Fix the problem.
2. Implement one or multiple test to verify it works.
3. Run all tests to verify the build.
````

### Prompt 22: Columns after the command mimic

````text
Bug: Second query, the output is expected to have columns "CUSTOM" and "VALUE", but displays the other columns with undefined values.
	| globals multidisplay=3 # display 3 results in one row
	| metadata 
		name="test" # set name of this query
		custom=["A","B","C"] # a custom parameter
	| source random records = 15
	| set CUSTOM = randomFrom(meta(custom)) # use custom parameter
	| keep TIME, LOCATION, CUSTOM
	; # Begin of Second Query
	| metadata 
		custom=["X","Y","Z"] # set metadata for this query
	| mimic name="test" remove=[metadata, keep]  # select query "test" and remove commands "metadata" and "keep"
	| keep CUSTOM, VALUE # define keep for this query
	
Expected: result of second query only shows the filtered columns.

Tasks:
1. Fix the bug.
2. Write a test to check if it works.
3. Run all tests to verify the build.
````

### Prompt 23: Remove Font Awesome

````text
Problem: There is some code that is related to fontawesome(like setting icons), but fontawesome features are not ported from the original Project.
Expected: Fontawesome is not supported.

Tasks:
1. Remove all font-awesome related code.
2. Remove all test verifications that test fontawesome related code.
3. Update manual to exclude fontawesome features.
4. Run all tests to verify build.
````

### Prompt 24: Text as Input for Source Direct

````text
Change: source direct should support different input values.
Expected A: Source direct has an "as" parameter similar to source web, supporting various ways of parsing the input, plus the option "auto": ["auto","csv","html","htmltables","htmltree","http","json","jsonlines","lines","plain","xml","xmltree"]
Expected B: Default of as-parameter is "auto".
Expected C: When as parameter is "auto", query will try to determine if the input is either JSON, CSV or XML, and will fall back to "plain" if it cannot determin the input format.
Expected D: If fallback to "plain" is used, add a message of type Warning that the fallback happened. Add an info message to suggest to the user to set the as-parameter for the source.
Expected E: The Developer API method data() `new CFWQuery(...).data()` can accept Javascript Object, Javascript Arrays and additionally string input for passing CSV and other text based inputs.

Tasks:
1. Implement the changes.
2. Implement tests to test the Expected A to E.
3. Run all tests to check the build.
````

### Prompt 25: Examples in Tabs, Own Data

````text
Situation: index.html page already contains some useful examples that can loaded into the query editor with a click.
Expected A: Tabs should be added to group examples into different categories. Categories are listed below.
Expected B: When clicking a tab, example buttons similar to existing ones are displayed. Buttons load example queries related to that tab into the editor and executes the example query.
Expected C: The Tab "Your Data" will be the default tab, with some example data in the textarea field and an example query in the editor.
List of Tabs:
* Your Data: Contains a textarea and a file upload feature (button and drag and drop) for the user to add his own JSON/CSV/XML/Text data and manipulate it with a query.
* Display: Contains examples for the various option of the commands: display, displayfields.
* Charts: Contains examples for the various option of the commands: chart, chartfields.
* Format: Contains examples for the various formatting commands: - formatfield - formatboxplot - formatcss - formatlink - formatquery
* Sort and Filter: Contains examples for commands: - filter - sort - hide - keep - move - remove - rename - unhide
* Stats: Contains examples for the various stats commands: stats, statsmatrix, aggregate, crates topN
* Compare: Contains various examples for the command resultcompare.
* Web: Contains various examples for the source "web". Make sure you use endpoints that allow CORS.
* Multi Queries & Results: Various examples for working with multiple queries and using commands related to results: resultcompare, resultconcat, resultcopy, resultjoin, resultremove
* Data Analytics & Finance: Contains examples - bollbands - changepoint - crates - decompose - forwardfill - index - movavg - movdiff - movoutlier - movstdev - outlier - percentiles - psar - resultcompare - rsi - score
Tasks:
1. Implement the changes.
2. Add tests to check the tabs are displayed and can be clicked and switched.
3. Add tests cases to check if pasting and uploading data under tab "Your Data" is working.
4. Run all tests to verify build.
````

### Prompt 26: Example Buttons above the Data

````text
Problem: On Tab "Your Data"m the example buttons are below the textarea.
Expected: The example buttons are before the text area.

Tasks:
1. Implement the changes.
2. Do not implement additional tests.
3. Run existing tests to verify build.
````

### Prompt 27: Query History

````text
Problem: Queries vanish when Browser page is refreshed.
Expected A: A history of the last 500 queries is held indefinitely in browser storage per web domain.
Expected B: A history button opens the list in a modal panel displayed with the DataViewer as a table. The table contains two columns with buttons: 1) Execute: Executes the query and displays the results. 2) Edit: Copies the query to the editor for editing.

Tasks:
1. Implement the changes.
2. Implement tests to verify the new feature.
3. Run all tests to verify the build.
````

### Prompt 28: Results of the History as Overlay

````text
Problem A: Buttons in History Table should be last columns to the right.
Expected A: Button columns are the last two columns of the history table.

Problem B: Execute Button should not close the History Modal. 
Expected B: Execute button should execute the query and show the results in a new overlay(Similar to the overlay used for autocomplete description).

Tasks:
1. Fix the problems.
2. Adapt the tests to cover the changes.
3. Run all tests to verify the build.
````

### Prompt 29: Example for Gantt Charts

````text
Problem: Tab Chart >> Example Gantt does not show proper gantt chart.

Tasks:
1. Change example code to following:
```
# NOTE: the command formatboxplot might be more sufficient for larger data sets.
| source random type=batchjobs seriesCount=1 records=10
| chart
	type = gantt
	by = [SERVICE, NAME]
	x = START # start time in epoch milliseconds
	y = END
	height = "400px"
```

2. Adapt tests if necessary
3. Run all tests to verify build.
````

### Prompt 30: Print View without Scrollbars

````text
Bug: Print View displays a scroll bar in some cases and hides data in the scrolling when using Ctrl+P.
Expected: No Scroll Bars for tables on print view.

Tasks:
1. Find a query that reproduces the problem.
2. Write a test and check if the problem is catched.
3. Fix the problem.
4. Run the new test to check if the problem is fixed.
5. Run all tests to verify the build.
````

### Prompt 31: Document How to Extend the Query Language

````text
(Note: I reverted all the changes from the last prompt, too much additional code. Redoing this with adjusted prompt)
Problem: Developers do not know how to extend the query language.
Expected: API for extending the query language is documented for sources, commands and functions.

Tasks:
2. Document additional info to existing docu in README.md on how to extend with custom sources, commands and functions using the existing registery:
	- CFWQueryRegistry.registerSource(new source(null));
	- CFWQueryRegistry.registerCommand(new command(null));
	- CFWQueryRegistry.registerFunction(new func(null));
	- And a short example on how to implement the respective interfaces.
3. If any code changes have been done, add tests cases if changed code is not already covered.
4. Run all tests to verify build.
````

### Prompt 32: Y-Axis Adapts to the Values

````text
Bug: ymin = null should make the yaxis adapt to the values, but it doesn't.

Example Query with Bug:
# Bollinger Bands: moving average with an upper and a lower limit
| source random type=trading seriesCount=1 records=200
| sort TIME
| bollbands by=NAME field=CLOSE period=20 precision=5
| chart
	by = NAME
	x = TIME
	y = [CLOSE, 'boll-upper', 'boll-movavg', 'boll-lower']
	ymin = null
	pointradius = 0
	height = "400px"
	
Tasks:
1. Check how it was done in the original Project.
2. Fix the bug.
3. If possible write a test to verify the change.
4. Run all tests to verify the build.
````

### Prompt 33: Tab with the GitHub Repositories

````text
New Feature: Add New Tab in Nav Bar "Get From Github" and list github repositories:
	- Repo of the query language: https://github.com/xresch/CFWQL-JS
	- Original Project which runs the query language serverside: https://github.com/xresch/CoreFramework
	- Recommended Server Solution with more sources and Dashboarding: https://github.com/xresch/EngineeredMonitoringPlatform
	
Tasks:
1. Impement the changes.
3. Add a small test to check if the new tab exists.
4. Run all tests to verify the build.
````

### Prompt 34: Page Freezes while a Query is Running

````text
Problem: Page is freezing when executing long running queries.

Example Query with problem:
# The next days in Zurich
| source web
	url = "https://api.open-meteo.com/v1/forecast?latitude=47.37&longitude=8.54&hourly=temperature_2m,precipitation&forecast_days=5"
| unbox hourly replace=true
| maparrays time, temperature_2m, precipitation name="HOUR"
| unbox HOUR replace=true
| unbox HOUR replace=true
| rename temperature_2m="Temperature (°C)" precipitation="Precipitation (mm)"
| set time = timeparse("yyyy-MM-dd'T'HH:mm", time)
| chart
	type = area
	x = time
	y = ["Temperature (°C)", "Precipitation (mm)"]
	ymin = null
	pointradius = 0
	height = "400px"

Tasks:
1. Generate an svg path for a cog icon and add it as a CSS class.
2. Inspect the original Project and see the loading animation it adds to the result area while the query is executing.
3. Add the cog icon with a spinning animation and text "Loading ..." in the result area of the editor.
4. Fix the freezing for the editor "Execute" button.
2. Add tests to check the new functionalities.
3. Run all tests to verify the build.
````

### Prompt 35: fieldsMatching() with Commands like Remove and Move

````text
Bug: function fieldsMatching() does not work everywhere, for example it does not work in combination with commands remove or move
Expected: fieldsMatching() works as in original Project.

Example Query With Problem:
| source random records=10000	# create random records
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
	fieldsMatching("_A") = ['css', "background-color", "purple"]

Tasks:
1. Inspect the original Project for differences, find a fix for the problem.
2. Implement a fix.
2. Add tests to check the fieldsMatching() is working with other commands like remove, move, keep, hide and unhide.
3. Run all tests to verify the build.
````

### Prompt 36: Files for the Tests of Sources, Commands and Functions

````text
Rename file: \queryJS\test\js\fieldsmatching.test.js
to \queryJS\test\js\queryfunctions.test.js

Rename file: \queryJS\test\js\fieldcommands.test.js
to \queryJS\test\js\querycommands.test.js

Create File: to \queryJS\test\js\querysources.test.js

Restructure: Move tests from other files that are testing query sources, commands and functions to the respective files.
````

### Prompt 37: Comments in the Test Files

````text
Problem: Human readability and structure of test files is not sufficient.
Expected: Better comments for test files, similar to original Project comments.

1. Before every "describe()" make sure a javadoc style block comment is added with description:
```
/*****************************************************************************************************
 * {description}
 *****************************************************************************************************/
```

2. Before every "it()" Add a comment about what it test in the following style:
```
//================================================================
// {description}
//================================================================
```

3. Inside of longer "it()" blocks, group code in sections using comments as follows:
```
//-------------------------------------------
// {few words}
```
````

### Prompt 38: Time Zone of the Function now()

The prompt was generated by the AI on request, and shortened by the owner.

````text
(Prompt generated by AI)
Change: Add the parameter "useClientTimezone" to the function now()

Problem: The function now() always formats the time in the time zone of the client, while earliest(), latest() and timeformat() use UTC by default. The same moment can therefore be displayed with different hours.
Expected: now() works on the same basis as the other time functions.

Tasks:
1. Implement the parameter. Only change now(), not the other time functions.
2. Update the manual page of now(): syntax, description of the parameter and examples.
3. Check all queries in the manual and on the example page that use now() with a format, and add the parameter where the time of the client should be displayed.
4. Document the difference to the Java project in PORTING.md.
5. Add tests to queryfunctions.test.js: default, true, false, without format and with an offset. Use a client time zone that is not UTC, else the tests would not notice a difference.
6. Run all tests to verify the build.
````

### Prompt 39: Time Zone of the Browser by Default

````text
Problem: time functions are by default formatting time as UTC, what can be confusing for the user.
Cause: Original Java project(running a web server) has two sources of timezone: Browser and Web Server, and server timezone had priority. New JS project only has one source of timezone, which is the browser.
Expected A: When no format is given, time functions return time in milliseconds which is expected to be UTC epoch time.
Expected B: When a format is given, format the time with the timezone of the browser.
Expected C: The parameter "useClientTimezone" is changed to "useUTC" and is false by default.

Tasks:
* Implement the changes.
* Update the documentation.
* Change the tests to verify the changed functionality.
* Run all tests to verify the build.
````

### Prompt 40: Formats in the Examples of the Time Functions

````text
Problem: Issues in time function examples.
Problable Cause: Switch from Java to Javascript based formatters.

1. Fix Issue(found in man page of function now): "MMMMM" does not work, change to "MMMM". Check other manual pages for same issue.
MonthName=now("MMM / MMMM")    # placeholders for month names >> "Nov / November"
````

### Prompt 41: Debug Information as a Table

````text
Problem: Debug Information on parser error should be rendered as a query result table like regular results.
Expected: Debug information is shown like in original Project.

Query with Problem:
| source random records=100 ;!;

Tasks:
* Check how it is done in the orignal Project.
* Implement the changes.
* Add a test to check that the debug info created properly.
* Run all tests to verify the build.
````

### Prompt 42: Search and Filter of the Manual

````text
Problem: Manual - Search filters the menu but on content, not being very useful for humans.
Expected A: Like in the original Project, there are two fields for filtering: Filtering the menu and Searching contents.
Expected B: Field "Search Manual" searches through page content, and displays search results similar to the original Project, with clickable headers in the search results to open the page.
Expected C: Field "Filter Menu" filters the menu page list titles and ignores case as in the original Project.

Tasks:
* Check how it is done in the orignal Project.
* Implement the changes.
* Add a test to check Expected A to C.
* Run all tests to verify the build.
````

### Prompt 43: Open Points of the Original

The answers to two open points: a test that failed by chance (`testParameterPlaceholderSubstitution`), and the license of `XRCSV.java`.

````text
Question 1: Fix it.
Question 2: License EPL was removed in XRCSV.java, you can change it to MIT.
````

### Prompt 44: Aliases in the Manual

````text
Problem: Manual: Command Aliases are not listed in the page list, like it is done in the original Project.
Expected: Command aliases are listed in the manual page list and their page links back to main command page.

Tasks:
* Check how it is done in the orignal Project.
* Implement the changes.
* Add a test to check the command aliases are shown in the menu page list and link back to the main command page.
* Run all tests to verify the build.
````

### Prompt 45: Fixed Numbers in the Tests

````text
Problem: Hardcoded number of commands and aliases in test, making tests hard to manage.
Expected: Test cases will not break when number of commands, aliases, function or sources change.

Problematic Line:
// 68 commands and 14 aliases
assert.equal(pages.filter(entry => entry.type === "COMMAND").length, 82);

Tasks:
1. Modify test cases to remove hardcoded numbers.
2. Run all tests to verify the build.
````

### Prompt 46: Examples for Objects, Arrays and Time

````text
New Feature: Add more Example categories tabs for "Objects & Arrays" and "Time" and example buttons to load queries.

Tasks:
1. Impement the changes.
2. Add tests to check the new functionalities.
3. Run all tests to verify the build.
````

### Prompt 47: Readable Examples File

````text
Problem: File examples.js is very hard to read for beings operatoring a human body made of flesh.
Expected: File example.js can easily be understood by existences of non-digital nature.

Tasks:
1. Solve the problem.
2. Run all tests to verify build.
````

### Prompt 48: Readable Scripts and JSON Files

````text
Improve the readability of the following files.
Make use of the comment style as already used for test files:

`scripts/test-browser.mjs`
`scripts/check-gates.mjs`
`scripts/test-browser-examples.mjs`
`scripts/bootstrap/make-mapping.mjs`
`docs/porting.json`
`package-lock.json`
````

### Prompt 49: Warning in the Query History

````text
Problem: User not informed that query history will vanish on clearing browser cache.
Expected: User is informed.

Tasks:
1. Add Warning text above table in history modal panel, that it is only stored in browser cache. User should keep important queries saved in another place.
2. Run all tests to verify build.
````

### Prompt 50: Links to the Pages of the Manual

````text
Problem: Manual pages cannot be linked.
Expected A: Parameter( e.g. cfwqueryPage={category}|{page}) are added to url to link to manual pages.
Expected B: When manual is closed, hidden or removed from HTML, parameters are removed.
Expected C: When cfwquery-manual.js is not loaded, link to the manual page on https://xresch.github.io/CFWQL-JS/

Tasks:
* Add manual page to url to be able to open specific pages with link.
* Add an index-noManual.html for testing the linking to the online version.
* Add tests to check Expected A to C.
* Run all tests to verify build.
````

### Prompt 51: Fewer Test Files

````text
Improvements: Project structure

Tasks:
* Move test in manuallinks.test.js to test file that contains the other tests for the manual.
* Move tests in history.test.js to editor.test.js
````

### Prompt 52: Examples for Debugging

````text
New Examples: Add a new Example Category "Debugging" with examples.

Tasks:
* Add the new Category with examples.
* Run all test to verify build.
````

### Prompt 53: Change Examples for Debugging

````text
Change Examples for Debugging:
- Remove "Result of Every Step"
- "Remove "fields(): List all Fields"
- Rename "Look at One Record" to "Inspect JSON"
- Check manual page "Cheat Sheet" section "Debugging and troubleshooting" and add missing examples
````

### Prompt 54: Example "Comment /*"

````text
Change Example "/* */ Turn Off a section" to "Comment /*"

Example query:
```
# To check what a query is doing up to a certain point, you can disable a whole section using "/* */" comment style.
#The ending "*/" is not mandatory if you want to comment everything until the end of the query.
# Tip place cursor on the "/*" line and use Alt + Up/Down to move it around
| source random
| set INDEX = INDEX * 5
/*
| filter LIKES_TIRAMISU == true
| stats	by=[TIME, FIRSTNAME] count()
| display as=csv
```
````

### Prompt 55: Manual Page of max()

````text
Problem: function max() manual example Wrong comment:
	# returns the average of all numbers of all fields
	MAX_OBJECT=max(object)

Expected: comment is explaihing what max does.

Task: Change the comment.
````

### Prompt 56: Example "Auto Interval"

````text
New Example: Tab: Charts - Example "Auto Interval"

Example Query:
| source random records = 3000
| execute intervalpoints(200) # set max number of datapoints
| crates
	name=CRATE
	by=TIME
	type=time
	step=interval() # interval calculated based on selected timeframe and intervalpoints
	timeunit=intervalunit() # unit calculated based on selected timeframe and intervalpoints
| stats
	by=[CRATE, LIKES_TIRAMISU]
	SUM=SUM(VALUE)
| nullto value="undecided" fields=LIKES_TIRAMISU
| chart
	by=[LIKES_TIRAMISU]
	type=bar
	x=CRATE
	y=SUM
	multichart=true

Tasks:
* Add the example
````

### Prompt 57: Links to Queries

````text
Problem: Links to website with queries cannot be shared, plus buttons start to take too much space.
Expected A1: There is a editor button svg CSS icon link symbol that copies a link to clipboard with the current url plus parameter cfwquery={Query} that opens the same page and puts the query from the link into the first editor found on the page.
Expected A2: There is a short info popup that says "Link Copied to Clipboard" when the button is clicked.
Expected B: Change the editor button Manual to have a csv css icon Book symbol.
Expected C: Change the editor button History to have a csv css icon History symbol.
Expected D: Change the editor button Fullscreen to have a csv css icon Fullscreen/Exit Fullscreen symbol, depending on which mode is active.

Tasks:
1. Implement the changes.
2. Implement tests for Expected A1 and A2. Make sure to test that links are working.
3. Run all tests to verify build.
````

### Prompt 58: Fewer Files for Links

````text
Project Structure: Too many files.
- Remove "src/editor/QueryLink.js" and add the code to "src/editor/CFWQueryEditor.js" instead.
- Remove "src/render/PageAddress.js" and add these function to an existing javascript utility library, or move them to "src/editor/CFWQueryEditor.js"
````

### Prompt 59: Example for sourceWebResponse()

````text
Problem: sourceWebResponse() example not working because of CORS.
Expected: Uses an example where also

Tasks:
1. Fix manual Example for sourceWebResponse() with a working example that also uses pagination and sourcepage().
2. Use the new example as a test case.
3. Use the new example for examples Category Web with title "Pagination check Response"

Query with Error:
| source web
	as = "http"
	method = "GET"
	url = "https://www.xresch.com/page/"+sourcepage()
	pagination = true
	pageinitial = 1
	page = message( extractBounds(sourceWebResponse().body, 'page/', '/" >Older Posts') ) # extract next page, stop if not found(null)
	pagemax = 10
	pageend = (sourceWebResponse().status >= 400  # stop pagination if status is bad
			OR contains(sourceWebResponse().body, "blog-post-title") == false ) # stop pagination if body does not contains the string
````

### Prompt 60: Fix calculations

````text
fix  the following:
| 1 | median() | With an even count, the middle value is rounded to the decimals of the data | median([1,2]) = 2, should be 1.5 |
| 2 | corr() | Rounds in between to 6 digits, so large numbers (e.g. times) give nonsense | 0.0004 instead of 1; even 1.118, which is impossible |
| 3 | corr() with arrays | Values of earlier records are included in later ones | 1, 0, 0.33 instead of 1, -1, 1 |
| 4 | corr() with nulls | A null counts as 0 instead of the pair being skipped | 0.53 instead of 1 |
| 5 | ^ | Decimals of the exponent are cut off, negative exponents give an error | 4 ^ 0.5 = 1, should be 2 |
| 6 | / | Keeps only 3 more decimals than the input | 1/3000 = 0 |
````

### Prompt 61: Fix bollbands and psar

````text
Fix the following:
| 7 | `bollbands` | Band width drops suddenly after period 20, then keeps growing | Factor 2.0 at 20, 1.05 at 21, 5.0 at 100; usual is about 2 |
| 8 | `psar` | The starting trend reads the high values as low values | Starts at 20 instead of 15 |
| 9 | `psar` with `precision=1` | The acceleration 0.02 is rounded to 0 | PSAR never moves |
````

### Prompt 62: Fix decompose, perc(), movstdev and topn

````text
Fix the following:
| 10 | `decompose` | The first records without a trend count as 0 in the seasonal average; a trend of exactly 0 sets everything to 0 | 6.125 instead of 7 |
| 11 | `perc()` | Rounding error picks the next higher value for some counts; decimals like 99.9 are cut to 99 | 60% of 1 to 25 = 16, should be 15 |
| 12 | `movstdev population=true` | Has no effect (already known) | |
| 13 | `topn others=true` | The last record is missing in "Others" (already known) | 3 instead of 5 |
````

### Prompt 63: Fix precision

````text
Fix if not already fixed:
- **14. `movstdev`, `movdiff`, `bollbands`, `stdev()`:** it counts all digits, e.g. 570 instead of 569.848.
````

### Prompt 64: Fix decimals of rsi, index, avg() and score

````text
Fix the following:
- **15. `rsi`, `index`:** two decimals are lost, e.g. RSI 70.5 instead of 70.464. With `precision=0`, RSI is only 0 or 100.
- **16. `avg()` on arrays:** `precision` is ignored, it always uses 3 decimals.
- **17. `score`:** always rounds to 2 decimals.
````

### Prompt 65: Results instead of errors

````text
Fix if not already fixed:
**Errors instead of a result**
- `index` if the first value is 0
- `score` if the weights add up to 0 or a value is null
- `outlier` if all values are null
- `decompose` with two nulls in a row
````

### Prompt 66: Fix differences in percent

````text
Fix these:
- `movdiff` and `resultcompare` show a rise from -10 to -5 as -50%.
- `movdiff` returns null instead of -100% when a value drops to 0.
````

### Prompt 67: Improve rsi, avg() and changepoint

````text
Fix or improve the following:
- `rsi` returns 100 for constant values (often 50), and uses one change less than the period.
- `avg()` without any numbers returns 0 instead of null.
- `changepoint` can report a change a few records too early, and never finds one with a sensitivity of 2 or more.
````

### Prompt 68: Improve movoutlier and percentiles

````text
Improve the following:
- `movoutlier` finds nothing if more than half of the values in the window are equal. Its manual page also names the wrong method (IQR instead of modified Z-score).
- `percentiles` gives equal values different percentiles.
````

### Prompt 69: Features in the README

````text
Task: Document features of the query language at the beginning of the README.md.
````

### Prompt 70: Header comments

````text
Improvement: Add Header comment with details.
Expected A: All javascript files have a header comment with description of the file.
Expected B: information about used ai, author and license is present.
Expected C: Copyright year is set to 2027
Expected D: For classes in runtime folder, do not add "Reto Scheiwiller" as the author and do not change copyrights, but add ai info.
Tasks:
1. Add the comments, do not implement tests.
2. Run existing tests to verify build.

Example Header Comment:
```
/**************************************************************************************************************
 * {Description for file}
 *
 * @ai-provider {ProviderName}
 * @ai-model {ModelName}
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
```
````

### Prompt 71: No comments in the built files

````text
Implement the following improvement:
| 1 | Leave comments out of the built file (they stay in the source code). 413 KB of them are empty comment blocks | 761 KB | 0 KB | None; the code stays identical |
````

### Prompt 72: Copyright in the built files

````text
Remove "Copyright (c) 2020 xresch" from the dist file headers.
````

### Prompt 73: Less random data

````text
Do the following:

1. Remove the 15 unused lists: about 32 KB. No query changes. Only someone's own extension could miss them. Also remove accociated methods that would return this data to avoid confusion, except where the data can be replaces by e.g. the country data list.
2. Store the field names of the country data only once: about 17 KB. Today "CapitalLatitude" and the other names are repeated 244 times. All countries stay; rounding the coordinates to 2 decimals (about 1 km) saves another 2.5 KB.
3. Shorten the seven long RPG lists (titles and name parts) to 100 entries each: about 17 KB. There are still plenty of combinations, but names repeat a bit more often.
````

### Prompt 74: Repeated methods in the base classes

````text
Sounds good, implement the suggested changes.

Suggested Changes:
I would move the identical methods into the two base classes `CFWQueryFunction` and `CFWQueryCommand`, so each command and function only keeps what is special about it. I tried this on an in-memory copy of the built file, and nothing in the project was changed. It saves about **85 KB (47 KB after minification, not the 61 KB I estimated before)**.

All 185 commands and functions still returned the same names, tags, descriptions and manual pages. I haven't run the full tests against it, because that needs the real change.

## 1. The base class gets the shared code
Today these methods only throw "has to be implemented". In `src/core/CFWQueryFunction.js` they would become:

```js
uniqueName() { return this.constructor.FUNCTION_NAME; }

getTags() { return new TreeSet(this.constructor.TAGS); }

descriptionHTML() {
	return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+this.uniqueName()+".html");
}

supportsAggregation() { return false; }

aggregate(object, parameters) { /* not supported by default */ }
```

`this.constructor` is the class of the actual function, so `abs` finds its own `FUNCTION_NAME`.

## 2. Each function gets shorter
`CFWQueryFunctionAbs.js` loses its constructor and the five methods above. It also needs four fewer imports:

```js
export class CFWQueryFunctionAbs extends CFWQueryFunction {

	static FUNCTION_NAME = "abs";
	static TAGS = ["math"];

	descriptionSyntax() { return CFWQueryFunctionAbs.FUNCTION_NAME+"(number)"; }
	descriptionShort() { return "Returns the absolute value of a number."; }
	descriptionSyntaxDetailsHTML() { /* unchanged */ }
	execute(object, parameters, unevalParams) { /* unchanged */ }
}
```

Functions that differ, like `sum()`, keep their own method, which replaces the one of the base class.

## 3. Commands work the same way
`CFWQueryCommand.js` also gets a helper for the loop that 26 commands repeat today:

```js
uniqueNameAndAliases() { return [this.constructor.COMMAND_NAME]; }

autocomplete(result, helper) { /* keep default */ }

setAndValidateQueryParts(parser, parts) { this.parts = parts; }

addAssignments(parser, parts) {
	for(const part of parts) {
		if(!(part instanceof QueryPartAssignment)) {
			parser.throwParseException(this.getUniqueName()+": Only parameters(key=value) are allowed.", part);
		}
		this.assignmentParts.add(part);
	}
}
```

In a command like `bollbands`, 10 lines become one:

```js
setAndValidateQueryParts(parser, parts) { this.addAssignments(parser, parts); }
```

## What each step saves

| Step | Methods removed or shortened | Saves now | After minification |
|---|---|---|---|
| `descriptionHTML()` | 176 | 29.6 KB | 20.4 KB |
| `getTags()` becomes `TAGS` | 181 | 15.7 KB | 5.8 KB |
| `uniqueName()`, `uniqueNameAndAliases()` | 159 | 11.9 KB | 6.4 KB |
| `supportsAggregation()`, `aggregate()`, `autocomplete()` | 260 | 10.7 KB | 5.9 KB |
| `setAndValidateQueryParts()` | 45 | 9.0 KB | 4.5 KB |
| Constructors that only call `super()` | 181 | 8.5 KB | 4.2 KB |

## What to watch out for
- **Four functions keep their `descriptionHTML()`:** `globals`, `meta`, `param` and `randomFrom`. Otherwise the manual pages of `g()`, `m()`, `p()` and `randomFrom()` are empty.
- **Tags have to be plain texts** like `"math"`, not `_CFWQueryCommon.TAG_MATH`. That class isn't loaded yet when `TAGS` is created, and the page would fail to start.
- **The quality gate has to change:** it expects every Java method in the same JavaScript file, so it would also have to accept methods from the base class.
- **Forgotten methods are noticed less easily:** a new function without `aggregate()` no longer shows an error.

## My recommendation
Start with `descriptionHTML()`, the names and the constructors. That is 50 of the 85 KB, and these methods contain no logic of their own. The downside is that about 180 files change and look less like the Java version, so it's only worth it if you no longer compare them side by side often. Should I implement all of it, or only this first part?
````

### Prompt 75: Smaller build, constants for descriptions, shorter names

````text
Implement the following changes, I have removed some suggestions and also changed some of the renamings:

## Changes to the build only

| # | Idea | Saves | Downside |
|---|---|---|---|
| 1 | Minify only the external libraries in the bundle (1,423 → 593 KB) | **830 KB** in the bundle | None for your code, which stays readable |
| 2 | Indent with tabs instead of spaces | **74 KB** in core and bundle | None |
| 3 | Store the manual pages in backticks, so quotes and line breaks need no escaping | **21 KB** in manual and bundle | None |

## Changes to the source code

| # | Idea | Saves in the core | Downside |
|---|---|---|---|
| 6 | Remove 104 methods that nothing in the project seems to call | 12 KB | Each needs a check, as someone's extension could use them |
| 7 | Turn 546 description methods into constants like `TAGS` | 11 KB | About 180 files change; overlaps with the renames |
| 9 | Remove 39 of 53 loggers that are never used | 2.5 KB | None |

## Shorter names

| Name now | Shorter name | Uses | Saves |
|---|---|---|---|
| `descriptionSyntaxDetailsHTML` * | `syntaxDetails` | 186 | 2.7 KB |
| `descriptionSyntax` * | `syntax` | 190 | 2.0 KB |
| `COMMAND_NAME` * | `NAME` | 261 | 2.0 KB |
| `FUNCTION_NAME` * | `NAME` | 226 | 2.0 KB |
| `descriptionShort` * | `summary` | 203 | 1.8 KB |
| `addProperty` * | `addProp` | 316 | 1.2 KB |
| `isNumberOrNumberString` | `isNumeric` | 84 | 1.1 KB |
| `newFromJsonElement` | `ofJson` | 88 | 1.0 KB |
| `getAsString` * | `asString` | 310 | 0.9 KB |
| `getAsJsonArray` | `asArray` | 72 | 0.5 KB |
| `getAsBigDecimal` | `asDecimal` | 83 | 0.5 KB |
| `getAsJsonObject` | `asObject` | 69 | 0.5 KB |
| `throwParseException` | `failAt` | 29 | 0.4 KB |
| `formatterDefinitionArray` | `formatterList` | 31 | 0.3 KB |
| `getAsBoolean` | `asBoolean` | 104 | 0.3 KB |
| `isBoolOrBoolString` | `isBoolLike` | 34 | 0.3 KB |
| `getAsInteger` | `asInteger` | 70 | 0.2 KB |
| `supportsAggregation` * | `canAggregate` | 23 | 0.2 KB |

- **Names marked with \*:** they appear in the README chapter about extensions, so existing extensions would stop working.
- **Already in use:** `NAME` and `isNumeric` exist elsewhere in the code, so I would check those for conflicts first.
- **Little effect on downloads:** with gzip, all the renames together save only 0.6 KB, because compression already handles repeated names well.
- **Class names:** shortening the prefixes, like `CFWQueryFunctionAbs` to `FnAbs`, would save another 6 KB.
````

### Prompt 76: Minified files

````text
Improvement: for each of the js dist files, a ".min.js" and ".min.js.map" should be created when building the project.For CSS a ".min.css" file should be created.

Tasks:
1. Add the minifaction to the build.
2. Change the html files to use the minified files.
3. Add a index-bundle.html which uses the bundled js file.
4. Run all tests to verify the build.
````

### Prompt 77: Version in the names of the files

````text
Improvement: dist files should have version numbers.
Expected: Version number starting with 1.0.0 should be added to the dist files.

Tasks:
1. Make the version number configurable.
2. Change the build to add the version to the dist files.
3. Run all existings tests to verify build.
````


## Open Points

- **Cookbook:** note 41 asked for a page with the cookbook from `ServletQuery.java`. It has not been created.
- **Defects of the Java project:** the notes and `docs/PORTING.md` describe defects of the original, also about security. They have been found by reading the code, and have not been changed in the Java project.
