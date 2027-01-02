<!-- Created by scripts/create-porting.mjs, do not change it by hand. -->
# Porting from Java to JavaScript

Source: `com.xresch.cfw.features.query`, and the source `web` of `com.xresch.cfw.extensions.web`.

| What | Number |
|---|---|
| Sources | 6 ported, and `direct` is new |
| Commands | 68, with 14 aliases |
| Functions | 117 |
| Status | 170 ported, 21 adapted |
| Test methods | 176 in 7 classes |
| Assertions | 1698 |
| Query strings in the tests | 159 |

- **Ported:** same behaviour as in Java. The chapter "Differences" contains the differences that apply to everything.
- **Adapted:** has an additional difference, for example because a browser has no access to a database.

`npm run check:gates` compares this list with the code, with the tests and with the Java project.

## Sources

| Name | File in src/sources | Manual | Status |
|---|---|---|---|
| `csv` | CFWQuerySourceCSV.js | [source_csv.html](sources/source_csv.html) | Ported |
| `empty` | CFWQuerySourceEmpty.js | [source_empty.html](sources/source_empty.html) | Ported |
| `json` | CFWQuerySourceJson.js | [source_json.html](sources/source_json.html) | Ported |
| `random` | CFWQuerySourceRandom.js | [source_random.html](sources/source_random.html) | Ported |
| `text` | CFWQuerySourceText.js | [source_text.html](sources/source_text.html) | Adapted: New parameter `data` as a second name for `text` |
| `web` | CFWQuerySourceWeb.js | [source_web.html](sources/source_web.html) | Adapted: XMLHttpRequest instead of a server-side client, synchronous with execute(). CORS applies, only basic authentication, relative URLs are possible |
| `direct` | CFWQuerySourceDirect.js | [source_direct.html](sources/source_direct.html) | New: reads the data passed with `.data()` |

The other sources of the Java project are not part of this version: CFWQuerySourceAppDB, CFWQuerySourceApplog, CFWQuerySourceAuditlog, CFWQuerySourceCLI, CFWQuerySourceEAVStats, CFWQuerySourceFile, CFWQuerySourceGenericJDBC, CFWQuerySourceInfluxQL, CFWQuerySourceMSSQL, CFWQuerySourceMySQL, CFWQuerySourceOracle, CFWQuerySourcePostgres, CFWQuerySourceStored, CFWQuerySourceThreaddump.

## Commands

| Name | Aliases | File in src/commands | Manual | Status |
|---|---|---|---|---|
| `source` | `src` | CFWQueryCommandSource.js | [command_source.html](commands/command_source.html) | Adapted: No separate thread for the source, the records are read before the next command starts |
| `aggregate` | - | CFWQueryCommandAggregate.js | [command_aggregate.html](commands/command_aggregate.html) | Ported |
| `await` | - | CFWQueryCommandAwait.js | [command_await.html](commands/command_await.html) | Adapted: Queries are executed one after another, so earlier queries are always completed |
| `bollbands` | - | CFWQueryCommandBollBands.js | [command_bollbands.html](commands/command_bollbands.html) | Adapted: The documented default of `period` works, and the bands have the right width for a `period` above 20 |
| `changepoint` | - | CFWQueryCommandChangepoint.js | [command_changepoint.html](commands/command_changepoint.html) | Ported |
| `chart` | - | CFWQueryCommandChart.js | [command_chart.html](commands/command_chart.html) | Ported |
| `chartfields` | `formatchart` | CFWQueryCommandChartFields.js | [command_chartfields.html](commands/command_chartfields.html) | Adapted: Fields given by functions like `fields()` are displayed as charts as well |
| `comment` | `off` | CFWQueryCommandComment.js | [command_comment.html](commands/command_comment.html) | Ported |
| `crates` | `bin` | CFWQueryCommandCrates.js | [command_crates.html](commands/command_crates.html) | Adapted: Error message for `type=alpha` with a step below 1 |
| `decompose` | - | CFWQueryCommandDecompose.js | [command_decompose.html](commands/command_decompose.html) | Ported |
| `display` | - | CFWQueryCommandDisplay.js | [command_display.html](commands/command_display.html) | Adapted: `store` is accepted but has no effect |
| `displayfields` | `formatdisplay` | CFWQueryCommandDisplayFields.js | [command_displayfields.html](commands/command_displayfields.html) | Adapted: Fields given by functions like `fields()` are formatted as well. Without `visiblefields`, the fields of the records in the cell are shown, not the ones of the main result |
| `distinct` | `uniq`, `dedup` | CFWQueryCommandDistinct.js | [command_distinct.html](commands/command_distinct.html) | Ported |
| `each` | - | CFWQueryCommandEach.js | [command_each.html](commands/command_each.html) | Ported |
| `else` | - | CFWQueryCommandElse.js | [command_else.html](commands/command_else.html) | Ported |
| `end` | - | CFWQueryCommandEnd.js | [command_end.html](commands/command_end.html) | Ported |
| `execute` | - | CFWQueryCommandExecute.js | [command_execute.html](commands/command_execute.html) | Ported |
| `filter` | `grep` | CFWQueryCommandFilter.js | [command_filter.html](commands/command_filter.html) | Ported |
| `formatboxplot` | - | CFWQueryCommandFormatBoxplot.js | [command_formatboxplot.html](commands/command_formatboxplot.html) | Ported |
| `formatcss` | - | CFWQueryCommandFormatCSS.js | [command_formatcss.html](commands/command_formatcss.html) | Ported |
| `formatfield` | `fieldformat` | CFWQueryCommandFormatField.js | [command_formatfield.html](commands/command_formatfield.html) | Ported |
| `formatlink` | - | CFWQueryCommandFormatLink.js | [command_formatlink.html](commands/command_formatlink.html) | Ported |
| `formatquery` | - | CFWQueryCommandFormatQuery.js | [command_formatquery.html](commands/command_formatquery.html) | Adapted: The parameter `icon` does not exist, the default label is `+` |
| `formatrecord` | `recordformat` | CFWQueryCommandFormatRecord.js | [command_formatrecord.html](commands/command_formatrecord.html) | Ported |
| `forwardfill` | - | CFWQueryCommandForwardFill.js | [command_forwardfill.html](commands/command_forwardfill.html) | Ported |
| `globals` | `global` | CFWQueryCommandGlobals.js | [command_globals.html](commands/command_globals.html) | Ported |
| `hide` | - | CFWQueryCommandHide.js | [command_hide.html](commands/command_hide.html) | Ported |
| `if` | - | CFWQueryCommandIf.js | [command_if.html](commands/command_if.html) | Ported |
| `index` | - | CFWQueryCommandIndex.js | [command_index.html](commands/command_index.html) | Ported |
| `keep` | - | CFWQueryCommandKeep.js | [command_keep.html](commands/command_keep.html) | Ported |
| `maparrays` | - | CFWQueryCommandMapArrays.js | [command_maparrays.html](commands/command_maparrays.html) | Ported |
| `message` | - | CFWQueryCommandMessage.js | [command_message.html](commands/command_message.html) | Ported |
| `metadata` | `meta` | CFWQueryCommandMetadata.js | [command_metadata.html](commands/command_metadata.html) | Ported |
| `mimic` | - | CFWQueryCommandMimic.js | [command_mimic.html](commands/command_mimic.html) | Adapted: Message if there is no earlier result, works if nothing is left after removing commands |
| `movavg` | - | CFWQueryCommandMovAvg.js | [command_movavg.html](commands/command_movavg.html) | Ported |
| `movdiff` | - | CFWQueryCommandMovDiff.js | [command_movdiff.html](commands/command_movdiff.html) | Ported |
| `move` | - | CFWQueryCommandMove.js | [command_move.html](commands/command_move.html) | Ported |
| `movoutlier` | - | CFWQueryCommandMovOutlier.js | [command_movoutlier.html](commands/command_movoutlier.html) | Ported |
| `movstdev` | - | CFWQueryCommandMovStdev.js | [command_movstdev.html](commands/command_movstdev.html) | Ported |
| `nullto` | - | CFWQueryCommandNullTo.js | [command_nullto.html](commands/command_nullto.html) | Ported |
| `outlier` | - | CFWQueryCommandOutlier.js | [command_outlier.html](commands/command_outlier.html) | Ported |
| `paramdefaults` | `defaultparams` | CFWQueryCommandParamDefaults.js | [command_paramdefaults.html](commands/command_paramdefaults.html) | Ported |
| `parsecsv` | - | CFWQueryCommandParseCSV.js | [command_parsecsv.html](commands/command_parsecsv.html) | Adapted: Ends if there are no records. With multiple fields, only the record with the headers is removed. Message if there is no header |
| `percentiles` | - | CFWQueryCommandPercentiles.js | [command_percentiles.html](commands/command_percentiles.html) | Ported |
| `psar` | - | CFWQueryCommandPSAR.js | [command_psar.html](commands/command_psar.html) | Ported |
| `record` | - | CFWQueryCommandRecord.js | [command_record.html](commands/command_record.html) | Ported |
| `remove` | - | CFWQueryCommandRemove.js | [command_remove.html](commands/command_remove.html) | Ported |
| `rename` | - | CFWQueryCommandRename.js | [command_rename.html](commands/command_rename.html) | Ported |
| `renameUseFirst` | - | CFWQueryCommandRenameUseFirst.js | [command_renameUseFirst.html](commands/command_renameUseFirst.html) | Ported |
| `resultcompare` | - | CFWQueryCommandResultCompare.js | [command_resultcompare.html](commands/command_resultcompare.html) | Ported |
| `resultconcat` | - | CFWQueryCommandResultConcat.js | [command_resultconcat.html](commands/command_resultconcat.html) | Ported |
| `resultcopy` | - | CFWQueryCommandResultCopy.js | [command_resultcopy.html](commands/command_resultcopy.html) | Ported |
| `resultjoin` | - | CFWQueryCommandResultJoin.js | [command_resultjoin.html](commands/command_resultjoin.html) | Ported |
| `resultremove` | - | CFWQueryCommandResultRemove.js | [command_resultremove.html](commands/command_resultremove.html) | Adapted: Without names, all earlier results are removed |
| `rsi` | - | CFWQueryCommandRSI.js | [command_rsi.html](commands/command_rsi.html) | Ported |
| `score` | - | CFWQueryCommandScore.js | [command_score.html](commands/command_score.html) | Ported |
| `set` | - | CFWQueryCommandSet.js | [command_set.html](commands/command_set.html) | Ported |
| `skip` | - | CFWQueryCommandSkip.js | [command_skip.html](commands/command_skip.html) | Ported |
| `sort` | - | CFWQueryCommandSort.js | [command_sort.html](commands/command_sort.html) | Ported |
| `stats` | - | CFWQueryCommandStats.js | [command_stats.html](commands/command_stats.html) | Ported |
| `statsmatrix` | - | CFWQueryCommandStatsMatrix.js | [command_statsmatrix.html](commands/command_statsmatrix.html) | Ported |
| `stored` | - | CFWQueryCommandStored.js | [command_stored.html](commands/command_stored.html) | Adapted: Hook `storedQuery`. `params` is applied, message if the query does not exist |
| `tail` | - | CFWQueryCommandTail.js | [command_tail.html](commands/command_tail.html) | Ported |
| `top` | - | CFWQueryCommandTop.js | [command_top.html](commands/command_top.html) | Ported |
| `topN` | - | CFWQueryCommandTopN.js | [command_topN.html](commands/command_topN.html) | Ported |
| `unbox` | - | CFWQueryCommandUnbox.js | [command_unbox.html](commands/command_unbox.html) | Ported |
| `undefinedto` | `undefto` | CFWQueryCommandUndefinedTo.js | [command_undefinedto.html](commands/command_undefinedto.html) | Ported |
| `unhide` | - | CFWQueryCommandUnhide.js | [command_unhide.html](commands/command_unhide.html) | Ported |

The command `nomessage` is disabled in the Java project, and therefore not available in JavaScript as well.

## Functions

| Name | File in src/functions | Manual | Status |
|---|---|---|---|
| `abs` | CFWQueryFunctionAbs.js | [function_abs.html](functions/function_abs.html) | Ported |
| `array` | CFWQueryFunctionArray.js | [function_array.html](functions/function_array.html) | Ported |
| `arrayAdd` | CFWQueryFunctionArrayAdd.js | [function_arrayAdd.html](functions/function_arrayAdd.html) | Ported |
| `arrayConcat` | CFWQueryFunctionArrayConcat.js | [function_arrayConcat.html](functions/function_arrayConcat.html) | Ported |
| `arrayDedup` | CFWQueryFunctionArrayDedup.js | [function_arrayDedup.html](functions/function_arrayDedup.html) | Ported |
| `arrayLookup` | CFWQueryFunctionArrayLookup.js | [function_arrayLookup.html](functions/function_arrayLookup.html) | Ported |
| `arrayReverse` | CFWQueryFunctionArrayReverse.js | [function_arrayReverse.html](functions/function_arrayReverse.html) | Ported |
| `arraySplit` | CFWQueryFunctionArraySplit.js | [function_arraySplit.html](functions/function_arraySplit.html) | Adapted: A size of 0 or less returns one chunk |
| `arrayStringify` | CFWQueryFunctionArrayStringify.js | [function_arrayStringify.html](functions/function_arrayStringify.html) | Ported |
| `avg` | CFWQueryFunctionAvg.js | [function_avg.html](functions/function_avg.html) | Ported |
| `case` | CFWQueryFunctionCase.js | [function_case.html](functions/function_case.html) | Ported |
| `ceil` | CFWQueryFunctionCeil.js | [function_ceil.html](functions/function_ceil.html) | Ported |
| `clone` | CFWQueryFunctionClone.js | [function_clone.html](functions/function_clone.html) | Ported |
| `coalesce` | CFWQueryFunctionCoalesce.js | [function_coalesce.html](functions/function_coalesce.html) | Ported |
| `contains` | CFWQueryFunctionContains.js | [function_contains.html](functions/function_contains.html) | Ported |
| `corr` | CFWQueryFunctionCorr.js | [function_corr.html](functions/function_corr.html) | Ported |
| `cos` | CFWQueryFunctionCos.js | [function_cos.html](functions/function_cos.html) | Ported |
| `count` | CFWQueryFunctionCount.js | [function_count.html](functions/function_count.html) | Ported |
| `countif` | CFWQueryFunctionCountIf.js | [function_countif.html](functions/function_countif.html) | Ported |
| `countnulls` | CFWQueryFunctionCountNulls.js | [function_countnulls.html](functions/function_countnulls.html) | Ported |
| `credentials` | CFWQueryFunctionCredentials.js | [function_credentials.html](functions/function_credentials.html) | Adapted: Hook `credentials` |
| `decode` | CFWQueryFunctionDecode.js | [function_decode.html](functions/function_decode.html) | Ported |
| `decodeBase64` | CFWQueryFunctionDecodeBase64.js | [function_decodeBase64.html](functions/function_decodeBase64.html) | Ported |
| `distinct` | CFWQueryFunctionDistinct.js | [function_distinct.html](functions/function_distinct.html) | Ported |
| `distinctStream` | CFWQueryFunctionDistinctStream.js | [function_distinctStream.html](functions/function_distinctStream.html) | Ported |
| `encode` | CFWQueryFunctionEncode.js | [function_encode.html](functions/function_encode.html) | Ported |
| `encodeBase64` | CFWQueryFunctionEncodeBase64.js | [function_encodeBase64.html](functions/function_encodeBase64.html) | Ported |
| `endsWith` | CFWQueryFunctionEndsWith.js | [function_endsWith.html](functions/function_endsWith.html) | Ported |
| `earliest` | CFWQueryFunctionEarliest.js | [function_earliest.html](functions/function_earliest.html) | Ported |
| `earliestSet` | CFWQueryFunctionEarliestSet.js | [function_earliestSet.html](functions/function_earliestSet.html) | Ported |
| `extract` | CFWQueryFunctionExtract.js | [function_extract.html](functions/function_extract.html) | Ported |
| `extractAll` | CFWQueryFunctionExtractAll.js | [function_extractAll.html](functions/function_extractAll.html) | Ported |
| `extractBounds` | CFWQueryFunctionExtractBounds.js | [function_extractBounds.html](functions/function_extractBounds.html) | Ported |
| `fields` | CFWQueryFunctionFields.js | [function_fields.html](functions/function_fields.html) | Ported |
| `fieldsMatching` | CFWQueryFunctionFieldsMatching.js | [function_fieldsMatching.html](functions/function_fieldsMatching.html) | Ported |
| `fileCSV` | CFWQueryFunctionFileCSV.js | [function_fileCSV.html](functions/function_fileCSV.html) | Adapted: Hook `file`. The documented default separator works |
| `fileExcel` | CFWQueryFunctionFileExcel.js | [function_fileExcel.html](functions/function_fileExcel.html) | Adapted: Hook `excel` |
| `fileJson` | CFWQueryFunctionFileJson.js | [function_fileJson.html](functions/function_fileJson.html) | Adapted: Hook `file` |
| `fileString` | CFWQueryFunctionFileString.js | [function_fileString.html](functions/function_fileString.html) | Adapted: Hook `file` |
| `first` | CFWQueryFunctionFirst.js | [function_first.html](functions/function_first.html) | Ported |
| `floor` | CFWQueryFunctionFloor.js | [function_floor.html](functions/function_floor.html) | Ported |
| `g` | CFWQueryFunctionG.js | [function_globals.html](functions/function_globals.html) | Ported |
| `globals` | CFWQueryFunctionGlobals.js | [function_globals.html](functions/function_globals.html) | Ported |
| `if` | CFWQueryFunctionIf.js | [function_if.html](functions/function_if.html) | Ported |
| `indexof` | CFWQueryFunctionIndexOf.js | [function_indexof.html](functions/function_indexof.html) | Ported |
| `interval` | CFWQueryFunctionInterval.js | [function_interval.html](functions/function_interval.html) | Ported |
| `intervalpoints` | CFWQueryFunctionIntervalPoints.js | [function_intervalpoints.html](functions/function_intervalpoints.html) | Ported |
| `intervalunit` | CFWQueryFunctionIntervalUnit.js | [function_intervalunit.html](functions/function_intervalunit.html) | Ported |
| `isArray` | CFWQueryFunctionIsArray.js | [function_isArray.html](functions/function_isArray.html) | Ported |
| `isboolean` | CFWQueryFunctionIsBoolean.js | [function_isboolean.html](functions/function_isboolean.html) | Ported |
| `isnull` | CFWQueryFunctionIsNull.js | [function_isnull.html](functions/function_isnull.html) | Ported |
| `isnullorempty` | CFWQueryFunctionIsNullOrEmpty.js | [function_isnullorempty.html](functions/function_isnullorempty.html) | Ported |
| `isnumber` | CFWQueryFunctionIsNumber.js | [function_isnumber.html](functions/function_isnumber.html) | Ported |
| `isobject` | CFWQueryFunctionIsObject.js | [function_isobject.html](functions/function_isobject.html) | Ported |
| `isstring` | CFWQueryFunctionIsString.js | [function_isstring.html](functions/function_isstring.html) | Ported |
| `isundef` | CFWQueryFunctionIsUndef.js | [function_isundef.html](functions/function_isundef.html) | Ported |
| `last` | CFWQueryFunctionLast.js | [function_last.html](functions/function_last.html) | Ported |
| `lastindexof` | CFWQueryFunctionLastIndexOf.js | [function_lastindexof.html](functions/function_lastindexof.html) | Ported |
| `latest` | CFWQueryFunctionLatest.js | [function_latest.html](functions/function_latest.html) | Ported |
| `latestSet` | CFWQueryFunctionLatestSet.js | [function_latestSet.html](functions/function_latestSet.html) | Ported |
| `length` | CFWQueryFunctionLength.js | [function_length.html](functions/function_length.html) | Ported |
| `literal` | CFWQueryFunctionLiteral.js | [function_literal.html](functions/function_literal.html) | Ported |
| `lowercase` | CFWQueryFunctionLowercase.js | [function_lowercase.html](functions/function_lowercase.html) | Ported |
| `m` | CFWQueryFunctionM.js | [function_meta.html](functions/function_meta.html) | Ported |
| `matches` | CFWQueryFunctionMatches.js | [function_matches.html](functions/function_matches.html) | Ported |
| `max` | CFWQueryFunctionMax.js | [function_max.html](functions/function_max.html) | Ported |
| `median` | CFWQueryFunctionMedian.js | [function_median.html](functions/function_median.html) | Ported |
| `message` | CFWQueryFunctionMessage.js | [function_message.html](functions/function_message.html) | Ported |
| `meta` | CFWQueryFunctionMeta.js | [function_meta.html](functions/function_meta.html) | Ported |
| `min` | CFWQueryFunctionMin.js | [function_min.html](functions/function_min.html) | Ported |
| `now` | CFWQueryFunctionNow.js | [function_now.html](functions/function_now.html) | Ported |
| `nullif` | CFWQueryFunctionNullIf.js | [function_nullif.html](functions/function_nullif.html) | Ported |
| `nullto` | CFWQueryFunctionNullTo.js | [function_nullto.html](functions/function_nullto.html) | Ported |
| `object` | CFWQueryFunctionObject.js | [function_object.html](functions/function_object.html) | Ported |
| `objectLookup` | CFWQueryFunctionObjectLookup.js | [function_objectLookup.html](functions/function_objectLookup.html) | Ported |
| `p` | CFWQueryFunctionP.js | [function_param.html](functions/function_param.html) | Ported |
| `param` | CFWQueryFunctionParam.js | [function_param.html](functions/function_param.html) | Ported |
| `perc` | CFWQueryFunctionPerc.js | [function_perc.html](functions/function_perc.html) | Ported |
| `prev` | CFWQueryFunctionPrev.js | [function_prev.html](functions/function_prev.html) | Ported |
| `random` | CFWQueryFunctionRandom.js | [function_random.html](functions/function_random.html) | Ported |
| `randomColorGroup` | CFWQueryFunctionRandomColorGroup.js | [function_randomColorGroup.html](functions/function_randomColorGroup.html) | Ported |
| `randomColorHSL` | CFWQueryFunctionRandomColorHSL.js | [function_randomColorHSL.html](functions/function_randomColorHSL.html) | Ported |
| `randomfloat` | CFWQueryFunctionRandomFloat.js | [function_randomfloat.html](functions/function_randomfloat.html) | Ported |
| `randomFrom` | CFWQueryFunctionRandomFrom.js | [function_randomfrom.html](functions/function_randomfrom.html) | Ported |
| `record` | CFWQueryFunctionRecord.js | [function_record.html](functions/function_record.html) | Ported |
| `records` | CFWQueryFunctionRecords.js | [function_records.html](functions/function_records.html) | Ported |
| `replace` | CFWQueryFunctionReplace.js | [function_replace.html](functions/function_replace.html) | Ported |
| `replaceFirst` | CFWQueryFunctionReplaceFirst.js | [function_replaceFirst.html](functions/function_replaceFirst.html) | Ported |
| `replaceRegex` | CFWQueryFunctionReplaceRegex.js | [function_replaceRegex.html](functions/function_replaceRegex.html) | Ported |
| `round` | CFWQueryFunctionRound.js | [function_round.html](functions/function_round.html) | Ported |
| `sin` | CFWQueryFunctionSin.js | [function_sin.html](functions/function_sin.html) | Ported |
| `separators` | CFWQueryFunctionSeparators.js | [function_separators.html](functions/function_separators.html) | Ported |
| `sourceEach` | CFWQueryFunctionSourceEach.js | [function_sourceEach.html](functions/function_sourceEach.html) | Ported |
| `sourcepage` | CFWQueryFunctionSourcepage.js | [function_sourcepage.html](functions/function_sourcepage.html) | Ported |
| `split` | CFWQueryFunctionSplit.js | [function_split.html](functions/function_split.html) | Ported |
| `startsWith` | CFWQueryFunctionStartsWith.js | [function_startsWith.html](functions/function_startsWith.html) | Ported |
| `stdev` | CFWQueryFunctionStdev.js | [function_stdev.html](functions/function_stdev.html) | Ported |
| `subquery` | CFWQueryFunctionSubquery.js | [function_subquery.html](functions/function_subquery.html) | Ported |
| `substring` | CFWQueryFunctionSubstring.js | [function_substring.html](functions/function_substring.html) | Ported |
| `sum` | CFWQueryFunctionSum.js | [function_sum.html](functions/function_sum.html) | Ported |
| `sumif` | CFWQueryFunctionSumIf.js | [function_sumif.html](functions/function_sumif.html) | Ported |
| `tan` | CFWQueryFunctionTan.js | [function_tan.html](functions/function_tan.html) | Ported |
| `timeformat` | CFWQueryFunctionTimeFormat.js | [function_timeformat.html](functions/function_timeformat.html) | Ported |
| `timeframeDuration` | CFWQueryFunctionTimeframeDuration.js | [function_timeframeDuration.html](functions/function_timeframeDuration.html) | Ported |
| `timeframeMax` | CFWQueryFunctionTimeframeMax.js | [function_timeframeMax.html](functions/function_timeframeMax.html) | Ported |
| `timeframeOffset` | CFWQueryFunctionTimeframeOffset.js | [function_timeframeOffset.html](functions/function_timeframeOffset.html) | Ported |
| `timeOffset` | CFWQueryFunctionTimeOffset.js | [function_timeOffset.html](functions/function_timeOffset.html) | Ported |
| `timeparse` | CFWQueryFunctionTimeParse.js | [function_timeparse.html](functions/function_timeparse.html) | Ported |
| `timeround` | CFWQueryFunctionTimeRound.js | [function_timeround.html](functions/function_timeround.html) | Ported |
| `timetruncate` | CFWQueryFunctionTimeTruncate.js | [function_timetruncate.html](functions/function_timetruncate.html) | Ported |
| `tojson` | CFWQueryFunctionToJSON.js | [function_tojson.html](functions/function_tojson.html) | Ported |
| `trim` | CFWQueryFunctionTrim.js | [function_trim.html](functions/function_trim.html) | Ported |
| `type` | CFWQueryFunctionType.js | [function_type.html](functions/function_type.html) | Ported |
| `uppercase` | CFWQueryFunctionUppercase.js | [function_uppercase.html](functions/function_uppercase.html) | Ported |
| `userdata` | CFWQueryFunctionUserdata.js | [function_userdata.html](functions/function_userdata.html) | Adapted: Hook `user` |
| `value` | CFWQueryFunctionValue.js | [function_value.html](functions/function_value.html) | Ported |
| `sourceWebResponse` | CFWQueryFunctionSourceWebResponse.js | [function_sourceWebResponse.html](functions/function_sourceWebResponse.html) | Ported |

## Methods That Do Not Exist in JavaScript

All other methods of the classes above exist, either in the class itself or in its base class. They have the same name, except for the ones in the next chapter.

- `CFWQueryCommandSource.setSourceFetchingDone()`: only needed for the communication between threads
- `CFWQueryCommandSource.isSourceCommandInterrupted()`: only needed for the communication between threads

## Names That Are Shorter in JavaScript

Applies to all classes, so that the files load faster.

| Java | JavaScript |
|---|---|
| `addProperty` | `addProp` |
| `COMMAND_NAME` | `NAME` |
| `descriptionShort` | `summary` |
| `descriptionSyntax` | `syntax` |
| `descriptionSyntaxDetailsHTML` | `syntaxDetails` |
| `formatterDefinitionArray` | `formatterList` |
| `FUNCTION_NAME` | `NAME` |
| `getAsBigDecimal` | `asDecimal` |
| `getAsBoolean` | `asBoolean` |
| `getAsInteger` | `asInteger` |
| `getAsJsonArray` | `asArray` |
| `getAsJsonObject` | `asObject` |
| `getAsString` | `asString` |
| `isBoolOrBoolString` | `isBoolLike` |
| `isNumberOrNumberString` | `isNumeric` |
| `newFromJsonElement` | `ofJson` |
| `supportsAggregation` | `canAggregate` |
| `throwParseException` | `failAt` |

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
