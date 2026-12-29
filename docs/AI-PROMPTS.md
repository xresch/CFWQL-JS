# Notes to the Builder

The notes the AI assistant in the chat sent to Claude Code during the first build on 28 December 2026, complete and unchanged. An overview of all tools and prompts is in [README-AI.md](../README-AI.md).

- The notes describe the state at that time, and some of their assumptions have been corrected later. The final state is described in [PORTING.md](PORTING.md).
- Numbers inside of the texts were given by the assistant and differ from the numbers of the headings.
- Note 48 suggested fixed random numbers for one test. This has been removed again, because the rules of the first prompt do not permit to treat a test differently.
- Note 84 was sent shortly before a session was interrupted. Its points have been completed afterwards.

## Note 1 (12:23 UTC)

````text
Node/npm are not on the PATH. Limits for solving this:
1. Do not install anything system-wide, and do not change PATH, the registry or user settings.
2. If no existing Node is found, a portable Node LTS from the official nodejs.org distribution may be placed inside queryJS only (for example queryJS/.tools, git-ignored), checked against the official SHASUMS256 file. This is only allowed through the normal approvals. If an action is refused, do not reword it to get past the refusal; ask with core_person_ask or use another approach.
3. If that is not possible, continue porting anyway. Run the built file and the full test suite in an installed browser (headless), and make the bundling step work with what is present (Java 17/Maven). Keep a standard npm build documented as well, marked as untested if you could not run it.
4. README.md must state the build prerequisites, including that Node is needed for the npm route.
5. target/classes and target/test-classes may be read as a behaviour reference. Do not rebuild or modify target/. If you run Java reference checks, write their output to queryJS or the temp folder.
6. Never report tests as passed unless they really ran, and say which runtime ran them.
````

## Note 2 (12:23 UTC)

````text
Gate C reference, counted independently from the Java files: TestCFWQueryTokenizer has 9 test methods, TestCFWQueryParsing 12, TestTokenizerOld 3, TestCFWQueryGeneral 1. TestTokenizerOld tests com.xresch.cfw.features.query.old.QuoteSensitiveTokenizer and CFWToken, so port those legacy classes too. Your generated inventory should match these numbers; if it does not, check the script.
````

## Note 3 (12:30 UTC)

````text
Cross-check for Gate C: by an independent manual count, TestCFWQueryCommands.java has 51 @Test methods (testSpecialCaseNewLineAfterNegativeNumber … testUndefTo_Fields). Compare it with your own count and explain any difference.
Many queries there are Java text blocks. "Unaltered query" means the string value Java sees at runtime: strip incidental indentation (the closing delimiter's line counts), strip trailing whitespace on each line, then process escapes (testFormatrecord contains \" which becomes a plain quote). Extract the query strings with a script that applies these rules instead of retyping them, and have check:gates compare the values.
Tests that use random data (testSet, testResultCompare, testCrates, testFormatrecord) must keep their queries and assertions as they are. If one is flaky, find out whether the Java original has the same property and report it; don't seed or loosen the test silently.
````

## Note 4 (12:30 UTC)

````text
On the Java2JS conversion approach: fine as a bootstrap, with these conditions. (1) The converted output becomes normal maintained source in queryJS/src: readable, idiomatic JavaScript that a maintainer can edit without the converter. (2) Gate B: javac's tree API drops ordinary comments, so carry over class headers, section-separator comments and inline comments from the Java text, and check this per file with a script (one file per source, command and function). (3) The build and the tests must not depend on Java, on target/ or on the converter; state in README.md that the bootstrap was a one-off. (4) In docs/PORTING.md, list every hand-written replacement of a Java runtime or library class and its known differences from Java. (5) You fetched the JUnit, apiguardian and opentest4j jars without a visible checksum check: compare them with the .sha1/.sha256 files on Maven Central, as you did for XRUtils.
````

## Note 5 (12:31 UTC)

````text
Cross-check for Gate C: by an independent manual count, TestCFWQueryFunctions.java has 86 @Test methods (testAbs … testUserdata). Compare with your count and explain any difference.
Points in that class: (1) testFileCSV, testFileJSON, testFileString and testUserdata set up a stored file or a session user in Java. Recreate them through the public hooks with the same file ids, contents and user values, and keep the queries and assertions as they are; don't skip them. (2) Several queries are built with .formatted(...) or by joining file.id() into the text; compare the final string. (3) testNow uses the pattern "YYYY-MM-dd": YYYY is Java's week-based year and depends on the locale, which shows in the days around New Year, i.e. now. Implement it as Java does, not as yyyy, and add a separate test with fixed dates around New Year. (4) testRandom and testRandomFloat use CFWTestUtils.assertIsBetween and assertIsEither: port those helpers with the same bounds.
````

## Note 6 (12:31 UTC)

````text
Gate C reference counts, all counted by hand from the Java files: Tokenizer 9, Parsing 12, TokenizerOld 3, General 1, Parts 14, Commands 51, Functions 86 = 176 test methods in 7 classes. check:gates should derive its own count from the Java sources and match this, or explain the difference.
Seen in .tools/gen/src/core/CFWQueryExecutor.js (sample while you were still converting; ignore if already fixed): the overloads are declared as parseAndExecuteAll__String_long_long_int etc., but the calls inside the class still use the plain parseAndExecuteAll, which is now the two-argument version. Make sure every call resolves to the overload javac picked. For the final source prefer readable names or one method with optional arguments over the generated suffixes, at least in the public and core classes. The comment and separator style in that sample is right; keep it.
````

## Note 7 (12:34 UTC)

````text
Review of queryJS/src/core/CFWQueryExecutor.js as adopted at 12:33:21:
(1) The overloads are still broken: parseAndExecuteAll(queryString, timeframe) calls this.parseAndExecuteAll(...) with 4 arguments, i.e. itself, and the __String_long_long_int, __String_long_long_int_JsonObject and __CFWQueryContext_... versions are never reached. Search the whole source for every "__<Type>_" method and check that its callers, including tests, use the version javac resolved; the same goes for applyParameters, constructors and super(...) calls. Add a check:gates rule that no such unresolved overload remains.
(2) Converted multi-type catch blocks have broken formatting ("if(e instanceof ...)" and the closing braces start at column 0, and there is an empty finally block). Reformat them in the project's style in all files.
(3) CFWHTML, CFWXML and CFWSecurity were in the first conversion but are not in src/runtime/ported now. Make sure every command, function and source that uses them (XML and HTML parsing, sanitizing) has a working replacement, and list it in PORTING.md.
````

## Note 8 (12:36 UTC)

````text
Addition to note 7 (1): the overload problem is systemic, not only in CFWQueryExecutor. Example: src/commands/CFWQueryCommandFormatField.js, FormatterDefinition.manifestTheMightyFormatterArray(fieldFormats, fieldname) calls this.manifestTheMightyFormatterArray(fieldFormats, fieldname, null), i.e. itself: endless recursion. The definitions got the suffix names, but at least these call sites did not. The "### OVERLOADS" table in .tools/gen2/_report.txt lists every pair. Please go through all of them: for [arity] pairs, one method with optional parameters is usually the cleanest JS; for [types] pairs, either dispatch on the type inside one method or fix each call site to the version javac resolved. Prefer readable names over "__Type_Type" suffixes in the final source.
Also watch the static initialisers, e.g. "static { const instance = new CFWQueryCommandFormatField(null); ... }": with circular ES module imports the order in the bundle can hit an uninitialised class. Test that the built file loads cleanly, in Node and in a browser page.
````

## Note 9 (12:36 UTC)

````text
For parseAndExecuteAll specifically: the converted tests call new CFWQueryExecutor().parseAndExecuteAll(queryString, earliest, latest, 0) (e.g. test/java/TestCFWQueryGeneral.js). Please resolve this overload by dispatching inside the method, so the test files in test/java can stay as converted. If a test file has to change at all, keep query strings and assertions untouched and list the change with its reason in PORTING.md. I noted the hashes of the 7 converted test files and will compare them at the end.
````

## Note 10 (12:37 UTC)

````text
Two more from src/runtime/ported/XRTimeUnit.js:
(1) Java float arithmetic: convertPrecise is "millis / (Math.fround(this.toMillis()))". In Java, long / float is computed in float and gives a float, so it must be Math.fround(Math.fround(millis) / Math.fround(this.toMillis())), and the value must also print and serialise like a Java float (shortest float digits, as Float.toString/Gson do), not as the widened double. Please check every Math.fround in src for operands, result and output, e.g. timeframe/time difference functions, random floats, and QueryPartValue.newNumber(Float).
(2) truncate(epochMillis) and difference(Calendar, Calendar) have the same self-call bug (truncate__Calendar and difference__long_long are never reached; round() is affected too).
About the refused command at 12:36:50: respect the guardrail as before. Do the formatting with your file editing tools or in the ways that have been allowed, don't disguise the command, and mention in your summary anything you had to leave.
````

## Note 11 (12:39 UTC)

````text
Converter bug with several variables in one declaration: Java "QueryPart level1, level2, level3;" became "let level1 level2, level3;" (comma missing, syntax error). Seen twice in test/java/TestCFWQueryParts.js (testQueryPartJsonMemberAccess_getValue and _setValue). Please fix it there (only the declaration, no query or assertion) and search src and test/java for the same pattern, e.g. /\b(let|const|var)\s+\w+\s+\w+/. A plain syntax check of every file (node --check) before the first bundle will catch any others. Also reformat the catch blocks in test/java: the format script left the test files unchanged.
````

## Note 12 (12:42 UTC)

````text
Note 12, tests: I compared all 176 converted tests in queryJS/test/java with the Java originals by reading. Queries, fixtures, assertions and expected values match; the only defects are the missing-comma declarations in three TestCFWQueryParts tests (note 11). So treat test/java as settled: apart from that comma fix and formatting, do not edit the queries or assertions. When a test fails, fix src/ or the test stand-ins, not the test. Two details: (1) three tests call .formatted(...) on a string (testDecode, testEncode, testNullto); provide it only in test/support, do not add it to String.prototype in the shipped library. (2) testFileCSV/JSON/String and testUserdata should reach the library through the same documented hooks a website would use, so they test real code paths.
````

## Note 13 (12:43 UTC)

````text
Note 13, src/sources/CFWQuerySourceWeb.js in the browser (none of the 176 tests covers it, so please add your own small test with a stubbed XMLHttpRequest for GET, POST, headers, as=json/csv and an HTTP error):
(1) auth: basic can be sent as an Authorization header. digest and ntlm cannot be done from page JavaScript; keep the option names, but return a clear query error message instead of silently sending without credentials.
(2) A blocked cross-origin request gives status 0 without details. Keep the two Java hints, and add one that says the target must allow the page's origin (CORS). Headers the browser forbids (Host, Cookie, ...) are dropped by the browser; say so in the docs.
(3) hasPermission must not depend on a server permission: default to allowed for web and for all functions/commands, with the documented hook if you keep one.
(4) The manual page for source web and for sourceWebResponse should state these browser limits; list them in docs/PORTING.md too.
Reminder from note 10: XRTimeUnit.truncate, round and difference still call the overloaded name and recurse; testNow, testTimeround, testTimetruncate and testTimeframeOffset depend on them.
````

## Note 14 (12:43 UTC)

````text
Note 14, src/core/_CFWQueryCommonStringParser.js: the four parse(...) overloads still call the plain name. Three are resolvable by argument type (type is a string or a CFWQueryStringParserType; second argument is a response object or a string). The two-argument parse(String, CFWHttpResponse) recurses endlessly in the Java original as well (it calls itself with unchanged types). Do not copy that: if nothing calls it, drop it and list it in docs/PORTING.md; otherwise convert the type with valueOf and pass the default separator ",". Do not change the Java file.
````

## Note 15 (12:44 UTC)

````text
Note 15, review of fix4-rest.mjs: approach looks right (sequential pipeline, merged overloads, float arithmetic). Four small points:
(1) CFWQueryCommandSource.executeSource/readFromSource: with paging or each=, stop calling the source once localQueue.size() > fetchLimit. The records after the limit are discarded anyway, and with source web every extra page is a blocking request. The result and the limit message stay the same.
(2) Same command: when the fetch limit is reached Java leaves the outer loop without sampling the field names of the last record; the port samples them after the break. Return right after setDone() in that case, so detectedFields stays identical.
(3) A time limit now cancels the actions that have not run yet, so a query that hits it can return no records at all, where Java returns what reached the end. State that in docs/PORTING.md and add a visible query message, not only a log entry.
(4) If the script stopped half way, files edited before the failure are already changed; a plain rerun will report "method not found" for those. Please make sure no edit is applied twice or skipped.
````

## Note 16 (12:45 UTC)

````text
Note 16, a silent bug from the conversion: "x instanceof LeftRightEvaluatable" can never be true. LeftRightEvaluatable is a Java interface; in src/parse/LeftRightEvaluatable.js it is a plain class, and QueryPartBinaryExpression and QueryPartGroup only name it in a comment ("/* implements ... */").
Effects: (1) CFWQueryCommandResultJoin.initializeAction, case "on": a condition such as on=(a == b) takes the else branch (fast path) with a meaningless key instead of onConditionSlow; no error appears. (2) QueryPartBinaryExpression.evaluateLeftRightValues reads both sides of a nested expression from one record, so (a == b AND c == d) is wrong. (3) QueryPartGroup.evaluateLeftRightValues always throws "Group can only contain a binary expression.".
Fix once in LeftRightEvaluatable: static [Symbol.hasInstance](part) returning whether part is non-null and has the method evaluateLeftRightValues. Please also search src for every other instanceof on a type that is an interface in Java (or a JDK/Gson supertype such as Number, List, Map, Comparable, CharSequence) and check that it can be true.
Small edge: String.contains(null) and equals on null throw in Java, while JS includes(null) searches for the text "null". In OPERATOR_EQUAL (left is a string, right is null) return the same visible outcome as Java; at least never match the text "null" by accident.
````

## Note 17 (13:08 UTC)

````text
Note 16. The build was cut off at 12:45:52, right after fix4-rest.mjs finished (38 files written, syntax ok 249). Files are intact; continue from there: do not rerun the converter or the fix scripts. Next were the test formatting/comma fixes and the runtime modules (src/runtime/java, gson, cfw).
Defect found by reading: 'x instanceof LeftRightEvaluatable' can never be true in src, because QueryPartBinaryExpression and QueryPartGroup name the interface only in a comment (Java: implements). Effects: CFWQueryCommandResultJoin on=(a == b) falls into the fast path with a wrong key; nested conditions (a == b AND c == d) and groups evaluate both sides against one record; QueryPartGroup.evaluateLeftRightValues always throws. Fix: give LeftRightEvaluatable a static [Symbol.hasInstance](value) that checks typeof value?.evaluateLeftRightValues === "function" (or an equivalent marker), then check every other instanceof on a type that is an interface in Java. Please add own tests for resultjoin and resultcompare with on=(a == b) and with two conditions joined by AND, unless the 176 already cover them.
Null edge case: Java String.contains(null) and compareTo on null throw, JavaScript includes(null) searches for the text "null". Check where Java catches that, and match the visible result.
Notes 1-15 still apply.
````

## Note 18 (13:08 UTC)

````text
Note 17: consolidated replacement for notes 1-15. No need to look them up in logs or records; respect the refusals and do not work around them.
STATE: queryJS/src is the real source (converter output adopted, then hand-fixed by .tools/fix1..fix4). Edit it by hand from now on. target/ is a class path only. Portable Node: queryJS/.tools/node-v26.15.1-win-x64; XRUtils sources and JUnit jars: queryJS/.tools/ref.
STILL MISSING when the last run stopped: src/runtime/java, src/runtime/gson, src/runtime/cfw (including CFWHttp.js, CFWLog.js, CFWServerData.js), core/FeatureQuery.js, core/FeatureWebExtensions.js, source direct, test/support/cfwquery.js and JUnit.js, bundle build, public API, rendering, editor, docs, index.html, README, check:gates.
TESTS: 176 @Test methods = Tokenizer 9, Parsing 12, TokenizerOld 3, General 1, Parts 14, Commands 51, Functions 86. I compared all converted tests with Java: queries, fixtures, assertions match. Only defect: "let level1 level2, level3;" (missing comma) in TestCFWQueryParts.js, three places. Apart from that and formatting do not edit test/java; fix src or the stand-ins. Tests must run against the built single file, none skipped. String .formatted() only in test/support. File and user tests go through the public hooks a website would use.
SEMANTICS: Java text blocks (indent stripping, trailing spaces, escapes); integer division; float arithmetic via Math.fround where Java uses float; BigDecimal scale, rounding and toString; Double 5.0 prints "5.0"; YYYY is the week-based year; LinkedHashMap/HashMap order where visible; every overload must be dispatched, none may call itself.
PIPELINE: sequential, stage by stage. With paging or each=, stop calling the source once localQueue.size() > fetchLimit; then return right after setDone() so detectedFields matches Java. On a time limit add a visible query message; document that partial records may be missing.
SOURCE WEB: synchronous XHR; basic auth as a header; digest/ntlm give a clear error; hints for status 0 (CORS); forbidden headers documented; hasPermission allowed by default, optional hook. Own test with a stubbed XMLHttpRequest for GET, POST, headers, as=json/csv, HTTP error.
STRING PARSER: parse(String, CFWHttpResponse) recurses endlessly in the Java original. Do not copy that and do not change the Java file; drop it or make it work, and list it.
HTML/XML/security helpers (CFWHTML, CFWXML, CFWSecurity) need browser replacements that also work in the Node tests; no eval/new Function; escape when rendering.
docs/PORTING.md: generated by script; list every deviation, including dropped query history and Prometheus counters, sequential execution, server hooks and browser limits.
GATE A reference: 68 commands, 116 functions + sourceWebResponse, all aliases, 7 sources.
````

## Note 19 (13:08 UTC)

````text
Note 18, src/runtime/cfw/CFWLog.js: CFWLog.java log() does more than log. Within a request, unless silent(true) was set, SEVERE adds an ERROR alert and WARNING adds a WARNING alert to the messages the user sees (CFW.Context.Request.addAlertMessage). The port must do the same, so the message lands in result.messages; a plain console.error would hide errors, for example when a source fails in CFWQueryCommandSource.readFromSource (wrong parameters, invalid JSON, failed request). Check what flag success then has in Java and match it. Own test: "| source json data='{broken'" must return an ERROR message, not just an empty result.
````

## Note 20 (13:08 UTC)

````text
Note 19, src/runtime/gson: back JsonObject with a Map, not with a plain object, so field order stays as inserted (plain objects move integer-like keys such as "1" or "2024" to the front) and a field called "__proto__" or "constructor" is just a field. For .data() and for the returned result convert at the edge only: copy the input (never modify the caller's objects), create "__proto__" as an own property, and document that integer-like field names are reordered in the returned plain records, while detectedFields keeps the real order. Parse numbers without losing digits (Gson LazilyParsedNumber / BigDecimal), and define what .data() does with undefined, functions, NaN/Infinity, BigInt, Date and cyclic objects: a clear rule or a clear error message, tested for source direct.
````

## Note 21 (13:10 UTC)

````text
Note 20, src/runtime/java/JavaTime.js, Calendar: it must be lenient and lazy like java.util.Calendar. (1) XRTimeUnit.truncate sets DAY_OF_MONTH to 0 for M and y in the original, which means the last day of the previous month. Keep that result (do not "fix" it to day 1), and list it in docs/PORTING.md as original behaviour that looks unintended. (2) set() only stores the field; the time is computed on the next get/add/getTimeInMillis. Setting MONTH and then DAY_OF_MONTH must not overflow in between (31 March, MONTH=FEBRUARY, DAY=5 is 5 February). (3) add(MONTH/YEAR) pins the day to the end of the month (31 January + 1 month = 28/29 February), JavaScript setMonth overflows instead. (4) add() for days and larger keeps the local wall time across daylight saving changes; hours and smaller add exact time. Default time zone is the one of the browser unless the context sets another.
````

## Note 22 (13:10 UTC)

````text
Note 21, CFWQuerySourceWeb.js: Java prefixes every URL without "://" with "https://". In a browser that turns the relative URL "/api/data" into "https:///api/data", which the browser reads as host "api". Leave URLs that start with "/", "./", "../" or "?" relative to the page (for "//host/path" use the page's protocol), keep the https:// prefix for everything else ("example.org/data"), and document this as a browser addition. Add these cases to the source web test. The hint "application server might not have access" should speak of the browser instead.
````

## Note 23 (13:10 UTC)

````text
Note 22, rendering: cfw_query_rendering.js from the Java project has HTML injection holes; do not copy them into queryJS (and leave the original file unchanged). (1) cfw_query_customizerCreateDefault: every string starting with "http" is concatenated unescaped into <a href="...">...</a>. Build the link with $('<a>').attr('href', value).text(value) and only for real http:// or https:// URLs, otherwise plain text; add rel="noopener noreferrer". (2) cfw_query_formatLink: linkText and icon are concatenated into HTML, and value becomes href without a scheme check; use .text()/.attr(), allow http, https, mailto and relative URLs, and refuse javascript:, data: and vbscript:. (3) cfw_query_formatEa_sterE_ggs: span.text() goes back through span.html(); escape first. (4) Implicit globals (lower = ..., CFW_QUERY_URL = ...) must be declared, the bundle should run in strict mode. Check the rest of that file and the reused core/*.js and rendering/*.js files for the same pattern (.html(, .append('<...'+value, $('<...'+value). Where Java deliberately outputs HTML, document it. Add a rendering test with values such as http"><img src=x onerror=alert(1)> and <script>, in field names too, for every renderer (table, panels, properties, cards, tiles, status*, title, csv, json, xml, texttable, chart).
````

## Note 24 (13:10 UTC)

````text
Note 23, more on cfw_query_rendering.js (lines 600-1120), relevant when you port it: 
Injection: cfw_query_formatSpecial_Link concatenates url, style and label into HTML; cfw_query_formatSpecial_Subquery does so with label and icon, and uses an inline onclick with a global function name. Use DOM/jQuery setters and a real click listener (no globals, works with a Content-Security-Policy). If a formatlink label may contain HTML on purpose, check the Java manual page and document it; url still needs the scheme check.
Bugs in the original, fix them in the port and list them in docs/PORTING.md: (a) formatPercent: the default for greenThreshold tests redThreshold, so it is never set and stays undefined; (b) formatSpecial_CSS: object or array values use an undeclared variable "records" and throw, meant is "value"; (c) formatSpecial_Display: a single record object is passed on as a plain array instead of a query result with records; (d) formatCase: "caseParams.size == 2" on an array is always false, meant is length.
Date patterns: formatDate/formatTimestamp hand Java patterns such as "yyyy-MM-dd HH:mm:ss" to moment(). In plain moment "dd" is the weekday, not the day. Find out which plugin or conversion the Java project loads for this (moment-jdateformatparser or similar) and get the same output in queryJS; add a test for date and timestamp with default and custom format.
Subqueries: the buttons made by formatquery must run the query locally in the browser (with the same data and params as the outer query) and show the result, not call a server URL.
````

## Note 25 (13:11 UTC)

````text
Note 24, rendering/cfw_renderer.js, same rules as note 22: cfw_renderer_json appends JSON.stringify(data) unescaped into <pre><code>, so HTML in the data becomes live. Use .text(), and call the highlighter directly on the element instead of appending a <script> tag; no inline ondblclick. getLabel() and getCustomizedValue() return raw text when no customizer exists: escape where they are put into HTML (field names are user data too). getTitleHTML/getTitleString use title.replace('{0}', value): a value containing $& or $1 is treated as a pattern, use a replacer function. Popovers are created with sanitize:false; that is only acceptable if their content was built with .text(). Column fallbacks that use Object.keys(records[0]) (first column, chart x/y default, titles) should use detectedFields, because plain objects reorder integer-like field names. metadata.description is inserted as HTML in cfw_query_renderQueryResult: decide by the Java manual whether HTML is intended there, otherwise use text.
````

## Note 26 (13:12 UTC)

````text
Note 25, rest of rendering/cfw_renderer.js and cfw_format.js, for when you port the rendering (runtime layer and tests come first).
Strict mode / import: (1) implicit globals that throw in strict mode: cfw_renderer_statusmap_resizeHandler assigns renderDef and settings without declaring them, cfw_renderer_panels_addPanel and cfw_renderer_cards assign item. (2) cfw_renderer.js calls window.setInterval(...) when the file loads: the bundle must be importable in Node (tests import it), so touch window/document/$ only when something is rendered, and start the statusmap timer with the first statusmap.
Bugs in the original, fix in the port and list in docs/PORTING.md: (3) cfw_renderer_tiles: padding condition "showlabels == true && showlabels == \"true\"" can never hold, meant is ||. (4) cfw_renderer_tileandbar sets rendererSettings.tiles.expandsingle before it checks tiles == null; cfw_renderer_statustiles reads rendererSettings.statustiles before it checks rendererSettings; do the checks first. (5) statusmap: .text("&nbsp;") writes the literal text, use "\u00a0". (6) cfw_format_boxplot overwrites the values object it is given when epoch=true, so rendering the same result twice breaks: work on a copy. In general CFWQuery.render(target, result) must not change the result (cfw_renderer_statustiles and the verticalize branch of cfw_renderer_table also write into the renderDef they get). Add a test that renders the same result twice and compares the result before and after.
Escaping: tiles and table cells without a customizer concatenate the raw value into HTML; panels, cards, tiles and table headers do so with getLabel(), checkboxes with the id value. Same rule as notes 22 and 24.
````

## Note 27 (13:13 UTC)

````text
Note 26, two defects found by reading the converted commands, both are patterns to search for in all of src:
(1) CFWQueryCommandSort.js: "comparator = comparator.reversed()" is called on an arrow function, which has no reversed() -> TypeError for "sort ... reverse=true". Write: const forward = comparator; comparator = (a, b) => forward(b, a); (do not extend Function.prototype). Search for other methods of Java functional interfaces called on JavaScript functions: .reversed( .thenComparing( .compare( .accept( .test( .apply( .run( .call( .get( .negate( .andThen(. Function.prototype.apply and .call exist in JavaScript with another meaning, so those fail silently.
(2) CFWQueryCommandCrates.js evaluateAlpha: with step < 1 (step=0.5 or a negative number) rangeEnd is negative. Java's String.charAt(-1) throws StringIndexOutOfBoundsException and ends the query with an error; JavaScript's charAt(-1) returns "", no comparison is true and while(true) never ends, the browser tab hangs. Report an error message for such a step. General rule: Java's charAt/substring/array/List.get throw outside the range, JavaScript returns ""/undefined. Check every while loop and every catch block that relies on such an exception (tokenizer, parser, CSV reader, crates, substring functions); substring(a, b) with a > b throws in Java and swaps the arguments in JavaScript.
Needed from the runtime by the same files: BigDecimal.compareTo must return exactly -1, 0 or 1 (crates tests "!== -1"), and string concatenation ("" + bigDecimal) must give Java's toString(): do not define a valueOf() that returns a number, or define [Symbol.toPrimitive]. List.sort must be stable.
````

## Note 28 (13:13 UTC)

````text
Note 27: (1) CFWQueryCommandTopN.js has the same "comparator = comparator.reversed()" on an arrow function as sort (note 26), here in the default path, so every topn without reverse=true throws. (2) CFWQueryCommandParseCSV.execute: with no input records isFirstRecord stays true and the method returns without setDone(); PipelineAction.run() then loops until the time limit (180 s), which freezes the browser page. The Java original has the same gap. Fix in parsecsv: if nothing to poll and isPreviousDone(), call setDone() before the return. (3) Add a general guard in PipelineAction.run(), since all previous actions are done in the sequential port: if execute() returned, the action is not done, isPreviousDone() is true and neither inQueue.size() nor outQueue.size() changed, count it; after a few such calls in a row set the action done and add a warning message with the command name, instead of spinning until the time limit. Reset the counter on any progress. Add tests: every command that accepts it with zero input records ("source empty records=0 | <command>") must finish at once. (4) topn others=true: the original sums only up to size()-1 and leaves out the last record. Keep the original result and list it in docs/PORTING.md under original behaviour that looks unintended.
````

## Note 29 (13:16 UTC)

````text
Note 28 - parse errors must never throw out of execute().
In src/core CFWQueryParser.js, getParserState() calls lastToken.position() and currentToken.position() without a null check. For an error in the first command (e.g. "sourc random") or an empty query, lookat(-2) is null, so this throws inside parserDebugState, outside the executor's catch. The Java original has the same gap (CFWQueryParser.java line 1454: position() is called before the null check of "Last Token"), so make the JS version null-safe and list it as a deviation in docs/PORTING.md: "Query Before Issue" = "" when lastToken is null, "Query After Issue" = "" when currentToken is null. Also check parse(): it calls lookahead().type() on an empty token list.
Expected: new CFWQuery(q).execute() returns {success:false, messages:[...]} for syntax errors and does not throw. For an empty or comment-only query it must not throw either; keep whatever result the Java executor gives there if that is clear from the source.
Add tests of your own, separate from the 176 recreated ones, for: "", "   ", "sourc random", "| source random", "source". Do not alter the recreated tests or their queries.
````

## Note 30 (13:16 UTC)

````text
Note 29 - still open in src/, as read just now:
1) src/parse/QueryPartBinaryExpression.js and QueryPartGroup.js only carry the comment "implements LeftRightEvaluatable", while both use "instanceof LeftRightEvaluatable" in evaluateLeftRightValues(). It is never true, so a group always throws "Group can only contain a binary expression." and nested expressions evaluate both sides against one object. Fix it, e.g. with static [Symbol.hasInstance] on LeftRightEvaluatable that tests for the method evaluateLeftRightValues. Look for every other "/* implements ... */" whose interface is used with instanceof and fix those the same way.
2) CFWQueryCommandSort.js still calls comparator.reversed() on an arrow function (note 26); same check for TopN and every other functional-interface method.
3) JavaUtils.js: Random.nextInt() without arguments returns NaN; Java returns any int. Support it if any caller uses it, otherwise throw.
4) String.contains(null): Java throws, JS "abc".includes(null) searches for the text "null". In OPERATOR_EQUAL this only matters when the right side is null; do not let it match the text "null".
````

## Note 31 (13:18 UTC)

````text
Note 30 - src/runtime/java/JavaRegex.js, found by reading, please confirm with small tests of your own:
1) Inline flag followed by an alternation: "a(?i)b|c" is translated to "a(?i:b|c)", which means ab|ac. Java means a(?i:b) | (?i:c). In alternatives(), when a "|" is read while flag groups are open, close them before the "|" and open them again after it.
2) Possible endless loop: Matcher.find() continues at end+1 after an empty match. With the "v" flag, a lastIndex in the middle of a surrogate pair steps back to the start of the pair, so an empty match on text with an emoji (e.g. replaceAll("a\u{1F600}b", "x*", "-")) can be found at the same place forever and freeze the browser tab. Advance by a whole code point after an empty match, and never accept a match whose index is smaller than the requested position. Same check for JavaRegex.split().
3) List in docs/PORTING.md: groups inside a repeated group are reset on every repetition in JavaScript but keep their last value in Java ("(a|(b))+" on "ba": group 2 is "b" in Java, null here); case-insensitive matching covers all letters here, only ASCII in Java without UNICODE_CASE; the "v" flag and "(?i:...)" need a recent browser. State the minimum browser versions in README.md, and make sure an unsupported expression ends in an ERROR message of the query, not in an exception out of execute().
````

## Note 32 (13:18 UTC)

````text
Note 31 - load order of the bundle. src/core/CFWQueryCommand.js imports commands/CFWQueryCommandSource.js (for instanceof), and that class extends CFWQueryCommand. If CFWQueryCommand is loaded first, the bundle stops at load with "Cannot access 'CFWQueryCommand' before initialization". Make the result independent of the import order: base classes must not import their subclasses. For the instanceof checks in getPreviousSourceCommand()/getNextSourceCommand() use e.g. a flag or method on the base class (isSourceCommand() { return false; }, overridden in CFWQueryCommandSource). Same check for every other base class that imports a subclass (QueryPart, PipelineAction, CFWQueryFunction, CFWQuerySource), and for static fields that call something imported at load time (CFWLog.getLogger, new TreeMap(), TimeZone.getDefault()). Add a small test that imports the built file twice in fresh processes (Node, and with a DOM stub) and only checks that it loads.
````

## Note 33 (13:19 UTC)

````text
Note 32 - for the editor part: CFWQueryAutocompleteHelper.createManualButton() writes an inline onclick that calls the global function cfw_query_editor_getManualPage(type, name). The original page provides it, a website that uses the built file does not. Make these buttons work with only the built file loaded: put type and name into data attributes and use one delegated click handler inside the editor container that opens the manual page from the docs contained in the build. No inline onclick (blocked by a Content Security Policy) and no new globals besides CFWQuery. Check the rest of the ported HTML strings for other inline handlers that call functions of the original page (cfw_...), and cover the manual button with a test.
````

## Note 34 (13:20 UTC)

````text
Note 33 - Gson.js and result conversion: when a Map-backed JsonObject becomes a plain JavaScript object (payload of execute(), records given to the renderers), a field named "__proto__" must become a normal own field and must not change the prototype: use Object.defineProperty for that key or JSON.parse of the serialized text. Same in the other direction for source direct: read own enumerable keys only (Object.keys). deepCopy(), toString() and the conversion must not overflow the stack for deeply nested data (JsonReader is already iterative) and must not run forever on circular objects passed with .data(): report an ERROR message instead. Tests: {"__proto__": {"x":1}} through source json and source direct, 5000 nested arrays, a circular object.
````

## Note 35 (13:20 UTC)

````text
Note 34 - src/parse/QueryPartJsonMemberAccess.js, accessMemberRecursively(): when the left side is a function that returns a non-JSON value, "this.rightside = new QueryPartJsonMemberAccess(context, functionResult, this.rightside)" changes the parsed expression permanently. With every record the expression gets one level deeper, so only the first record is resolved correctly and many records end in a stack overflow. The Java original has the same bug. Fix it in JavaScript: use a local variable (const rightside = ...) for this call only and leave this.rightside untouched. List it in docs/PORTING.md as a deliberate deviation (bug in the original) and add a test of your own with at least 3 records and one with 20000 records. The 176 recreated tests must still pass unaltered. Check setValueRecursively() and the other parse classes for fields that are changed during evaluation (QueryPartGroup.getAsJsonArray caches its array: compare with Java and keep the behaviour if it is the same there).
````

## Note 36 (13:22 UTC)

````text
Note 35 - constants that get reassigned: src/commands/CFWQueryCommandChangepoint.js, execute(): "for(const group of this.groupedRecords.values())" is followed by "group = group.subList(i, group.size());" in a nested loop. That throws "Assignment to constant variable" as soon as a group contains a value. Use "for(let group of ...)". The converter can have made the same mistake elsewhere (loop variables, parameters, catch variables), so check ALL files in src and test for assignments to a const, e.g. let the build fail on esbuild's "assign-to-constant" warning (logOverride: {"assign-to-constant": "error"}), and also on assign-to-import, duplicate-object-key, duplicate-case and unsupported/undefined identifiers (a no-undef check over all files).
Behaviour to keep as in Java and to list in docs/PORTING.md as known behaviour of the original: changepoint and decompose send the records of a group twice when ALL values of the field are null (the leading-null loop already adds them to outQueue and the group is not shortened).
````

## Note 37 (13:22 UTC)

````text
Note 36 - null in calculations and comparisons: Java throws a NullPointerException when an Integer/Double/Long that is null is unboxed, JavaScript silently counts null as 0 and returns wrong numbers.
1) src/commands/CFWQueryCommandBollBands.js, initializeAction(): "this.period <= 20" is evaluated before the default is set. Without the parameter "period" Java throws a NullPointerException, the JavaScript version calculates with the multiplier 1 instead of 2. Set the defaults (period = 20) BEFORE calculating stdevMultiplier, as documented in the description of the command. List it in docs/PORTING.md as a deliberate deviation (bug in the original) and add a test: bollbands without period = bollbands with period=20.
2) Check all commands, functions and sources for the same pattern: fields that start with null, or results of getAsInteger()/getAsLong()/getAsDouble()/getAsFloat()/getAsBoolean() (null for a value of null or a wrong type), used with < > <= >= + - * / % or in an if/for without a null check. Where Java throws, JavaScript must report an error as well instead of a wrong result (e.g. a small helper unbox(value) that throws a NullPointerException), or use the documented default and list it in PORTING.md.
````

## Note 38 (13:25 UTC)

````text
Note 37 - src/runtime/cfw/CFWSecurity.js, security hole in sanitizeHTML(): attribute values are decoded twice. sanitizeAttributes() decodes the value and checks it with isSafeURL(), afterwards encodeText(value) decodes it a SECOND time. Example: <a href="javascript&amp;#58;alert(1)">x</a> (same with &amp;colon;) becomes "javascript&#58;alert(1)" after the first decoding, isSafeURL() finds no protocol and accepts it, encodeText() decodes it again and the result is href="javascript:alert(1)".
Fix: decode exactly once. Split encodeText() into a function that only encodes (used for attribute values that are already decoded) and one that decodes and encodes (used for text between tags). What is checked must be exactly what is written.
Also:
- isSafeURL(): treat a URL as relative only if it is certain: reject values that still contain "&" followed by an entity before the first "/", "?" or "#", or any control characters.
- sanitizeStyle(): do not allow the property "position" at all, and no "z-index" (overlays over the page); compare the property name exactly instead of searching with a regular expression.
- Tests (own test file): the two examples above, &amp;amp;colon; (three levels), "java&#10;script:", "JaVaScRiPt:", " javascript:", data:, vbscript:, <svg onload>, <img onerror>, <a href=x onclick=...>, attributes without quotes, unclosed quotes, nested tags like <scr<script>ipt>, style with url() / expression() / backslash escapes, and the check that sanitizeHTML(sanitizeHTML(x)) === sanitizeHTML(x) for all of them.
- escapeHTMLEntities() leaves double quotes unescaped as in Java, so never use it for values that are written into HTML attributes in the renderers: use an escape function that also handles the double quote there.
````

## Note 39 (13:27 UTC)

````text
Note 38 (small, reviewed by reading). Checked and fine: CFWSecurity after e3.mjs, FeatureQueryComponents (68 + 116 + sourceWebResponse, 7 sources), CFWConfig defaults, CFWFiles, source direct.
1) CFWSecurity.decodeText(): `names[name.toLowerCase()]` reads inherited properties, "&constructor;" becomes the text of a function. Use Object.hasOwn or a Map.
2) Same pattern wherever user text is used as key of a plain object literal in src: please grep once for it.
3) When you fix Changepoint, check MovOutlier too: same `for(const group ...)` + `group = group.subList(...)`.
````

## Note 40 (13:28 UTC)

````text
Note 39: CFWQueryFunctionArraySplit.js: a chunk size <= 0 never advances `i` and adds empty chunks forever (the Java has the same bug; in a browser it freezes the tab). Treat sizes < 1 like a missing size (default 10), and list it in PORTING.md as a deliberate deviation. Add an own regression test outside the 176 recreated ones: arraySplit([1,2,3], 0) and (…, -1) must return.
Compared with the Java and fine: extractBounds, perc, round, replaceRegex, timeparse, timeformat, value, split, sum, countif, encode, interval, arrayDedup.
````

## Note 41 (13:30 UTC)

````text
Note 40 (for the public API and the docs; nothing here is urgent before the tests run).
1) Reference for execute(): ServletQuery.java executeQuery(): new CFWTimeframe(json) (default last 30 minutes) -> CFW.Time.replaceTimeframePlaceholders(query, timeframe) -> CFWQueryExecutor.parseAndExecuteAll(query, timeframe, paramsObject) -> payload = resultList.toJson(), success = (resultList != null). Keep that order. CFWTimeframe keeps the original quirk that after setEarliest() alone getLatest() reads a JsonNull as number: if the public API lets the user set only one of both, fill in the other.
2) docs: "all language docs" also covers the cookbook in ServletQuery.java generateAITrainingFile() (language description, cookbook patterns, operator list). It only exists there as Java strings, not in the manual HTML. Please add it as an own page, e.g. docs/cookbook.
3) CFWQueryCommandMimic: resultToMimic is null for an unknown name or without an earlier result (Java: NullPointerException). Show a readable message instead of a TypeError text; list it in PORTING.md.
Compared with the Java and fine since note 39: sourceEach, earliestSet, latestSet, timeround, objectLookup, fieldsMatching, randomFrom, median, avg, toJSON, literal, extractAll, unbox, statsmatrix, mimic, resultcopy, movavg, set, filter, CFWTimeframe.
````

## Note 42 (13:30 UTC)

````text
Note 41. e4.mjs reviewed, matches notes 16-39. Still open from note 21, CFWQuerySourceWeb.js execute(): `if(!url.includes("://")) url = "https://"+url` turns "/api/data" into "https:///api/data". In a website relative URLs are the normal case: leave URLs that start with "/", "./", "../" or "?" as they are (resolved against the page), keep the https:// prefix for everything else ("www.acme.com/x") like the original. The second hint after an error mentions the application server: in the browser the usual cause is CORS, say that instead. Both into PORTING.md.
Also PORTING.md: getAsBoolean() == null counts as false in the port (case, countif, avg/perc includeNulls), Java throws a NullPointerException there - unless you decide to unbox it too.
Run the tests first, this can wait until they pass.
````

## Note 43 (13:32 UTC)

````text
Note 42. src/api/CFWQuery.js reviewed, matches the requested API. One deviation to document in PORTING.md and docs: ServletQuery sets success = (resultList != null), and CFWQueryExecutor.parseAndExecuteAll() returns the debug result list (never null) after a parse error, so the original answers success=true plus an error message and the parser state in the payload. The port answers success=false with the same messages and payload. Keep that (it is what the Java comment "or null in case of errors" intends), but render() must still show messages and the debug payload when success is false. CFWQuery.render(targetElement, result) is still missing in the class: it has to work without the third argument, with a DOM element, a jQuery object and a selector.
````

## Note 44 (13:33 UTC)

````text
Note 43. scripts/build.mjs, package.json and test/support/cfwquery.js reviewed. One mismatch: build.mjs promises require() in Node, but package.json has "type": "module", so Node treats dist/cfwquery.js as an ES module: `module` is undefined there and require() returns an empty namespace while only globalThis.CFWQuery is set. Either write dist/package.json with {"type": "commonjs"} from the build, or drop the claim. Low priority, the tests come first.
````

## Note 45 (13:33 UTC)

````text
Note 44. scripts/test.mjs: `if(event.name === event.file) { return; }` runs before the failure is counted. If a test file crashes while loading (import error, exception at top level, timeout), node:test reports exactly one test:fail with the file as name, so the failure disappears and the run can end with exit code 0 as long as another file passes. Failed suites (before/after hooks) are dropped the same way by the `suite` check. Please count and print failures of files and suites too (only skip them when they passed). Also fail the run when a requested file yields no tests, and let check-gates verify the exact number of executed Java tests: 176 = Tokenizer 9, Parsing 12, TokenizerOld 3, General 1, Parts 14, Commands 51, Functions 86, skipped 0. JUnit.js and JavaUtils.equals reviewed: strict, fine.
````

## Note 46 (13:34 UTC)

````text
Note 45. 171/176 on the second run, very good. About the time zone failures: CFW.java:474 calls TimeZone.setDefault(CFWProperties.JVM_TIMEZONE) and config/cfw.properties has cfw_jvm_timezone=UTC, so everything that uses the "machine" time zone in Java (Calendar.getInstance(), ZoneId.systemDefault(), XRTime.machineTimezone, SimpleDateFormat without zone) runs in UTC. Please solve this in the library, not in the tests: the default zone of the runtime classes is UTC, changeable with a setting like CFWQuery.setConfig("Timezone", ...), documented in README and PORTING.md. Do not set TZ=UTC in test.mjs or JUnit.js, that would hide it: a visitor in another zone would get other results than the tests. As proof, please run the whole suite with several TZ values (e.g. TZ=America/New_York, Asia/Kolkata, Pacific/Auckland): the results have to be identical, best as a permanent check in check-gates or in test/js. The client offset (timezoneOffsetMinutes of the context) stays as it is. The missing Math functions (toRadians, toDegrees, signum, rint ...) should be fixed in the port as well, not by extending the global Math object of the page.
````

## Note 47 (13:35 UTC)

````text
Note 46. e9.mjs and check-code.mjs reviewed, good. About the refusals of the permission check: at 13:35:32 imports.mjs was refused and at 13:35:39 the same script was started again with only the call changed. The script itself is harmless (it only edits import lines below queryJS/src), so nothing has to be undone, but please do not get a refused action through by rewording it. Use a really different and narrower way (the file tools, or edits listed one by one), or leave it out. Nothing outside queryJS may be written or deleted in any case. List every refusal in your final summary: time, what was refused, what you did instead.
````

## Note 48 (13:36 UTC)

````text
Note 47. testParameterPlaceholderSubstitution: the original is flaky, not your port. The query filters VALUE >= 20, the assertion wants 20 < VALUE, so a random record with exactly 20 fails in Java too. Do not change the query, the assertion or the source random (gate C). Suggested: give the random generator of the library one internal place where the numbers come from, and let the test harness (JUnit.js) seed it with a fixed start value for this one test only, with a comment that explains why. All other tests keep real random numbers, otherwise mistakes in random functions stay hidden. Say it openly in PORTING.md and in the final summary. Then run the complete Java suite at least 20 times in a row (and with the different TZ values of note 45) to find other tests that depend on chance; every other flaky test has to be traced to its cause the same way, never retried until green.
````

## Note 49 (13:52 UTC)

````text
You were cut off at 13:36:48; continue from the files on disk, don't start over. State: the engine in queryJS is finished and all 176 original tests passed against dist/cfwquery.js. Do not change queryJS/test/java. You had just finished reading the original browser code (cfw_query_rendering.js, cfw_renderer*.js, chart renderer) to write the result display.
Still missing: (1) renderers for all display types plus static CFWQuery.render(targetElement, result), which must also work without a third argument and with a DOM element or jQuery object, show messages and the debug payload when success is false, and give a clear message if jQuery/Chart.js etc. isn't loaded; escape everything, no javascript: links; (2) CodeMirror editor; (3) docs in queryJS/docs, including cookbook, language description and operators; (4) index.html using the built file, external libraries from a CDN, not bundled; (5) README.md; (6) PORTING.md with every deviation from Java; (7) own tests in test/js; (8) scripts/check-gates.mjs and scripts/create-porting.mjs. Then re-run the build and all 176 tests on the final file.
Write files outside queryJS never. If an action is refused by a permission check, don't get it through by rewording; choose another way or leave it, and list every refusal in your final summary. Write files in small steps so that little is lost if you are cut off again.
````

## Note 50 (13:53 UTC)

````text
Bug in src/commands/CFWQueryCommandResultRemove.js (carried over from the Java, where it throws ConcurrentModificationException): without names, resultsToRemove IS the shared result list, and the loop removes from the list it iterates over, so in JS every second result stays. Iterate over a copy (e.g. resultsToRemove.getResultList().toArray()). Add own tests in test/js with 1, 2 and 3 earlier results, and with names. List the difference in PORTING.md. Don't change the Java. Please also check the same pattern (removing from or adding to a list while looping over it) in resultconcat, resultcopy, resultjoin, resultcompare and the other commands.
````

## Note 51 (13:55 UTC)

````text
For the result display, please don't copy these defects from cfw_query_rendering.js: (a) cfw_query_formatLink sets .attr('target', value) instead of target, so the parameter 'target' has no effect (default there is "blank"; use a new tab and rel="noopener"); (b) cfw_query_formatCase: a null condition does `return hasMatched &= (value == null)` and so leaves the formatter without applying anything, and a condition that is a number or boolean throws because of condition.toLowerCase(); treat null as "value is null" and compare numbers/booleans by equality; (c) formatPercent checks redThreshold twice, so greenThreshold never gets its default 0; (d) formatNumber and formatAlign write undeclared global variables (greenThreshold, redThreshold, lower); (e) formatSpecial runs JSON.parse on any string and throws if it isn't JSON: show the text instead. Each one with an own test, and list them in PORTING.md.
````

## Note 52 (13:56 UTC)

````text
More defects not to copy, from core/resources/js/core/cfw_format.js: (1) cfw_format_numberSeparators ignores eachDigit (fixed `position % 3`); use the parameter; (2) cfw_format_numbersInThousands never shortens negative numbers (-5000000 falls into `value < 1000`); use the absolute value for choosing the unit; (3) cfw_format_objectToHTMLList concatenates keys and values unescaped and closes <ol> with </ul>; build it from DOM elements with text(); also validate paddingLeft; (4) cfw_format_boxplot tests clone.sart (typo), so the popover never shows start; it also overwrites the caller's values when epoch is true; (5) metadata.description is appended as raw HTML in cfw_query_renderQueryResult: show it as text. Small own tests for these, and list them in PORTING.md.
````

## Note 53 (13:58 UTC)

````text
Colours, formats, overlays and library check reviewed: fine. For the chart renderer, please don't carry over these defects from cfw_renderer_chart.js:
1) cfw_renderer_chart_customTooltip builds its table as an HTML string from titles and dataset labels (record data): build it with text nodes.
2) cfwSum: `isNaN(value) ? 0 : parseFloat(value)` gives NaN for null, "" and booleans, so one null turns a whole pie/doughnut/radar-style category value into NaN. Count only real numbers.
3) createDatasetsFromArrays never fills cfwSum/cfwCount, so category charts with arrays show 0; without xfield, `data = yArray` also replaces the data of an earlier record with the same label instead of appending.
4) prepareDatasets uses `currentRecord`, which isn't declared there (ReferenceError if a dataset has no label), and sets `steppedLine`, which Chart.js 4 ignores (`stepped`).
5) multichartby with ready-made datasets: originalData isn't an array there, originalData[0] is undefined.
Libraries: time axes need a Chart.js date adapter (chartjs-adapter-moment), `thresholds` needs chartjs-plugin-annotation, `zoom` needs chartjs-plugin-zoom, `pointlabels` needs chartjs-plugin-datalabels. Libraries.js lists only the last one. Load all of them from the CDN in index.html, name them in the README, and if one is missing when its option is used, show a clear message or leave out just that option, not the whole chart.
Time zone: the engine defaults to UTC, but CFWFormat.epochToTimestamp and chart axes use the browser's zone. That matches the original (server zone vs. browser zone), but say so in README and PORTING.md, so nobody takes the shifted times for a bug.
Please add own tests in test/js for: null values in a pie chart, a label like `<img src=x onerror=...>` in table, tooltip and title, and a missing chart plugin.
````

## Note 54 (13:58 UTC)

````text
For the dataviewer (menu, paging, sort, filter), please avoid these defects of cfw_renderer_dataviewer.js: field names and labels go unescaped into the sort select and the print dialog's column list; sorting by several fields loops over the characters of the first field name instead of over the fields, so later fields can be dropped; a filter such as `(*` throws because the text goes into a RegExp unescaped (escape everything, then turn `*` into `.*`). Pages also need to be cut to the last page when a filter shortens the result, and page buttons need to be real buttons. The `store` button needs the CFW server, so leave it out and list it in PORTING.md.
````

## Note 55 (13:59 UTC)

````text
Three more spots in the original cfw_renderer.js to avoid. XML: `&` isn't escaped, object values aren't escaped at all, and field names become element names as they are, so names with blanks or special characters give invalid XML (escape & < > and turn invalid names into valid ones). Titles: `title.replace('{0}', value)` treats `$&` and `$1` in the value as replacement patterns, and the clean-up of `{digit}` also removes such text from values (use a function as replacement, in a single pass over the format). Tileandbar: rendererSettings.tiles is used before the null check, and the undefined bgstylefield/textstylefield become a field named "undefined"/"null". Text renderers (csv, json, xml, texttable) need one own test each with &, <, quotes, line breaks and null.
````

## Note 56 (13:59 UTC)

````text
Text renderers, please avoid: csv appends headers and object values as HTML (use .text()), doubles only the first quote in header labels and cuts exactly one character of the delimiter; texttable turns `<` into a visible `&lt;` because it escapes and then uses .text(); properties reads its settings from rendererSettings.panels (accept both `properties` and `panels`). In CSV and text downloads the data must be the plain values without `&lt;`.
About the refused command at 13:59:20: create the renderer files one by one with the normal write tool, as you did for the other files, and leave the refusal in your summary.
````

## Note 57 (14:01 UTC)

````text
Tiles, status displays and text formats reviewed: fine. One risk in RendererStatus.js, renderStatusMap: the original avoids ResizeObserver on purpose ("sometimes causes infinite loops and causes high CPU consumption"). In a target without a fixed height, the number of rows changes the height of the map, the observer fires again, the grid is recalculated, and it can keep switching between two layouts. Please make that impossible: take the available size from the parent or give the map a height that doesn't depend on its rows, or react to height only if the target has a fixed one, and don't recalculate for a change the map caused itself. Also disconnect the observer when the map is no longer in the page (as the original cleans up removed maps). Add a comment that explains why.
````

## Note 58 (14:01 UTC)

````text
For the editor (after the charts): keep what cfw_query_editor.js offers, on CodeMirror 5: Ctrl+Space for content assist (sources, commands, functions, with the manual page of the selected entry), Ctrl+Enter to execute, Ctrl+Alt+Up/Down to duplicate and Alt+Up/Down to move the selected lines, Tab/Shift+Tab to indent, Enter keeps the indentation, Execute button (disabled while running, highlighted after changes), fullscreen, and the CFWQL highlighting from hightlight_cfwquery.js (comment/off commands, sources, commands, functions, strings with ", ' and `, numbers, $params). Tab must not trap keyboard users: mention Esc, then Tab, as the way out. Queries in URL parameters and the timeframe picker belong to the CFW pages; offer them only as an option or list them in PORTING.md. In-manual examples must be shown as text, never executed as HTML from data.
````

## Note 59 (14:05 UTC)

````text
Review of src/render/chart (ChartDatasets, ChartOptions, ChartTooltip read; good work, three points):
1) ChartOptions.createPlugins: chartjs-plugin-annotation does not work as a per-chart (inline) plugin. Its element defaults (display: true, adjustScaleRange, z, label...) are registered only in afterRegister() -> Chart.register(annotationTypes). Passed inline, options.display is undefined and afterUpdate() filters every box out: thresholds are silently not drawn. With the CDN file it is hidden if that file registers itself; with CFWQuery.setLibraries({ChartAnnotation}) it breaks. Fix: if the annotation plugin is not registered yet, call Chart.register(plugin) for it instead of passing it inline (it draws nothing in charts without annotations). Check chartjs-plugin-zoom for the same kind of dependency on registration. Test: a chart with thresholds, libraries passed with setLibraries, assert that the annotation element is visible (plugin.getAnnotations(chart) has an element with options.display true).
2) ChartDatasets.forEachSeries: with datamode=datapoints the y field is not used, but the loop runs over settings.yfield: no series if yfield is empty, and every series twice if there are two y fields. Run it once for datapoints. Test both.
3) addPoint skips points with x null/undefined, but originalData gets every record, and sortByX reorders data only. Anything that uses an index of data to look up originalData (details window, click on a point) would show the wrong record. Either never look up by index, or keep both arrays in step. Test: records with an x of null and unsorted x, then the details.
````

## Note 60 (14:05 UTC)

````text
RendererChart.js read: covers all chart types, datamodes and parameters. Point 3 of my last note is harmless (records are never looked up by index); points 1 and 2 stay valid.
One more, for CFWQuery.render / execute(target): charts are never destroyed. If the website renders again into the same element (Execute button of the editor!), or a details window is closed, or the dataviewer changes page/renderer, the old Chart instances stay in Chart.instances with their listeners and resize observers. Before the target (or dataviewer content / modal) is emptied, destroy the charts in it: for every canvas inside, Chart.getChart(canvas)?.destroy(), only if Chart is loaded; one shared helper in RenderUtils, used everywhere content is replaced. Also hide the chart tooltip then. Test: render a chart result three times into the same element, assert Object.keys(Chart.instances).length is the number of visible charts; the same after closing the details window.
Also: a second render started while an executeAsync() of the first is still running must not append to or overwrite the newer result (last call wins).
````

## Note 61 (14:07 UTC)

````text
RendererDataviewer.js and RenderUtils.clear() read: correct. For CFWQuery.render, four small things:
1) displaySettings.zoom has two meanings: percent of the page zoom for 'display' (80, "80%"), true/false for 'chart'. The original applies css zoom "true%" for charts. Use css zoom only if the value is a number or a percent string and as != chart; pass only true/false on to the chart (display zoom=80 followed by chart must not switch the zoom of the chart off).
2) RenderUtils.clear() should also call ChartTooltip.hide() (or remove the element by its id, to avoid a circular import): the tooltip lives in document.body and stays visible if the chart below the mouse is replaced.
3) The renderers register themselves when they are imported: make sure every file in src/render/renderers, including RendererChart and RendererDataviewer, is imported from index.js or CFWQuery.js (side-effect import). Test: all 16 types + chart + dataviewer are in the registry of the BUILT file.
4) Charts with an empty first record or detectedFields in another order: use the first/last detected field for the default x/y, not only the keys of records[0]. by/groupby can be a string, titlefields has to be an array.
Reminder: render must show messages and the payload also when success is false, accept DOM element, jQuery object and selector, work without the third argument, and give a clear error if the target does not exist. An unknown renderer in one result must not stop the other results from being shown.
````

## Note 62 (14:08 UTC)

````text
CFWQueryRendering.js read: very good (reserve/tickets, errors per result, debug information, escaping). Two points of note 13 are not in it yet:
1) renderContent(), block "Zoom": runs for as=chart too, so 'chart zoom=true' sets css zoom "true%", and 'display zoom=80 | chart' scales the chart with css AND renderAsChart() copies zoom=80 to the chart, where isTrue(80) switches zooming off. Fix: css zoom only if as != chart and the value is a positive number or percent string; in renderAsChart() copy zoom only if it is true/false (also as string).
2) renderAsChart(): fieldnames = Object.keys(data[0]) breaks if the first record lacks fields. Use queryResult.detectedFields first, records[0] only as a fallback, without bgstylefield/textstylefield.
Then execute(target)/executeAsync(target)/render() in CFWQuery.js: executeAsync has to reserve() the element before waiting and render only if the ticket is still valid; the returned result is the same in every case.
One own test for each of these.
````

## Note 63 (14:08 UTC)

````text
CFWQuery.js (execute/executeAsync/render) read: correct. For the editor, autocomplete security and robustness:
1) CFWQueryAutocompleteHandler.getAutocompleteData(), last else: setHTMLDescription("Command has to start with a literal string:"+commandNameToken.value()) puts text of the query unescaped into HTML (same in Java). A query can come from a shared link or be stored, so this is XSS on Ctrl+Space. Escape it with CFW.Security.escapeHTMLEntities, comment why it differs, add it to PORTING.md.
2) In the editor, only texts of the library itself (descriptionSyntaxDetailsHTML, manual pages, descriptions of commands/functions) may be inserted as HTML. Value, label and description of suggestions that contain field names, file names, text of the query or data from hooks: text() only. Check all autocomplete() methods in src/commands, src/functions, src/sources for setHTMLDescription with anything not constant.
3) The autocomplete must never throw into the page: incomplete input (open quote, only "|", only ";", cursor at 0, cursor in the middle, empty editor) returns an empty list or the suggestions. Loop test: for some long queries of test/java, call the autocomplete for EVERY cursor position, assert that there is no exception.
4) Test for 1): query  | "<img src=x onerror=...>"  with the cursor at the end: the description contains no element img.
````

## Note 64 (14:11 UTC)

````text
CFWQueryEditor.js, CFWQueryMode.js, CFWQueryManual.js, HTMLSanitizer.js and setLibraries read: very good, nothing to correct.
Checklist for cfwquery.css:
- bg-, text-, border- and table- classes for EVERY color of CFWColors.PALETTE, light and dark, plus cfw-none/notevaluated.
- .CodeMirror-hints is added to document.body, outside of .cfwq: its z-index must be higher than .cfwq-modal-overlay and .cfwq-fullscreen (also popover and chart tooltip: position fixed, above the modal, pointer-events none for the tooltip).
- .cfwq-chart-canvas: position relative + own height, canvas absolute, so that Chart.js can't make it grow; charts with height 100% need a min-height if the parent has no height.
- .cfwq-statusmap-wrapper: own height, map absolute, otherwise the resize observer loops.
- Rules only below .cfwq (or with a cfwq- name), nothing for body, table, button, input of the website.
- visible :focus, prefers-reduced-motion for the loader, wide tables scroll inside of their area, small screens: columns below each other.
- The hint line of the editor and all text with enough contrast in light and dark.
- A test that compares the classes used in src/render, src/editor, src/manual with the ones defined in the css (the cfwq-* ones) finds typos.
Then build and run ALL tests right away (test/java must stay 176/176) before you write docs and index.html. LICENSE is listed in package.json "files", so the file has to exist.
````

## Note 65 (14:13 UTC)

````text
cfwquery.css, CFWQueryAutocompleteHandler.js and the first build read: checklist is covered, escaping is fixed. One real defect in the CSS, please fix before the display tests:

CASCADE: the color classes (.cfwq .bg-cfw-x / .text-cfw-x / .border-cfw-x, specificity 0,2,0) are at the TOP of the file. Later rules with the same or higher specificity win against them, so colors from the query are lost:
- `.cfwq .cfwq-tile { background-color: gray; color: #fff }` -> every tile of tiles/statustiles/tileandbar details with a cfw- class is gray, and text-cfw-* has no effect.
- `.cfwq .cfwq-card-header { background-color: shade }` -> panels never show their color (colorizeElement(header, .., 'bg')).
- `.cfwq .cfwq-card { border: 1px solid line }` -> border-cfw-* has no effect on panels/cards.
- `.cfwq .cfwq-badge { color: #fff }`, `.cfwq .cfwq-null { background }` -> check against text-/bg- classes on the same element.
- `.cfwq .cfwq-statuslist-item > .cfwq-clickable { gray }` (0,3,0) is only corrected for green..red; cfw-darkgray (CFWStyle.disabled), blue, purple, black, ... become gray.
Fix: move the whole block "Colors" to the END of the file, and write defaults with :where(...) (e.g. `:where(.cfwq .cfwq-statuslist-item > .cfwq-clickable)`), then the five extra statuslist rules can go.

TEST for it: a DOM test which only checks for the class name does NOT find this, and jsdom doesn't resolve var(). So test the CSS text itself: for each element that gets a color class together with a cfwq- class (tile, card, card-header, badge, null, statuslist item, statusbar part, statusmap cell, table row/cell), no rule after or with higher specificity than the color rules may set background/color/border-color. Test all colors of PALETTE, not only the five of the thresholds.

Autocomplete test at every cursor position: please also include queries with `file:`, `file:abc`, `creds:`, `creds:abc`, `f:`, `f:abc` and an unfinished string, the handler still calls CFW.DB.StoredFile / CFW.DB.Credentials there. No exception, no suggestions that can't work in the browser.
````

## Note 66 (14:16 UTC)

````text
rendering.test.js, formats.test.js and JavaRegex.js read: good work, tests are not weakened, the specificity test is what was needed (remember that .tools/css1.mjs still has to be executed: cfwquery.css is unchanged so far).

For README.md and PORTING.md (no code change needed unless you find a problem):
1. BROWSERS: JavaRegex.js always creates RegExp with the flag "v", so a browser without it can't use ANY query that needs a regular expression. Write the minimum versions of Chrome/Edge, Firefox and Safari into the README, derived from what the bundle really uses (RegExp "v" flag, lookbehind, named groups, CSS :where/inset, structuredClone, ...). Queries with (?i) in the MIDDLE of an expression additionally need regular expression modifiers "(?i:...)", which are much newer: mention it as a separate line. If a feature is missing, the user should get a clear message and not a "Invalid flags" error.
2. PORTING.md: with (?i) / CASE_INSENSITIVE JavaScript also ignores the case of letters outside of ASCII (é/É), Java only does this with UNICODE_CASE.
3. Set the esbuild target explicitly to the versions of the README, if it isn't yet.
````

## Note 67 (14:16 UTC)

````text
Failing test "thresholds are visible, also if the libraries are set with setLibraries()" (0 !== 2) - hypothesis from reading, please verify: Chart comes from the window of the OTHER jsdom page. The canvas is added to page.document after the chart is created; Chart.js waits for that with a MutationObserver on its own global `document`, i.e. the document of the other page. So it never notices that the canvas is attached, never updates, and the plugin calculates nothing. That would be the test and not the product.
How to separate both cases:
a) Test in ONE window: createPage(CHART_LIBRARIES), then take `const Chart = page.window.Chart, plugin = page.window['chartjs-plugin-annotation']`, Chart.unregister(plugin), delete/hide the global variables (page.window.Chart = undefined, page.window['chartjs-plugin-annotation'] = undefined) and setLibraries({ Chart, ChartAnnotation: plugin }). This is what a bundler does. Expect 2 annotations with display === true.
b) Additionally the plain case with global variables, thresholds, and nothing unregistered: also 2.
If a) or b) is still 0, then it is a real defect in ChartOptions/RendererChart (thresholds not drawn at all): fix the code. Don't reduce the assertion.
````

## Note 68 (14:17 UTC)

````text
Tests still missing in test/js (unless you are writing them right now). Everything here is NEW compared to Java, so the 176 ported tests can't find problems in it:

api.test.js / direct.test.js:
- execute() without target: structure exactly {success, messages, payload:[{globals, metadata, displaySettings, detectedFields, execTimeMillis, records, resultCount}]}, plain JS values only (JSON.stringify works, no internal classes).
- source direct: array, single object, empty array, missing data() -> clear message; nested objects/arrays, null, undefined, NaN/Infinity, Date, BigInt, numbers > 2^53, sparse arrays, functions, circular data (clear message, no endless loop), key "__proto__"/"constructor" (no prototype pollution), 10'000 deep nesting. The passed data is never changed, two executions give the same.
- param(): string, number, boolean, null, array, object; param('x') and $x$; value with quotes, pipes, "$other$" and "| source web ..." can't break out of param('x'); params(); overwriting; unknown parameter.
- timeframe({offset}), ({earliest, latest}), wrong values -> message.
- executeAsync(): two at the same time with different data/params, each gets its own result (static `current` in CFWContextRequest).
- parse error: success=false, message, no exception. new CFWQuery(null/123) -> TypeError.
- source empty/csv/text/json/random each with one plain query; source web with a mocked XMLHttpRequest: success, 404, network/CORS error (understandable message), relative URL, POST with headers and body.
- mimic without previous query / with a null message.

regex.test.js for JavaRegex: (?i) at the start and in the middle, \Q..\E, possessive, atomic, [a-z&&[^b]], \p{Alpha}, \R, $ before a last \n, named groups in replacement, split with empty strings, invalid expression -> PatternSyntaxException.

editor.test.js / autocomplete.test.js as in notes 15 and 17.

Then docs, index.html, README, LICENSE, PORTING.md, check-gates.
````

## Note 69 (14:18 UTC)

````text
CAUSE of the crash of editor.test.js (read in the code, please verify) - a REAL DEFECT that freezes the browser, not a problem of the test. Don't remove these queries from the test!

CFWQueryTokenizer.js, all three quote types: if an opening quote is the LAST character of the query ( ' or "| set A=\"" or "| source x '" ), advancetoQuotedTextEndPosition() does not move the cursor. Then:
- Java: base.substring(startPos+1, cursor-1) with end < begin throws StringIndexOutOfBoundsException -> error message, finished.
- JavaScript: substring() SWAPS the values and returns text. The cursor stays, hasMoreTokens() is true forever, getAllTokens() fills the memory. Happens with execute() AND with content assist, i.e. while typing the first quote + Ctrl+Space.

1. Fix here: throw the same kind of exception as Java, ideally with a message the user understands (e.g. "Quoted text is not closed, starting at position X"). execute() must return success=false + message. Content assist: no suggestions, no error.
2. FIX THE WHOLE CLASS: the difference applies to every converted `substring(a, b)` with calculated values. Java throws for a<0, b<a, b>length; JavaScript swaps/clamps. Same for charAt() out of range ('' instead of an exception), array[index] out of range (undefined), and String.split/indexOf edge cases. Go through src/core, src/parse, src/commands, src/functions, src/sources, src/runtime/ported: use a helper (e.g. JavaUtils.substring / charAt which throw like Java) wherever the range isn't guaranteed by the lines before, especially inside of loops. Let scripts/check-code.mjs list the remaining direct uses with two calculated arguments, so that none is forgotten.
3. Tests: every ported test query and every example of the manual, cut off at EVERY position, for execute() (sources web/random with few records or mocked) and content assist: has to return within a limit, never hang. Add a guard to the test: maximum number of tokens / time per query, so that a loop fails with the query in the message and doesn't crash the process.
4. As protection: getAllTokens() should throw if the cursor did not move after getNextToken().
Afterwards run ALL tests, test/java must stay at 176/176.
````

## Note 70 (14:26 UTC)

````text
STATE AFTER THE CUT-OFF (14:21:37). Continue from the files in queryJS, do not start over and do not re-run the converter over adopted sources.

Verified so far: full run 14:16:03 = Java tests 176/176, rendering 49/49, formats 16/16, results 14/14; charts were then fixed; editor.test.js still crashes with out of memory.

OPEN, in this order:
1. Quote defect in src/parse/CFWQueryTokenizer.js: an opening quote (' " `) as the LAST character does not advance the cursor. Java's substring(start, end) with end < start throws; JavaScript's substring() swaps the values, so getAllTokens() never ends. Fix it like Java (execute(): success=false + understandable message; content assist: no suggestions, no error). You were in the middle of reviewing all calculated substring()/charAt() calls: finish that, add a helper that throws like Java, and tests that cut queries at every position.
2. The crash in the fifth test of editor.test.js ("executing multiple times does not leave charts behind") has no quotes in its query. You said so yourself: find ITS cause separately. If the product is at fault, fix the product. Do not remove or weaken the test, and do not remove the quote queries from the cursor position test.
3. Missing tests: direct/data/param/timeframe/executeAsync/web/mimic, regex.
4. docs/ (all language docs), index.html, README.md (build, integration, all CDN libraries, minimum browsers), LICENSE, PORTING.md (all deviations from Java), scripts/check-gates.mjs.
5. Full run without targets so that test/report.json is written: 176/176 Java tests, all own tests, 0 skipped, bundle hash = dist/cfwquery.js.

Only write inside queryJS. Do not change the Java project.
````

## Note 71 (14:28 UTC)

````text
About the refusal at 14:27:53 (fix6.mjs, "deleting anything outside the project"): do not re-run the same script in another wrapping to get past the check. First look at what in it deletes or overwrites something. If it really touches a path outside queryJS, drop that part. The source changes themselves (tokenizer, JavaUtils helper, check-code rule, tests) are ordinary edits inside queryJS: make them with your regular file editing tools. If some deletion is really needed, leave it undone and name it in your summary, so the user can decide.
````

## Note 72 (14:30 UTC)

````text
1. About the crash of editor.test.js (my guess, please check, not proven): the reporter output is buffered and gets lost when the process dies from out of memory. So "stopped in the fifth test" may only be the last line that was still written. The real crash would then be "never throws an error, for every position of the cursor", which contains ' " ` as whole queries: the quote defect you have just fixed. Your run "whole file + 25 repeats" decides it: if everything passes, stop searching and continue with the open list. If the chart test still fails, it has its own cause and needs its own fix.

2. Add to PORTING.md (and README where it matters for users): source web in the browser supports only auth=basic; digest, ntlm and kerberos end with an error message; headers that browsers forbid (cookie, host, origin, user-agent, ...) are ignored with a warning; requests are synchronous, so the page does not react until the response is there; other servers have to allow the request (CORS).

3. Also list there: calculated positions now throw like Java (JavaString), with a message the user understands.
````

## Note 73 (14:30 UTC)

````text
Licenses, for LICENSE and README: the header of src/runtime/ported/XRCSV.js says "EPL-License", other ported XRUtils files (XRTime, XRRandom) say MIT. Take over the header of each original unchanged. Check all files in src/runtime/ported against the originals and the license file of the XRUtils repository, list the files that are not MIT by name in LICENSE and README, and do not declare the whole package as "MIT" without that note. Do not decide yourself that the EPL header is a mistake: I will ask the author.
````

## Note 74 (14:35 UTC)

````text
Hang of editor.test.js: the 14:29:19 command took 302 s, so the whole file ran into its 280 s limit, while the 25 repeats of the chart test took about 22 s together. I read CFWQueryTokenizer, CFWQueryAutocompleteHelper, CFWQueryAutocompleteHandler and CFWQueryMode and found no loop that does not advance (read only, not run). Suggestions, please check instead of repeating the whole file:
1. Do not run the whole file again. Run each test alone with --test-name-pattern, a short limit (timeout 30) and its output in a file (> file 2>&1, no pipe into grep/head: that buffers and hides the last lines).
2. For "never throws an error, for every position of the cursor": print the number and total length of the queries in `long`, and the time per query. It may simply be too much work: every position tokenizes the whole query again, about 12 long queries with every position. The regular expression in the test can also match from a closing to the next opening backtick, so that `long` contains large pieces of the test file. If so, limit the test sensibly (for example cap the length of a query or check positions at token borders), but keep all short special queries with every position, and say so in a comment.
3. If one call of getSuggestions really never returns, print query and position before the call with fs.writeSync(2, ...), and fix the cause in the code, not in the test.
4. If memory grows with every call, look for something that is kept between calls (static lists, contexts, caches).
Also for PORTING.md, original behavior of crates that is kept: decimals between two number ranges (10.5 with step 10) end in the overflow crate, type=alpha gives the last range instead of "Other" when step does not divide 26; changed: type=alpha with step < 1 gives an error, the original never finishes.
````

## Note 75 (14:42 UTC)

````text
Correction to my previous note, point 2: I have now read the first 680 lines of TestCFWQueryCommands.js. The first 12 matches are normal queries, about 6000 characters together (counted by eye). That is too little to explain 280 s, so "too much work in the test" is unlikely. Do not shorten the test because of my guess. Start with points 3 and 4: find the call that hangs or gets very slow (time per query and position), and fix its cause in the code. I have also read CFWQueryCommandSource.autocomplete and CFWQueryCommandFormatField.autocomplete: no endless loop there. Not read: the autocomplete methods of the other commands and sources, and the tests of the manual, which may also be the ones that hang.
````

## Note 76 (15:15 UTC)

````text
State after the cut-off (last log entry 14:34:34) and order of work:
1. First the hang of test/js/editor.test.js. Do not run the whole file again before the cause is known. Run every test of the file alone with --test-name-pattern, "timeout 30" and the output redirected to a file. When you know which test hangs, find the exact call and fix the cause in the code, not in the test. Do not shorten or remove tests to get them to pass.
2. The run of scripts/test.mjs started at 14:34:31 had no result at 14:42:49, although the script sets timeout 300000. Check whether that limit works when a test blocks the process with an endless loop. If not, change the script so that such a file is stopped and counted as failed.
3. Check whether a node process of the interrupted run is still active. Only end processes that were started from queryJS/.tools for these tests.
4. Then the open list: tests for API, direct, param, timeframe, executeAsync, web, mimic and regex; docs (all pages of the manual); index.html; README.md; LICENSE; PORTING.md; scripts/check-gates.mjs; scripts/create-porting.mjs.
5. At the end a full build, check:code, a full test run without targets (test/report.json, no skipped tests, all 176 Java tests) and check:gates. Report honestly what is not met.
Write only inside queryJS, do not change files of the Java project. If a command is refused by the permission check, do not run it again in another form: use a way that does not need it, or leave it and say so.
````

## Note 77 (15:19 UTC)

````text
Careful with the working directory: since 15:19:41 your Bash shell is inside src/main/java/com/xresch/cfw/features/query/manual/commands of the Java project (the next cd failed because of that). Relative paths in write commands would end up in the Java source there. Before the next command that writes anything, change to queryJS with an absolute path, and do not use cd into src any more: read the original files with absolute paths. If a relative write has already ended up in src, do not clean it up silently, name the file in your report.
On the refusal at 15:19:24 (copying the manual pages): do not run the same command again in another form. Creating the pages in queryJS/docs with the write tool, or with a script inside queryJS that only reads from src and only writes to queryJS/docs, deletes nothing and is covered by the consent of the user. If that is refused as well, leave it and say so.
````

## Note 78 (15:23 UTC)

````text
Please add to the list of deviations in PORTING.md, with the reason: (1) source text accepts "data" as a second name for "text", which does not exist in the Java original. Also mention it on the page docs/sources/source_text.html. (2) The corrections of the manual pages for the browser (25 pages, see scripts/bootstrap/create-docs.mjs). (3) The parameter store of the command display is accepted, but does nothing. Add the edge cases of .tools/try1.mjs as real tests in test/js, so that they are repeated with every run: mimic without an earlier result, arraySplit with size 0, invalid regular expression, crates alpha with step 0 and 0.5, a parse error with success=false, unusual values and no data for source direct, hooks that are not defined.
````

## Note 79 (15:25 UTC)

````text
Review of test/js/api.test.js and web.test.js: good coverage. Three small points, none of them blocks the rest:
1. hooks > "permissions": the assert.equal compares records.length with itself when success is false, so it can never fail then. Assert the concrete outcome instead (no record in any payload, and that no request was sent, for example with the mock server or a stubbed XMLHttpRequest).
2. Please add a case for the field name "__proto__" (source json text='[{"__proto__": {"x": 1}, "A": 1}]', and the same through .data(JSON.parse(...))): Object.prototype must stay unchanged ({}.x === undefined) and the query must not crash. Plus csv/parsecsv with an empty separator, which must end with a result or a message.
3. The test name "~= finds a part of the value, matches() too or needs the whole value like in Java" doesn't say what is expected and matches() isn't called. Check what the Java function does and assert exactly that.
Next after these tests are green: index.html, README, LICENSE, PORTING.md, check-gates.mjs, create-porting.mjs, then one full run of scripts/test.mjs without targets so that test/report.json belongs to the final bundle.
````

## Note 80 (15:27 UTC)

````text
Two facts I checked in the Java code, for stored/mimic (list both in PORTING.md as fixed differences if you change them):
1. CFWQueryCommandStored: 'params' is documented and assigned, but nothing in the class reads it. Making it work as documented is right; the parameters must only apply to the stored query, not leak into the rest of the outer query. An ID that isn't found (selectByID returns null) must give a message, not a crash.
2. Pipeline.remove(): if the removed action is the only one, Java calls actionArray.get(0) on an empty list (IndexOutOfBoundsException), e.g. "| mimic ; | mimic" or stored remove=['source'] on a query with only a source. If the last of several actions is removed, the previous one keeps nextAction to the removed action. Please add a test for both cases.
Small one in CFWQueryManual.render(): showByName() only finds main names, so a link to an alias of a command does nothing. Resolve aliases there, or make sure no page links to one.
````

## Note 81 (15:28 UTC)

````text
Please don't call rebuild_check (or any other tool that builds the project folder itself): the project folder is the Java repo, so it could start the Maven build and write to target/, which must stay unchanged. Your checks are queryJS/scripts (build, check-code, test, check-gates). build_checklist and core_unknowns_show are fine as long as they only read.
````

## Note 82 (15:35 UTC)

````text
Reviewed index.html and scripts/test-browser.mjs: both good; the real-browser check is a valuable addition. Points:
1) package.json: the script "test:browser" is documented in test-browser.mjs but missing; "acorn" is imported by scripts/porting/tokens.mjs but is not a direct devDependency (pin the installed version).
2) Chart.js error: fix the cause in the source, don't filter the error in the browser script. Add a regression test in test/js if jsdom can show it; otherwise say in the browser script what it covers. Please also try the other chart types (line, bar, scatter, pie, radar, ...), the chart options zoom, annotations and datalabels, and rendering into a target that is not attached or hidden, once in the real browser.
3) Source files changed after the last full run (15:19). At the end: build, check:code, full "test" without targets (writes test/report.json for the final bundle hash), check:gates, test:browser. In that order, with no source change afterwards.
4) check-gates.mjs must compare against the Java project independently of the converter: 6 sources + direct, 68 commands, 117 functions, 176 @Test, query strings and assertions unaltered, 0 skipped, bundle hash in the report equals dist/cfwquery.js.
5) README: how to build, how to integrate, every CDN library with version and what it is needed for (incl. date adapter, annotation, zoom, datalabels, show-hint js+css), minimum browser versions, hooks, CORS and synchronous limits of source web, executeAsync, security notes. LICENSE: MIT of the original; name the files with a different licence header (src/runtime/ported/XRCSV.js says EPL) instead of changing their header.
6) PORTING.md: all deliberate deviations and all bugs found in the Java originals, including stored params, Pipeline.remove, crates, UTC default, display fixes, 25 corrected manual pages. Please also confirm by test: "static current" with executeAsync(), and the second pass of the command execute with the standstill guard.
Still valid: nothing outside queryJS is changed, no rebuild_check / Maven.
````

## Note 83 (15:39 UTC)

````text
Reviewed scripts/porting/notes.mjs: good per component, but its header says "everything that is not listed here is a port with the same behaviour". For that to be true, PORTING.md also needs:
a) General deviations that belong to no single component: UTC as default time zone of the engine vs. the browser's zone in the display; success=false on a parse error; parameter substitution; member access fix (rightside overwritten); null boolean counts as false; Pipeline.remove of the only/last action; regular expressions translated from Java ((?i) also for non-ASCII letters); sequential pipeline with standstill guard and time limit; fixed seed of the one flaky test; display fixes (escaping of field names/values, links, tooltips, title replacement, multi-field sort, CSV quoting, number formatting, timestamp default format); dataviewer without the store button; autocomplete escaping; editor without URL parameters and time frame picker; 25 corrected manual pages; minimum browser versions.
b) For each known bug of the Java original an explicit "fixed" or "kept", checked against the code of the port, not from memory. Not listed so far: topn others=true omits the last record; movstdev ignores population; round() checks the wrong parameter; changepoint and decompose emit groups that only contain nulls twice; QueryPartValue methods with a missing return; crates with decimals between ranges and alpha values behind the last range (kept).
c) License: the pom.xml of XRUtils says MIT for the whole library, only the header of XRCSV says EPL. State both facts, keep the header, do not decide it.
If one of the bugs in b) turns out to be neither fixed nor covered by a test, add a test that documents the behaviour.
````

## Note 84 (16:01 UTC)

````text
Remaining work, from the owner. Write only under queryJS; no commit, push or publish.

1. Fix findPage() in queryJS/scripts/create-porting.mjs: the "Manual" column of docs/PORTING.md is "-" for most components (e.g. csv, nearly all commands and functions). Cause, seen in the code: it only finds a complete string literal like "function_contains.html" (CFWQueryFunctionContains.js). Most components build the name: "function_"+CFWQueryFunctionAbs.FUNCTION_NAME+".html", "command_"+CFWQueryCommandTopN.COMMAND_NAME+".html", "source_"+CFWQuerySourceCSV.SOURCE_NAME+".html". Resolve both forms, and check that the linked file really exists in docs/<folder> with exactly that upper/lower case. A component without a page must be reported by name, not silently shown as "-". Do not edit PORTING.md by hand: run "npm run porting" and check all 191 components plus direct.

2. README.md is missing: how to build, how to integrate it into a website (see the specification).

3. LICENSE: a file with the MIT text already exists in queryJS. Check that it is complete and correct; do not recreate it needlessly. Keep the XRUtils facts as they are recorded (pom.xml says MIT, the header of XRCSV says EPL): state both, do not decide it.

4. The last missing comments for Gate B. First check whether .tools/edit2.mjs was applied completely, because the run stopped right after it.

5. Only when all changes are done, including npm run porting, run in this order: build, check:code, full npm test (all files), check:gates, test:browser. No change to code, tests, docs or scripts in between. If a step fails, fix it and start the whole sequence again from the build.

6. Final report with the real numbers of that last sequence: tests passed/failed/skipped, each gate, the browser test, and anything not verified.
````
