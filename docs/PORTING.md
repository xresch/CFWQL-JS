<!-- Created by scripts/create-porting.mjs, do not change it by hand. -->
# Porting from Java to JavaScript

Source: `com.xresch.cfw.features.query`, and the source `web` of `com.xresch.cfw.extensions.web`.

| What | Number |
|---|---|
| Sources | 6 ported, and `direct` is new |
| Commands | 68, with 14 aliases |
| Functions | 117 |
| Status | 173 ported, 18 adapted |
| Test methods | 176 in 7 classes |
| Assertions | 1698 |
| Query strings in the tests | 159 |

- **Ported:** same behaviour as in Java. The chapter "Differences" contains the differences that apply to everything.
- **Adapted:** has an additional difference, for example because a browser has no access to a database.

`npm run check:gates` compares this list with the code, with the tests and with the Java project.

## Sources

| Name | File in src/sources | Manual | Status |
|---|---|---|---|
| `csv` | CFWQuerySourceCSV.js | - | Ported |
| `empty` | CFWQuerySourceEmpty.js | [source_empty.html](sources/source_empty.html) | Ported |
| `json` | CFWQuerySourceJson.js | [source_json.html](sources/source_json.html) | Ported |
| `random` | CFWQuerySourceRandom.js | [source_random.html](sources/source_random.html) | Ported |
| `text` | CFWQuerySourceText.js | [source_text.html](sources/source_text.html) | Adapted: New parameter `data` as a second name for `text` |
| `web` | CFWQuerySourceWeb.js | [source_web.html](sources/source_web.html) | Adapted: Synchronous XMLHttpRequest instead of a server-side client. CORS applies, only basic authentication, relative URLs are possible |
| `direct` | CFWQuerySourceDirect.js | [source_direct.html](sources/source_direct.html) | New: reads the data passed with `.data()` |

The other sources of the Java project are not part of this version: CFWQuerySourceAppDB, CFWQuerySourceApplog, CFWQuerySourceAuditlog, CFWQuerySourceCLI, CFWQuerySourceEAVStats, CFWQuerySourceFile, CFWQuerySourceGenericJDBC, CFWQuerySourceInfluxQL, CFWQuerySourceMSSQL, CFWQuerySourceMySQL, CFWQuerySourceOracle, CFWQuerySourcePostgres, CFWQuerySourceStored, CFWQuerySourceThreaddump.

## Commands

| Name | Aliases | File in src/commands | Manual | Status |
|---|---|---|---|---|
| `source` | `src` | CFWQueryCommandSource.js | - | Adapted: No separate thread for the source, the records are read before the next command starts |
| `aggregate` | - | CFWQueryCommandAggregate.js | - | Ported |
| `await` | - | CFWQueryCommandAwait.js | - | Adapted: Queries are executed one after another, so earlier queries are always completed |
| `bollbands` | - | CFWQueryCommandBollBands.js | - | Adapted: The documented default of `period` works |
| `changepoint` | - | CFWQueryCommandChangepoint.js | - | Ported |
| `chart` | - | CFWQueryCommandChart.js | - | Ported |
| `chartfields` | `formatchart` | CFWQueryCommandChartFields.js | - | Ported |
| `comment` | `off` | CFWQueryCommandComment.js | - | Ported |
| `crates` | `bin` | CFWQueryCommandCrates.js | - | Adapted: Error message for `type=alpha` with a step below 1 |
| `decompose` | - | CFWQueryCommandDecompose.js | - | Ported |
| `display` | - | CFWQueryCommandDisplay.js | - | Adapted: `store` is accepted but has no effect |
| `displayfields` | `formatdisplay` | CFWQueryCommandDisplayFields.js | - | Ported |
| `distinct` | `uniq`, `dedup` | CFWQueryCommandDistinct.js | - | Ported |
| `each` | - | CFWQueryCommandEach.js | - | Ported |
| `else` | - | CFWQueryCommandElse.js | - | Ported |
| `end` | - | CFWQueryCommandEnd.js | - | Ported |
| `execute` | - | CFWQueryCommandExecute.js | - | Ported |
| `filter` | `grep` | CFWQueryCommandFilter.js | - | Ported |
| `formatboxplot` | - | CFWQueryCommandFormatBoxplot.js | - | Ported |
| `formatcss` | - | CFWQueryCommandFormatCSS.js | - | Ported |
| `formatfield` | `fieldformat` | CFWQueryCommandFormatField.js | - | Ported |
| `formatlink` | - | CFWQueryCommandFormatLink.js | - | Ported |
| `formatquery` | - | CFWQueryCommandFormatQuery.js | - | Ported |
| `formatrecord` | `recordformat` | CFWQueryCommandFormatRecord.js | - | Ported |
| `forwardfill` | - | CFWQueryCommandForwardFill.js | - | Ported |
| `globals` | `global` | CFWQueryCommandGlobals.js | - | Ported |
| `hide` | - | CFWQueryCommandHide.js | - | Ported |
| `if` | - | CFWQueryCommandIf.js | - | Ported |
| `index` | - | CFWQueryCommandIndex.js | - | Ported |
| `keep` | - | CFWQueryCommandKeep.js | - | Ported |
| `maparrays` | - | CFWQueryCommandMapArrays.js | - | Ported |
| `message` | - | CFWQueryCommandMessage.js | - | Ported |
| `metadata` | `meta` | CFWQueryCommandMetadata.js | - | Ported |
| `mimic` | - | CFWQueryCommandMimic.js | - | Adapted: Message if there is no earlier result, works if nothing is left after removing commands |
| `movavg` | - | CFWQueryCommandMovAvg.js | - | Ported |
| `movdiff` | - | CFWQueryCommandMovDiff.js | - | Ported |
| `move` | - | CFWQueryCommandMove.js | - | Ported |
| `movoutlier` | - | CFWQueryCommandMovOutlier.js | - | Ported |
| `movstdev` | - | CFWQueryCommandMovStdev.js | - | Ported |
| `nullto` | - | CFWQueryCommandNullTo.js | - | Ported |
| `outlier` | - | CFWQueryCommandOutlier.js | - | Ported |
| `paramdefaults` | `defaultparams` | CFWQueryCommandParamDefaults.js | - | Ported |
| `parsecsv` | - | CFWQueryCommandParseCSV.js | - | Adapted: Ends if there are no records |
| `percentiles` | - | CFWQueryCommandPercentiles.js | - | Ported |
| `psar` | - | CFWQueryCommandPSAR.js | - | Ported |
| `record` | - | CFWQueryCommandRecord.js | - | Ported |
| `remove` | - | CFWQueryCommandRemove.js | - | Ported |
| `rename` | - | CFWQueryCommandRename.js | - | Ported |
| `renameUseFirst` | - | CFWQueryCommandRenameUseFirst.js | - | Ported |
| `resultcompare` | - | CFWQueryCommandResultCompare.js | - | Ported |
| `resultconcat` | - | CFWQueryCommandResultConcat.js | - | Ported |
| `resultcopy` | - | CFWQueryCommandResultCopy.js | - | Ported |
| `resultjoin` | - | CFWQueryCommandResultJoin.js | - | Ported |
| `resultremove` | - | CFWQueryCommandResultRemove.js | - | Adapted: Without names, all earlier results are removed |
| `rsi` | - | CFWQueryCommandRSI.js | - | Ported |
| `score` | - | CFWQueryCommandScore.js | - | Ported |
| `set` | - | CFWQueryCommandSet.js | - | Ported |
| `skip` | - | CFWQueryCommandSkip.js | - | Ported |
| `sort` | - | CFWQueryCommandSort.js | - | Ported |
| `stats` | - | CFWQueryCommandStats.js | - | Ported |
| `statsmatrix` | - | CFWQueryCommandStatsMatrix.js | - | Ported |
| `stored` | - | CFWQueryCommandStored.js | - | Adapted: Hook `storedQuery`. `params` is applied, message if the query does not exist |
| `tail` | - | CFWQueryCommandTail.js | - | Ported |
| `top` | - | CFWQueryCommandTop.js | - | Ported |
| `topN` | - | CFWQueryCommandTopN.js | - | Ported |
| `unbox` | - | CFWQueryCommandUnbox.js | - | Ported |
| `undefinedto` | `undefto` | CFWQueryCommandUndefinedTo.js | - | Ported |
| `unhide` | - | CFWQueryCommandUnhide.js | - | Ported |

The command `nomessage` is disabled in the Java project, and therefore not available in JavaScript as well.

## Functions

| Name | File in src/functions | Manual | Status |
|---|---|---|---|
| `abs` | CFWQueryFunctionAbs.js | - | Ported |
| `array` | CFWQueryFunctionArray.js | - | Ported |
| `arrayAdd` | CFWQueryFunctionArrayAdd.js | - | Ported |
| `arrayConcat` | CFWQueryFunctionArrayConcat.js | - | Ported |
| `arrayDedup` | CFWQueryFunctionArrayDedup.js | - | Ported |
| `arrayLookup` | CFWQueryFunctionArrayLookup.js | - | Ported |
| `arrayReverse` | CFWQueryFunctionArrayReverse.js | - | Ported |
| `arraySplit` | CFWQueryFunctionArraySplit.js | - | Adapted: A size of 0 or less returns one chunk |
| `arrayStringify` | CFWQueryFunctionArrayStringify.js | - | Ported |
| `avg` | CFWQueryFunctionAvg.js | - | Ported |
| `case` | CFWQueryFunctionCase.js | - | Ported |
| `ceil` | CFWQueryFunctionCeil.js | - | Ported |
| `clone` | CFWQueryFunctionClone.js | - | Ported |
| `coalesce` | CFWQueryFunctionCoalesce.js | - | Ported |
| `contains` | CFWQueryFunctionContains.js | [function_contains.html](functions/function_contains.html) | Ported |
| `corr` | CFWQueryFunctionCorr.js | - | Ported |
| `cos` | CFWQueryFunctionCos.js | - | Ported |
| `count` | CFWQueryFunctionCount.js | - | Ported |
| `countif` | CFWQueryFunctionCountIf.js | - | Ported |
| `countnulls` | CFWQueryFunctionCountNulls.js | [function_countnulls.html](functions/function_countnulls.html) | Ported |
| `credentials` | CFWQueryFunctionCredentials.js | - | Adapted: Hook `credentials` |
| `decode` | CFWQueryFunctionDecode.js | - | Ported |
| `decodeBase64` | CFWQueryFunctionDecodeBase64.js | - | Ported |
| `distinct` | CFWQueryFunctionDistinct.js | - | Ported |
| `distinctStream` | CFWQueryFunctionDistinctStream.js | - | Ported |
| `encode` | CFWQueryFunctionEncode.js | - | Ported |
| `encodeBase64` | CFWQueryFunctionEncodeBase64.js | - | Ported |
| `endsWith` | CFWQueryFunctionEndsWith.js | - | Ported |
| `earliest` | CFWQueryFunctionEarliest.js | - | Ported |
| `earliestSet` | CFWQueryFunctionEarliestSet.js | - | Ported |
| `extract` | CFWQueryFunctionExtract.js | - | Ported |
| `extractAll` | CFWQueryFunctionExtractAll.js | - | Ported |
| `extractBounds` | CFWQueryFunctionExtractBounds.js | - | Ported |
| `fields` | CFWQueryFunctionFields.js | - | Ported |
| `fieldsMatching` | CFWQueryFunctionFieldsMatching.js | - | Ported |
| `fileCSV` | CFWQueryFunctionFileCSV.js | - | Adapted: Hook `file`. The documented default separator works |
| `fileExcel` | CFWQueryFunctionFileExcel.js | - | Adapted: Hook `excel` |
| `fileJson` | CFWQueryFunctionFileJson.js | - | Adapted: Hook `file` |
| `fileString` | CFWQueryFunctionFileString.js | - | Adapted: Hook `file` |
| `first` | CFWQueryFunctionFirst.js | - | Ported |
| `floor` | CFWQueryFunctionFloor.js | - | Ported |
| `g` | CFWQueryFunctionG.js | - | Ported |
| `globals` | CFWQueryFunctionGlobals.js | - | Ported |
| `if` | CFWQueryFunctionIf.js | - | Ported |
| `indexof` | CFWQueryFunctionIndexOf.js | - | Ported |
| `interval` | CFWQueryFunctionInterval.js | - | Ported |
| `intervalpoints` | CFWQueryFunctionIntervalPoints.js | - | Ported |
| `intervalunit` | CFWQueryFunctionIntervalUnit.js | - | Ported |
| `isArray` | CFWQueryFunctionIsArray.js | - | Ported |
| `isboolean` | CFWQueryFunctionIsBoolean.js | - | Ported |
| `isnull` | CFWQueryFunctionIsNull.js | - | Ported |
| `isnullorempty` | CFWQueryFunctionIsNullOrEmpty.js | - | Ported |
| `isnumber` | CFWQueryFunctionIsNumber.js | - | Ported |
| `isobject` | CFWQueryFunctionIsObject.js | - | Ported |
| `isstring` | CFWQueryFunctionIsString.js | - | Ported |
| `isundef` | CFWQueryFunctionIsUndef.js | - | Ported |
| `last` | CFWQueryFunctionLast.js | - | Ported |
| `lastindexof` | CFWQueryFunctionLastIndexOf.js | [function_lastindexof.html](functions/function_lastindexof.html) | Ported |
| `latest` | CFWQueryFunctionLatest.js | [function_latest.html](functions/function_latest.html) | Ported |
| `latestSet` | CFWQueryFunctionLatestSet.js | - | Ported |
| `length` | CFWQueryFunctionLength.js | - | Ported |
| `literal` | CFWQueryFunctionLiteral.js | - | Ported |
| `lowercase` | CFWQueryFunctionLowercase.js | - | Ported |
| `m` | CFWQueryFunctionM.js | - | Ported |
| `matches` | CFWQueryFunctionMatches.js | - | Ported |
| `max` | CFWQueryFunctionMax.js | - | Ported |
| `median` | CFWQueryFunctionMedian.js | [function_median.html](functions/function_median.html) | Ported |
| `message` | CFWQueryFunctionMessage.js | - | Ported |
| `meta` | CFWQueryFunctionMeta.js | - | Ported |
| `min` | CFWQueryFunctionMin.js | [function_min.html](functions/function_min.html) | Ported |
| `now` | CFWQueryFunctionNow.js | - | Ported |
| `nullif` | CFWQueryFunctionNullIf.js | - | Ported |
| `nullto` | CFWQueryFunctionNullTo.js | - | Ported |
| `object` | CFWQueryFunctionObject.js | - | Ported |
| `objectLookup` | CFWQueryFunctionObjectLookup.js | - | Ported |
| `p` | CFWQueryFunctionP.js | - | Ported |
| `param` | CFWQueryFunctionParam.js | - | Ported |
| `perc` | CFWQueryFunctionPerc.js | [function_perc.html](functions/function_perc.html) | Ported |
| `prev` | CFWQueryFunctionPrev.js | - | Ported |
| `random` | CFWQueryFunctionRandom.js | - | Ported |
| `randomColorGroup` | CFWQueryFunctionRandomColorGroup.js | - | Ported |
| `randomColorHSL` | CFWQueryFunctionRandomColorHSL.js | - | Ported |
| `randomfloat` | CFWQueryFunctionRandomFloat.js | [function_randomfloat.html](functions/function_randomfloat.html) | Ported |
| `randomFrom` | CFWQueryFunctionRandomFrom.js | [function_randomfrom.html](functions/function_randomfrom.html) | Ported |
| `record` | CFWQueryFunctionRecord.js | - | Ported |
| `records` | CFWQueryFunctionRecords.js | - | Ported |
| `replace` | CFWQueryFunctionReplace.js | - | Ported |
| `replaceFirst` | CFWQueryFunctionReplaceFirst.js | - | Ported |
| `replaceRegex` | CFWQueryFunctionReplaceRegex.js | - | Ported |
| `round` | CFWQueryFunctionRound.js | - | Ported |
| `sin` | CFWQueryFunctionSin.js | - | Ported |
| `separators` | CFWQueryFunctionSeparators.js | - | Ported |
| `sourceEach` | CFWQueryFunctionSourceEach.js | - | Ported |
| `sourcepage` | CFWQueryFunctionSourcepage.js | - | Ported |
| `split` | CFWQueryFunctionSplit.js | - | Ported |
| `startsWith` | CFWQueryFunctionStartsWith.js | - | Ported |
| `stdev` | CFWQueryFunctionStdev.js | - | Ported |
| `subquery` | CFWQueryFunctionSubquery.js | - | Ported |
| `substring` | CFWQueryFunctionSubstring.js | [function_substring.html](functions/function_substring.html) | Ported |
| `sum` | CFWQueryFunctionSum.js | - | Ported |
| `sumif` | CFWQueryFunctionSumIf.js | - | Ported |
| `tan` | CFWQueryFunctionTan.js | - | Ported |
| `timeformat` | CFWQueryFunctionTimeFormat.js | - | Ported |
| `timeframeDuration` | CFWQueryFunctionTimeframeDuration.js | - | Ported |
| `timeframeMax` | CFWQueryFunctionTimeframeMax.js | - | Ported |
| `timeframeOffset` | CFWQueryFunctionTimeframeOffset.js | - | Ported |
| `timeOffset` | CFWQueryFunctionTimeOffset.js | - | Ported |
| `timeparse` | CFWQueryFunctionTimeParse.js | [function_timeparse.html](functions/function_timeparse.html) | Ported |
| `timeround` | CFWQueryFunctionTimeRound.js | - | Ported |
| `timetruncate` | CFWQueryFunctionTimeTruncate.js | - | Ported |
| `tojson` | CFWQueryFunctionToJSON.js | [function_tojson.html](functions/function_tojson.html) | Ported |
| `trim` | CFWQueryFunctionTrim.js | - | Ported |
| `type` | CFWQueryFunctionType.js | [function_type.html](functions/function_type.html) | Ported |
| `uppercase` | CFWQueryFunctionUppercase.js | - | Ported |
| `userdata` | CFWQueryFunctionUserdata.js | - | Adapted: Hook `user` |
| `value` | CFWQueryFunctionValue.js | - | Ported |
| `sourceWebResponse` | CFWQueryFunctionSourceWebResponse.js | - | Ported |

## Methods That Do Not Exist in JavaScript

All other methods of the classes above exist with the same name.

- `CFWQueryCommandSource.setSourceFetchingDone()`: only needed for the communication between threads
- `CFWQueryCommandSource.isSourceCommandInterrupted()`: only needed for the communication between threads

## Differences

Everything that is not listed in this chapter works like the Java original.

### The Environment

| Topic | Java | JavaScript |
|---|---|---|
| Execution | Every command is a thread | One command after the other. A command that does not finish is stopped with a warning, and the "Query Time Limit" still applies. The page does not react while a query is running, also with `executeAsync()` |
| Order of records | Can depend on the timing of the threads | Always the same |
| Class names | `CFWQuery` is the internal class of a query | `CFWQuery` is the public API, the port of the Java class is `CFWInternalQuery` |
| Endless commands | Wait until the query time limit | If a command does nothing five times in a row although the previous one is done, it is stopped with a warning |
| Time zone of the engine | `cfw_jvm_timezone` in `cfw.properties`, UTC by default | UTC by default, can be changed with `CFWQuery.setTimezone()`. `useClientTimezone` uses the zone of the browser |
| Time zone of the display | The one of the browser | The same: the formats `date` and `timestamp` and the axes of charts use the zone of the browser |
| Mistake in the query | `success` of the response depends on the servlet | `success` is false, the payload contains a table with the position of the mistake |
| Boolean without a value | NullPointerException in some comparisons | Is handled as false |
| Regular expressions | `java.util.regex` | Translated to JavaScript: inline flags, possessive quantifiers, atomic groups, `\Q...\E` and the classes of Java work. `(?i)` also ignores the case of letters like Ä, in Java only of A-Z. `(?i)` in the middle of an expression needs Chrome 125, Edge 125, Firefox 132 or Safari 26 |
| Browsers | - | At least Chrome 112, Edge 112, Firefox 116 or Safari 17 |
| Files, Excel, credentials, users, stored queries | Database of the application | Provided by the website with `CFWQuery.setHooks()`. Without the hook, the result contains an error message, never invented data |
| Permissions | Users of the application | Hook `hasPermission`. Without it, everything is permitted |
| Query history, statistics (Prometheus) | Saved on the server | Do not exist |
| Soft references for records | Used against memory problems | Do not exist in JavaScript |
| Parameters in placeholders | The name is used as regular expression, `$` and `\` in values have a special meaning | Name and value are used as they are |
| Parsing of a second value of the same name (`parse(String, HttpResponse)`) | Calls itself without end | Not carried over |

### Added for JavaScript

- **Source `direct`:** reads the data passed with `.data()`.
- **Source `text`, parameter `data`:** second name for `text`, so that the example `| source text data = 'This is my text'` works. If both are defined, `text` is used.
- **Source `web`, relative URLs:** `/data.json`, `./data.json` and `?a=b` belong to the server of the page.

### Limits of the Browser

- **Source `web`:** other servers have to permit the request (CORS), and the page waits for the response. `digest`, `ntlm` and `kerberos` create an error message, no request is sent. Headers that a browser does not permit are ignored with a warning.
- **Command `display`, parameter `store`:** is accepted, but there is no file manager to store something.

### Defects of the Original That Are Fixed

Found by reading the Java code while porting it. They have not been executed in Java.

| Where | Java | JavaScript |
|---|---|---|
| `stored`, `params` | Documented and read, but never used | The parameters are available in the stored query, and only there |
| `stored`, unknown ID | NullPointerException | Error message |
| `Pipeline.remove()` | IndexOutOfBoundsException if the only command is removed, for example `\| mimic ; \| mimic` or `stored remove=['source']` for a query that only has a source. If the last command is removed, the previous one still points to it | Works, the records are passed on |
| `mimic` without an earlier result or with an unknown name | NullPointerException | Error message |
| `resultremove` without names | ConcurrentModificationException, or a result is left | Removes all earlier results |
| `crates type=alpha` with a step below 1 | Never ends | Error message (0 uses the default of 10, as in Java) |
| `arraySplit()` with a size of 0 or less | Never ends | One chunk with all elements |
| `parsecsv` without any records | Never ends by itself | Ends |
| `bollbands` without `period` | NullPointerException, documented is a default of 20 | Uses 20 |
| `fileCSV()` without separator | Empty separator, documented is `,` | Uses `,` |
| `function().member` | The member access is changed permanently, following records use the path of earlier ones | Changed for the current record only |
| Mistake in the first command | NullPointerException while creating the details about the mistake | Details are part of the result |
| Text of a query in the content assist | Added to the page as HTML | Escaped |
| Description of source `web`, `as=plain` | Says that the field is named `response` | Says `result`, which is the name in both versions |

All of them are covered by tests in `test/js`, except the description of the source web.

### Defects of the Original That Are Kept

Changing them would change the results of existing queries. Except the last one, all are covered by the tests "defects of the Java original that are kept" in `test/js/api.test.js`.

- **`crates type=number`:** there are gaps between the ranges. With a step of 10, the value 10.5 is neither in `0 - 10` nor in `11 - 20`, and ends in the last crate like `>= 9991`.
- **`crates type=alpha`:** if the step does not divide 26 (also with the default of 10), values that do not start with a letter get the last range like `U - Z`. Otherwise they get `Other`.
- **`topn others=true`:** the last record is not part of the sum of "Others".
- **`changepoint` and `decompose`:** if all values of a group are null, every record of the group is returned twice.
- **`movstdev population=true`:** has no effect.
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

Parts that need the Java application do not exist: the button to store the data of the data viewer in the file manager, and in the editor the time frame picker and the parameters in the address of the page. The time frame is set with the option `timeframe` or the method `.timeframe()`.

### Tests

- The queries and assertions of the Java tests are unchanged. `npm run check:gates` compares them with the Java files.
- `TestCFWQueryGeneral.testParameterPlaceholderSubstitution` depends on chance, in Java as well: the query keeps values `>= 20`, but the test expects more than 20. It fails if one of the remaining random values is exactly 20. The test is unchanged and uses real random numbers like all others, so it sometimes fails without a mistake in the code. To repeat a run with the same random numbers, set the environment variable `CFWQUERY_SEED` to a number, which applies to every test.
- Files and users of the Java tests are provided with the public hooks.

### Licenses

The Core Framework and the library XRUtils have the MIT license, for XRUtils this is defined in its `pom.xml`. The header of one of its files, `XRCSV.java`, says `EPL-License`. This has not been decided here: the header is unchanged in `src/runtime/ported/XRCSV.js`, see the chapter "License" in README.md.

### Manual

194 pages have been taken over. 25 of them contained something that is not correct for the JavaScript version (database, file manager, dashboards, menus of the application) or a mistake in the text, and have been corrected: `000_query`, `100_query_cheatsheet`, `300_query_time`, `800_query_specialcases`, `chart`, `display`, `renameusefirst`, `source`, `statsmatrix`, `stored`, `credentials`, `earliest`, `fileCSV`, `fileExcel`, `fileJson`, `fileString`, `latest`, `message`, `now`, `timeformat`, `userdata`, `csv`, `random`, `text` and `web`. The pages `source_direct` and `900_query_api` are new.

## Test Methods

Every test method of the Java project, with the number of assertions and query strings.

### TestCFWQueryCommands

| Method | Assertions | Queries |
|---|---|---|
| testSpecialCaseNewLineAfterNegativeNumber | 2 | 1 |
| testAggregate | 16 | 1 |
| testAggregate_NoGrouping | 8 | 1 |
| testChart | 9 | 1 |
| testComments | 2 | 1 |
| testCrates | 18 | 5 |
| testDisplayAs | 13 | 1 |
| testDistinct_Dedup_Uniq | 4 | 1 |
| testExecute | 2 | 1 |
| testFilter_AND_OR | 10 | 1 |
| testFilter_NullValues | 2 | 1 |
| testFormatField_SingleField | 3 | 1 |
| testFormatField_TwoFieldsMultipleFormats | 8 | 1 |
| testFormatField_ArrayFieldsArrayFormats | 13 | 1 |
| testFormatLink | 6 | 1 |
| testFormatrecord | 7 | 1 |
| testGlobals | 3 | 1 |
| testKeep | 6 | 1 |
| testMetadata | 5 | 1 |
| testMimic | 2 | 1 |
| testMimic_CallingMimic | 4 | 1 |
| testMimic_DataBeforeMimic | 6 | 1 |
| testMimic_MultipleCallsAndTemplate | 6 | 1 |
| testMimic_RemoveLastCommand | 6 | 1 |
| testMimic_RemoveFirstCommand | 4 | 1 |
| testMimic_RemoveMultipleCommands | 6 | 1 |
| testNullTo | 4 | 1 |
| testParamdefaults | 10 | 1 |
| testRecord | 18 | 1 |
| testRecord_NamesFalse | 8 | 1 |
| testRemove | 6 | 1 |
| testRename | 5 | 1 |
| testResultCompare | 11 | 1 |
| testResultConcat | 5 | 1 |
| testResultCopy | 7 | 1 |
| testResultJoin_Inner | 8 | 1 |
| testResultJoin_Left | 11 | 1 |
| testResultJoin_Right | 11 | 1 |
| testResultJoin_NamedAndRemoveFalse | 11 | 1 |
| testResultRemove | 3 | 1 |
| testSet | 11 | 1 |
| testSort | 6 | 1 |
| testSource_Random | 5 | 1 |
| testSource_Text_Each | 5 | 1 |
| testStats | 18 | 1 |
| testUnbox | 16 | 1 |
| test_Tail | 7 | 1 |
| test_Top | 7 | 1 |
| test_Skip | 7 | 1 |
| testUndefTo | 8 | 1 |
| testUndefTo_Fields | 8 | 1 |

### TestCFWQueryFunctions

| Method | Assertions | Queries |
|---|---|---|
| testAbs | 8 | 1 |
| testArray | 13 | 1 |
| testArray_Aggr | 6 | 1 |
| testArrayDedup | 8 | 1 |
| testArrayLookup | 14 | 1 |
| testAvg | 11 | 1 |
| testAvg_Aggr | 6 | 1 |
| testCase | 14 | 1 |
| testCeil | 4 | 1 |
| testClone | 10 | 1 |
| testContains_Strings | 16 | 1 |
| testContains_Numbers | 18 | 1 |
| testContains_Booleans | 16 | 1 |
| testContains_Arrays | 23 | 1 |
| testContains_Objects | 17 | 1 |
| testContains_Nulls | 13 | 1 |
| testCos | 10 | 1 |
| testCount | 10 | 1 |
| testCount_Aggr | 6 | 1 |
| testCountif | 10 | 1 |
| testCountIf_Aggr | 7 | 1 |
| testCountnulls | 16 | 1 |
| testCountnulls_Aggr | 5 | 1 |
| testDecode | 3 | 1 |
| testDistinct | 14 | 1 |
| testDistinct_Aggr | 6 | 1 |
| testDistinctStream | 14 | 1 |
| testDistinctStream_Aggr | 10 | 1 |
| testEarliest_and_EarliestSet | 12 | 1 |
| testEncode | 3 | 1 |
| testExtract | 5 | 1 |
| testExtractBounds | 11 | 1 |
| testFields | 4 | 1 |
| testFileCSV | 5 | 2 |
| testFileJSON | 8 | 2 |
| testFileString | 3 | 2 |
| testFloor | 4 | 1 |
| testGlobals | 7 | 1 |
| testIf | 14 | 1 |
| testIndexOf_Strings | 14 | 1 |
| testIndexOf_Numbers | 9 | 1 |
| testIndexOf_Booleans | 9 | 1 |
| testIndexOf_Arrays | 9 | 1 |
| testIndexOf_Objects | 8 | 1 |
| testInterval_IntervalUnit_IntervalPoints | 14 | 1 |
| testIsArray | 11 | 1 |
| testIsBoolean | 12 | 1 |
| testIsNull | 9 | 1 |
| testIsNullOrEmpty | 9 | 1 |
| testIsNumber | 11 | 1 |
| testIsObject | 11 | 1 |
| testIsString | 10 | 1 |
| testIsUndef | 4 | 1 |
| testLatest_and_LatestSet | 12 | 1 |
| testLength | 11 | 1 |
| testLiteral | 6 | 1 |
| testMax | 9 | 1 |
| testMax_Aggr | 5 | 1 |
| testMedian | 11 | 1 |
| testMedian_Aggr | 6 | 1 |
| testMeta | 9 | 1 |
| testMin | 9 | 1 |
| testMin_Aggr | 5 | 1 |
| testNow | 5 | 1 |
| testNullto | 7 | 1 |
| testObjectLookup | 10 | 1 |
| testParam | 10 | 1 |
| testPerc | 24 | 1 |
| testPerc_Aggr | 6 | 1 |
| testRandom | 8 | 1 |
| testRandomFloat | 8 | 1 |
| testRandomFrom | 7 | 1 |
| testReplace | 9 | 1 |
| testRound | 7 | 1 |
| testSin | 10 | 1 |
| testSplit | 11 | 1 |
| testStdev | 31 | 1 |
| testStdev_Aggr | 6 | 1 |
| testSumIf | 5 | 1 |
| testSumIf_Aggr | 7 | 1 |
| testTan | 10 | 1 |
| testTimeformat | 14 | 1 |
| testTimeframeOffset | 2 | 1 |
| testTimeround | 8 | 1 |
| testTimetruncate | 9 | 1 |
| testUserdata | 10 | 1 |

### TestCFWQueryGeneral

| Method | Assertions | Queries |
|---|---|---|
| testParameterPlaceholderSubstitution | 4 | 1 |

### TestCFWQueryParsing

| Method | Assertions | Queries |
|---|---|---|
| testSimpleSourceQuery | 2 | 0 |
| testPipedCommands | 3 | 1 |
| testMultipleQueries | 4 | 2 |
| testArray | 3 | 1 |
| testArraySquareBraces | 3 | 1 |
| testArrayAccess | 3 | 1 |
| testArrayWithBinaryExpression | 7 | 0 |
| testArraysWithinArrays | 9 | 0 |
| testBinaryExpression | 19 | 0 |
| testBinaryExpressionKeywords | 12 | 0 |
| testGroupWithBinaryExpression | 4 | 0 |
| testGroupWithBinaryExpression2 | 4 | 0 |

### TestCFWQueryParts

| Method | Assertions | Queries |
|---|---|---|
| testQueryPartValue | 64 | 0 |
| testQueryPartArray | 8 | 0 |
| testQueryPartJsonMemberAccess_getValue | 5 | 0 |
| testQueryPartJsonMemberAccess_setValue | 8 | 0 |
| testQueryPartJsonMemberAccess_usingFunctions | 9 | 1 |
| testQueryPartJsonMemberAccess_accessMemberFromArray | 12 | 1 |
| testQueryPartJsonMemberAccess_accessMemberFromArrayAndConcat | 15 | 1 |
| testQueryPartJsonMemberAccess_accessArrayAndAssignValue | 8 | 1 |
| testQueryPartAssignment | 5 | 0 |
| testQueryPartBinaryExpressionCompareStrings | 12 | 0 |
| testQueryPartBinaryExpressionCompareStringAndNumber | 32 | 0 |
| testQueryPartBinaryExpressionCalculateStringAndNumber | 8 | 0 |
| testQueryPartBinaryExpressionOperatorPrecedence | 20 | 1 |
| testQueryPartBinaryExpression_WithBraces | 27 | 1 |

### TestCFWQueryTokenizer

| Method | Assertions | Queries |
|---|---|---|
| testTokenizerSingleCharacter | 2 | 0 |
| testTokenizerBasics | 22 | 0 |
| testTokenizerNumbers | 16 | 0 |
| testTokenizerSplit | 12 | 0 |
| testTokenizerQuotesAndBackticks | 18 | 0 |
| testTokenizerKeywordsCaseSensitive | 18 | 0 |
| testTokenizerKeywordsCaseInsensitive | 16 | 0 |
| testTokenizerSignsAndOperators | 42 | 0 |
| testSourceSyntax | 9 | 2 |

### TestTokenizerOld

| Method | Assertions | Queries |
|---|---|---|
| testTokenizeIgnoreDoubleQuotedText | 6 | 0 |
| testTokenizeIgnoreSingleQuotedText | 6 | 0 |
| testTokenizeNoSpaceBeforeAndAfterDelimiter | 3 | 0 |
