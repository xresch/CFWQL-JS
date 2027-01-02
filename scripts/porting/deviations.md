## Differences

Everything that is not listed in this chapter works like the Java original.

### The Environment

| Topic | Java | JavaScript |
|---|---|---|
| Execution | Every command is a thread | One command after the other. A command is initialized and executed when the previous one is done, so functions like `fieldsMatching()` always know the fields of the previous commands. A command that does not finish is stopped with a warning, and the "Query Time Limit" still applies. The page does not react while a query is running with `execute()`. With `executeAsync()` and in the editor, the query is interrupted regularly to let the page react |
| Order of records | Can depend on the timing of the threads | Always the same |
| Class names | `CFWQuery` is the internal class of a query | `CFWQuery` is the public API, the port of the Java class is `CFWInternalQuery` |
| Endless commands | Wait until the query time limit | If a command does nothing five times in a row although the previous one is done, it is stopped with a warning |
| Time zone of the engine | `cfw_jvm_timezone` in `cfw.properties`, UTC by default | UTC by default, can be changed with `CFWQuery.setTimezone()`. Only used to calculate, for example by `timeround()` and `timetruncate()` |
| Time zone of formatted times | UTC by default, the one of the client with `useClientTimezone` | The one of the browser by default, UTC with `useUTC`. See "Added for JavaScript" |
| Time zone of the display | The one of the browser | The same: the formats `date` and `timestamp` and the axes of charts use the zone of the browser |
| Mistake in the query | `success` of the response depends on the servlet | `success` is false, the payload contains a table with the position of the mistake |
| Boolean without a value | NullPointerException in some comparisons | Is handled as false |
| Regular expressions | `java.util.regex` | Translated to JavaScript: inline flags, possessive quantifiers, atomic groups, `\Q...\E` and the classes of Java work. `(?i)` also ignores the case of letters like Ä, in Java only of A-Z. `(?i)` in the middle of an expression needs Chrome 125, Edge 125, Firefox 132 or Safari 26 |
| Browsers | - | At least Chrome 112, Edge 112, Firefox 116 or Safari 17 |
| Files, Excel, credentials, users, stored queries | Database of the application | Provided by the website with `CFWQuery.setHooks()`. Without the hook, the result contains an error message, never invented data |
| Permissions | Users of the application | Hook `hasPermission`. Without it, everything is permitted |
| Query history | Saved on the server, for every user | Saved in the browser, for every domain. The time frame and the parameters of a query are not saved |
| Statistics (Prometheus) | Saved on the server | Do not exist |
| Soft references for records | Used against memory problems | Do not exist in JavaScript |
| Parameters in placeholders | The name is used as regular expression, `$` and `\` in values have a special meaning | Name and value are used as they are |
| Data of `source random` | Long lists of names, and lists that are not used by any type | Smaller, so that the file loads faster: lists that are not used do not exist, 100 titles and parts for every kind of RPG name, coordinates of the countries with 2 decimals |
| Methods that are the same for most commands and functions | Repeated in every class | Only in the base classes `CFWQueryCommand` and `CFWQueryFunction`, so that the file loads faster: the name, the tags, the descriptions, `canAggregate()`, `aggregate()`, `autocomplete()` and `setAndValidateQueryParts()`. A class defines its name, tags and descriptions as constants, and only contains the methods that differ |
| Methods that nothing calls | Exist in several classes | Do not exist, except for the ones that are used by the tests or needed for extensions |
| Parsing of a second value of the same name (`parse(String, HttpResponse)`) | Calls itself without end | Not carried over |

### Added for JavaScript

- **Functions `earliest()`, `latest()`, `timeformat()` and `now()`, parameter `useUTC`:** replaces the parameter `useClientTimezone` and has the opposite meaning. The default is `false`: a formatted time is in the time zone of the browser, because there is no server with its own time zone. With `true` it is in UTC. For queries of the Java project, `true` and `false` have to be swapped, and `true` has to be added where a time without the parameter should stay in UTC. In Java, `now()` does not have the parameter and always uses the time zone of the client, here it is the fourth one: `now("HH:mm", 0, "m", true)`. The time zone of the browser includes daylight saving time: every time is shown as it was on the clock on that day. Without a format, the functions return milliseconds as before.
- **Source `direct`:** reads the data passed with `.data()`: objects, arrays or a text. The parameter `as` has the same options as the one of the source `web`, and additionally `auto` (default), which detects JSON, CSV and XML. If the format is not clear, the text is parsed as `plain` and a warning is added.
- **Source `text`, parameter `data`:** second name for `text`, so that the example `| source text data = 'This is my text'` works. If both are defined, `text` is used.
- **Source `web`, relative URLs:** `/data.json`, `./data.json` and `?a=b` belong to the server of the page.
- **Links to the manual:** as long as the manual is visible, the address of the browser has the parameter `cfwqueryPage`, for example `?cfwqueryPage=command|sort`. Opening the address shows the page. Without `cfwquery-manual.js`, the page is opened on the website of the project.
- **Links to queries:** the editor has a button to copy a link with the parameter `cfwquery`. The first editor of the page that is opened with it contains the query, without executing it.

### Limits of the Browser

- **Source `web`:** other servers have to permit the request (CORS), and the page waits for the response. `digest`, `ntlm` and `kerberos` create an error message, no request is sent. Headers that a browser does not permit are ignored with a warning.
- **Command `display`, parameter `store`:** is accepted, but there is no file manager to store something.
- **Command `display`, parameter `download`:** the button is shown by default, `download=false` hides it. In the Java project it is only shown with `download=true`.

### Not Supported

- **Icons (Font Awesome):** the parameter `icon` of `formatquery` does not exist and creates an error message. The formatter `link` has the parameters `linkText`, `displayAs` and `target`: in queries of the Java project, the third value (the icon) has to be removed.

### Defects of the Original That Are Fixed

Found by reading the Java code while porting it. They have not been executed in Java.

| Where | Java | JavaScript |
|---|---|---|
| `stored`, `params` | Documented and read, but never used | The parameters are available in the stored query, and only there |
| `stored`, unknown ID | NullPointerException | Error message |
| `Pipeline.remove()` | IndexOutOfBoundsException if the only command is removed, for example `\| mimic ; \| mimic` or `stored remove=['source']` for a query that only has a source. If the last command is removed, the previous one still points to it | Works, the records are passed on |
| `mimic` without an earlier result or with an unknown name | NullPointerException | Error message |
| Columns of the result (`detectedFields`) | Commands like `keep` and `stats` change them while the query is initialized, before the commands in front of them are executed. After `mimic`, `stored`, `set` or `record`, removed fields can be shown with undefined values | Changed in the order of the commands |
| `forwardfill` | Removes the filled fields from the columns, they are only shown if a command like `set` adds them again | The columns stay |
| `resultremove` without names | ConcurrentModificationException, or a result is left | Removes all earlier results |
| `crates type=alpha` with a step below 1 | Never ends | Error message (0 uses the default of 10, as in Java) |
| `arraySplit()` with a size of 0 or less | Never ends | One chunk with all elements |
| `parsecsv` without any records | Never ends by itself | Ends |
| `parsecsv` with multiple fields | Removes one record for every field that has a header, so the first records with data are lost | Only removes the record with the headers |
| `parsecsv` without a header for a field | NullPointerException | Error message |
| `bollbands` without `period` | NullPointerException, documented is a default of 20 | Uses 20 |
| `bollbands` with a `period` above 20 | The factor for the width of the bands drops from 2 to 1.05 and then grows without a limit, 5 for a period of 100 | Grows evenly from 2 to 2.5 for a period of 50, and stays there. Up to 20 it is the same as in Java |
| `psar`, start | Uses the high values as low values, so a rising trend starts at the high value | Starts at the low value |
| `psar` with a low `precision` | Rounds the acceleration too, with `precision=1` the default of 0.02 is 0 and the value never moves | The acceleration is not rounded |
| `decompose`, first records | They have no trend, but are used as 0 (or 1 if multiplicative) for the seasonality, so it is too small | Not used for the seasonality |
| `decompose` with a trend of exactly 0 | Seasonality and residual are 0 if `multiplicative=false` | Calculated like for every other trend |
| `perc()` | Rounding errors can pick the next higher value, 60% of 1 to 25 is 16. Decimals of the percentile are cut off | Calculated exactly, 15. Supports decimals like 99.9 |
| `movstdev population=true` | Has no effect | Calculates the population standard deviation |
| `movstdev`, `movdiff`, `bollbands`, `stdev()` | The precision is the number of all digits, 569.848 is 570 with a precision of 3. `stdev()` has never more than 6 digits | The precision is the number of decimals, like documented. `changepoint` and `source random type=stats` use the same calculation |
| `rsi`, `index` | Rounded before the multiplication with 100, so two decimals are lost. With `precision=0` an RSI is only 0 or 100 | Only the result is rounded |
| `avg()` on arrays, objects and numbers | Ignores the parameter `precision`, and always uses 3 decimals | Uses the precision |
| `score` | Rounded to 2 decimals, or to the decimals of the values | At least 6 decimals |
| `index` with a first value of 0 | ArithmeticException, no result | The index is null |
| `score`, weights add up to 0 | ArithmeticException, no result | The score is null |
| `score`, a value or weight is null | NullPointerException, no result | It is ignored, the score is calculated from the others |
| `score` with a field name as weight | NullPointerException, only the value can be a field name | Uses the value of the field |
| `outlier`, all values of a group are null | NullPointerException, no result | The result is null for these records |
| `decompose` with two null values in a row | NullPointerException, only the first one is replaced with the previous value | All are replaced with the previous value |
| `movdiff` and `resultcompare` with a negative old value | The sign of the percentage is wrong, from -10 to -5 is -50% | Positive if the value is rising, 50% |
| `movdiff`, a value drops to 0 | The result is null | -100%. Still null if the value is missing |
| `rsi` without any change of the values | 100, the strongest value | 50, neither rising nor falling |
| `rsi`, `period` | Uses one change less than the period | The period is the number of changes, so the first result is one record later |
| `avg()` without any numbers | 0 | null, like `min()`, `max()` and `median()` |
| `changepoint`, position | The first record that exceeds the limit, which can be some records before the change | The record with the biggest difference, which is the first one after the change |
| `changepoint`, `sensitivity` of 2 or more | Never finds a change, because the change itself makes the limit higher | The change is not part of the limit. The default of 1.5 finds about the same changes as before |
| `movoutlier`, more than half of the values are equal | Never finds an outlier, because the median of the distances is 0 | Uses the average of the distances, as it is defined for the modified Z-score |
| `percentiles` with equal values | Every record gets another percentile | The same percentile: percentage of the records with the same or a lower value |
| `topn others=true` | The last record is missing in the sum of "Others" | Sum of all other records |
| `fileCSV()` without separator | Empty separator, documented is `,` | Uses `,` |
| `function().member` | The member access is changed permanently, following records use the path of earlier ones | Changed for the current record only |
| `median()` with an even count of values | Rounded to the decimals of the values, `median([1,2])` is 2 | Exact, 1.5. Also used by `movoutlier` and `source random type=stats` |
| `corr()` with large numbers like times | Rounds to 6 digits while calculating, the result can even be above 1 | Only the result is rounded |
| `corr()` with arrays | Includes the values of earlier records | Only uses the values of the record |
| `corr()` with values that are not numbers | Used as 0 | The pair is skipped, null if there is no pair |
| Operator `^` | Cuts off the decimals of the exponent, a negative exponent is an error | Supported, null if there is no such number, like `(-4) ^ 0.5` |
| Operator `/` | Only 3 decimals more than the numbers, `1 / 3000` is 0 | At least 20 digits if the result is not exact |
| Mistake in the first command | NullPointerException while creating the details about the mistake | Details are part of the result |
| Text of a query in the content assist | Added to the page as HTML | Escaped |
| Description of source `web`, `as=plain` | Says that the field is named `response` | Says `result`, which is the name in both versions |

All of them are covered by tests in `test/js`, except the description of the source web.

### Defects of the Original That Are Kept

Changing them would change the results of existing queries. Except the last one, all are covered by the tests "defects of the Java original that are kept" in `test/js/querycommands.test.js` and `test/js/queryfunctions.test.js`.

- **`crates type=number`:** there are gaps between the ranges. With a step of 10, the value 10.5 is neither in `0 - 10` nor in `11 - 20`, and ends in the last crate like `>= 9991`.
- **`crates type=alpha`:** if the step does not divide 26 (also with the default of 10), values that do not start with a letter get the last range like `U - Z`. Otherwise they get `Other`.
- **`changepoint` and `decompose`:** if all values of a group are null, every record of the group is returned twice.
- **`round()`:** a precision that is not a number creates an error, because the check looks at the value and not at the precision.
- **`timetruncate()` with the units `M` and `y`:** returns the last day of the previous month or year instead of the first day.
- **`nullif()` (`QueryPartValue.equalsIgnoreType()`, a `return` is missing):** values with different types are never the same, for example `nullif('5', 5)` returns `'5'`.
- **Unknown parameters of a source:** are ignored without a message.
- **`QueryPartValue.getAsBigDecimal()` (a `return` is missing):** whole numbers that are not stored as BigDecimal are converted through a double. This only matters above 2^53, and numbers are normally stored as BigDecimal.

### Displaying Results

The renderers have been rewritten with the same settings and results. Values are always added as text, never as HTML. The formatter `special` and the descriptions of the manual create elements, addresses of links are checked and the manual is sanitized. Defects of the original JavaScript code that have not been taken over:

- **Script injection:** values starting with `http`, `formatlink`, `formatfield ... 'special'`, `display as=json`, `as=csv`, `as=properties`, tiles, tables without formatter, tooltips of charts, the lists and names of fields in the menus.
- **Formats:** default of `greenThreshold` in `percent`, objects in `special`, null values, numbers and booleans in `case`, `eachDigit` of `separators`, negative numbers in `thousands`, the default format of `timestamp`, the target of links.
- **Tiles, properties, XML, CSV, text table:** label padding, settings of properties, invalid XML, quotes in headers, literal `&lt;`.
- **Data viewer:** sorting by multiple fields, filters with special characters.
- **Charts:** sums with null values, category charts from arrays, `zoom=true` used as page zoom, chart defaults of the website are not changed.

Parts that need the Java application do not exist: the button to store the data of the data viewer in the file manager, and in the editor the parameters in the address of the page.

The time frame picker of the editor has been rewritten without Bootstrap (`src/editor/TimeframePicker.js`). The default is the last hour, like in the original. Differences:

- The arrows shift an offset like "Last 1 hour" from the current time, not from the time when it was chosen.
- Seconds and years are available as units too.
- A custom time needs a date and a time in all fields.
- If another time is chosen while a query is running, the query is executed again afterwards. The original ignores it.

### Tests

- The queries and assertions of the Java tests are unchanged, with three exceptions. `npm run check:gates` compares them with the Java files.
- The first exception is the parameter `useUTC`: in `testEarliest_and_EarliestSet`, `testLatest_and_LatestSet`, `testTimeformat`, `testTimeround` and `testTimetruncate` of `TestCFWQueryFunctions`, the parameter has been adapted in the queries. The assertions and the expected values are the same as in Java. Every change is listed in `CHANGED_QUERIES` in `scripts/porting/notes.mjs`, any other difference is still reported.
- The second exception is `TestCFWQueryGeneral.testParameterPlaceholderSubstitution`: the query keeps values `>= 20`, but the Java test expects more than 20, so it fails by chance if one of the random values is exactly 20. The assertion has been corrected from `20 < VALUE` to `20 <= VALUE`. `npm run check:gates` does not report this, because it compares the names, texts and numbers of the assertions, but not the operators.
- The third exception are four expected values in `testMedian` and `testMedian_Aggr` of `TestCFWQueryFunctions`. They contain the rounding of `median()` that has been fixed, for example 3 for the values 1 to 4, while the comment in the same Java test says 2.5. The values are listed in `CHANGED_VALUES` in `scripts/porting/notes.mjs`, any other difference is still reported.
- Tests use real random numbers. To repeat a run with the same ones, set the environment variable `CFWQUERY_SEED` to a number, which applies to every test.
- Files and users of the Java tests are provided with the public hooks.

### Licenses

The Core Framework and the library XRUtils have the MIT license.

### Manual

194 pages have been taken over. 32 of them contained something that is not correct for the JavaScript version (database, file manager, dashboards, menus of the application, icons) or a mistake in the text, and have been corrected: `000_query`, `100_query_cheatsheet`, `300_query_time`, `800_query_specialcases`, `chart`, `display`, `formatquery`, `movoutlier`, `percentiles`, `renameusefirst`, `set`, `source`, `statsmatrix`, `stored`, `credentials`, `earliest`, `fileCSV`, `fileExcel`, `fileJson`, `fileString`, `latest`, `max`, `message`, `now`, `sourceWebResponse`, `timeformat`, `timetruncate`, `userdata`, `csv`, `random`, `text` and `web`. The pages `source_direct` and `900_query_api` are new.

The examples of the formatters on the page `formatfield` are marked as queries instead of `bash`, and are separated with `;` if there are multiple ones, so that they can be tried in the editor.

The search in the content works without the library Lucene, in the browser. Like in Java, it finds every page with at least one of the words and shows the best ones first. Additionally it finds words that start with the searched text, and words in the title count more. In Java, only one of multiple pages with exactly the same score is shown, here all of them. The filter of the menu reacts while typing.
