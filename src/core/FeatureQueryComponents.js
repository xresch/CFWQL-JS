/**************************************************************************************************************
 * All sources, commands and functions that are part of CFWQuery, in the same order as in the Java project.
 *
 * To add a new component, create a file for it and add it to the list.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandSource } from "../commands/CFWQueryCommandSource.js";
import { CFWQueryCommandAggregate } from "../commands/CFWQueryCommandAggregate.js";
import { CFWQueryCommandAwait } from "../commands/CFWQueryCommandAwait.js";
import { CFWQueryCommandBollBands } from "../commands/CFWQueryCommandBollBands.js";
import { CFWQueryCommandChangepoint } from "../commands/CFWQueryCommandChangepoint.js";
import { CFWQueryCommandChart } from "../commands/CFWQueryCommandChart.js";
import { CFWQueryCommandChartFields } from "../commands/CFWQueryCommandChartFields.js";
import { CFWQueryCommandComment } from "../commands/CFWQueryCommandComment.js";
import { CFWQueryCommandCrates } from "../commands/CFWQueryCommandCrates.js";
import { CFWQueryCommandDecompose } from "../commands/CFWQueryCommandDecompose.js";
import { CFWQueryCommandDisplay } from "../commands/CFWQueryCommandDisplay.js";
import { CFWQueryCommandDisplayFields } from "../commands/CFWQueryCommandDisplayFields.js";
import { CFWQueryCommandDistinct } from "../commands/CFWQueryCommandDistinct.js";
import { CFWQueryCommandEach } from "../commands/CFWQueryCommandEach.js";
import { CFWQueryCommandElse } from "../commands/CFWQueryCommandElse.js";
import { CFWQueryCommandEnd } from "../commands/CFWQueryCommandEnd.js";
import { CFWQueryCommandExecute } from "../commands/CFWQueryCommandExecute.js";
import { CFWQueryCommandFilter } from "../commands/CFWQueryCommandFilter.js";
import { CFWQueryCommandFormatBoxplot } from "../commands/CFWQueryCommandFormatBoxplot.js";
import { CFWQueryCommandFormatCSS } from "../commands/CFWQueryCommandFormatCSS.js";
import { CFWQueryCommandFormatField } from "../commands/CFWQueryCommandFormatField.js";
import { CFWQueryCommandFormatLink } from "../commands/CFWQueryCommandFormatLink.js";
import { CFWQueryCommandFormatQuery } from "../commands/CFWQueryCommandFormatQuery.js";
import { CFWQueryCommandFormatRecord } from "../commands/CFWQueryCommandFormatRecord.js";
import { CFWQueryCommandForwardFill } from "../commands/CFWQueryCommandForwardFill.js";
import { CFWQueryCommandGlobals } from "../commands/CFWQueryCommandGlobals.js";
import { CFWQueryCommandHide } from "../commands/CFWQueryCommandHide.js";
import { CFWQueryCommandIf } from "../commands/CFWQueryCommandIf.js";
import { CFWQueryCommandIndex } from "../commands/CFWQueryCommandIndex.js";
import { CFWQueryCommandKeep } from "../commands/CFWQueryCommandKeep.js";
import { CFWQueryCommandMapArrays } from "../commands/CFWQueryCommandMapArrays.js";
import { CFWQueryCommandMessage } from "../commands/CFWQueryCommandMessage.js";
import { CFWQueryCommandMetadata } from "../commands/CFWQueryCommandMetadata.js";
import { CFWQueryCommandMimic } from "../commands/CFWQueryCommandMimic.js";
import { CFWQueryCommandMovAvg } from "../commands/CFWQueryCommandMovAvg.js";
import { CFWQueryCommandMovDiff } from "../commands/CFWQueryCommandMovDiff.js";
import { CFWQueryCommandMove } from "../commands/CFWQueryCommandMove.js";
import { CFWQueryCommandMovOutlier } from "../commands/CFWQueryCommandMovOutlier.js";
import { CFWQueryCommandMovStdev } from "../commands/CFWQueryCommandMovStdev.js";
import { CFWQueryCommandNullTo } from "../commands/CFWQueryCommandNullTo.js";
import { CFWQueryCommandOutlier } from "../commands/CFWQueryCommandOutlier.js";
import { CFWQueryCommandParamDefaults } from "../commands/CFWQueryCommandParamDefaults.js";
import { CFWQueryCommandParseCSV } from "../commands/CFWQueryCommandParseCSV.js";
import { CFWQueryCommandPercentiles } from "../commands/CFWQueryCommandPercentiles.js";
import { CFWQueryCommandPSAR } from "../commands/CFWQueryCommandPSAR.js";
import { CFWQueryCommandRecord } from "../commands/CFWQueryCommandRecord.js";
import { CFWQueryCommandRemove } from "../commands/CFWQueryCommandRemove.js";
import { CFWQueryCommandRename } from "../commands/CFWQueryCommandRename.js";
import { CFWQueryCommandRenameUseFirst } from "../commands/CFWQueryCommandRenameUseFirst.js";
import { CFWQueryCommandResultCompare } from "../commands/CFWQueryCommandResultCompare.js";
import { CFWQueryCommandResultConcat } from "../commands/CFWQueryCommandResultConcat.js";
import { CFWQueryCommandResultCopy } from "../commands/CFWQueryCommandResultCopy.js";
import { CFWQueryCommandResultJoin } from "../commands/CFWQueryCommandResultJoin.js";
import { CFWQueryCommandResultRemove } from "../commands/CFWQueryCommandResultRemove.js";
import { CFWQueryCommandRSI } from "../commands/CFWQueryCommandRSI.js";
import { CFWQueryCommandScore } from "../commands/CFWQueryCommandScore.js";
import { CFWQueryCommandSet } from "../commands/CFWQueryCommandSet.js";
import { CFWQueryCommandSkip } from "../commands/CFWQueryCommandSkip.js";
import { CFWQueryCommandSort } from "../commands/CFWQueryCommandSort.js";
import { CFWQueryCommandStats } from "../commands/CFWQueryCommandStats.js";
import { CFWQueryCommandStatsMatrix } from "../commands/CFWQueryCommandStatsMatrix.js";
import { CFWQueryCommandStored } from "../commands/CFWQueryCommandStored.js";
import { CFWQueryCommandTail } from "../commands/CFWQueryCommandTail.js";
import { CFWQueryCommandTop } from "../commands/CFWQueryCommandTop.js";
import { CFWQueryCommandTopN } from "../commands/CFWQueryCommandTopN.js";
import { CFWQueryCommandUnbox } from "../commands/CFWQueryCommandUnbox.js";
import { CFWQueryCommandUndefinedTo } from "../commands/CFWQueryCommandUndefinedTo.js";
import { CFWQueryCommandUnhide } from "../commands/CFWQueryCommandUnhide.js";
import { CFWQueryFunctionAbs } from "../functions/CFWQueryFunctionAbs.js";
import { CFWQueryFunctionArray } from "../functions/CFWQueryFunctionArray.js";
import { CFWQueryFunctionArrayAdd } from "../functions/CFWQueryFunctionArrayAdd.js";
import { CFWQueryFunctionArrayConcat } from "../functions/CFWQueryFunctionArrayConcat.js";
import { CFWQueryFunctionArrayDedup } from "../functions/CFWQueryFunctionArrayDedup.js";
import { CFWQueryFunctionArrayLookup } from "../functions/CFWQueryFunctionArrayLookup.js";
import { CFWQueryFunctionArrayReverse } from "../functions/CFWQueryFunctionArrayReverse.js";
import { CFWQueryFunctionArraySplit } from "../functions/CFWQueryFunctionArraySplit.js";
import { CFWQueryFunctionArrayStringify } from "../functions/CFWQueryFunctionArrayStringify.js";
import { CFWQueryFunctionAvg } from "../functions/CFWQueryFunctionAvg.js";
import { CFWQueryFunctionCase } from "../functions/CFWQueryFunctionCase.js";
import { CFWQueryFunctionCeil } from "../functions/CFWQueryFunctionCeil.js";
import { CFWQueryFunctionClone } from "../functions/CFWQueryFunctionClone.js";
import { CFWQueryFunctionCoalesce } from "../functions/CFWQueryFunctionCoalesce.js";
import { CFWQueryFunctionContains } from "../functions/CFWQueryFunctionContains.js";
import { CFWQueryFunctionCorr } from "../functions/CFWQueryFunctionCorr.js";
import { CFWQueryFunctionCos } from "../functions/CFWQueryFunctionCos.js";
import { CFWQueryFunctionCount } from "../functions/CFWQueryFunctionCount.js";
import { CFWQueryFunctionCountIf } from "../functions/CFWQueryFunctionCountIf.js";
import { CFWQueryFunctionCountNulls } from "../functions/CFWQueryFunctionCountNulls.js";
import { CFWQueryFunctionCredentials } from "../functions/CFWQueryFunctionCredentials.js";
import { CFWQueryFunctionDecode } from "../functions/CFWQueryFunctionDecode.js";
import { CFWQueryFunctionDecodeBase64 } from "../functions/CFWQueryFunctionDecodeBase64.js";
import { CFWQueryFunctionDistinct } from "../functions/CFWQueryFunctionDistinct.js";
import { CFWQueryFunctionDistinctStream } from "../functions/CFWQueryFunctionDistinctStream.js";
import { CFWQueryFunctionEncode } from "../functions/CFWQueryFunctionEncode.js";
import { CFWQueryFunctionEncodeBase64 } from "../functions/CFWQueryFunctionEncodeBase64.js";
import { CFWQueryFunctionEndsWith } from "../functions/CFWQueryFunctionEndsWith.js";
import { CFWQueryFunctionEarliest } from "../functions/CFWQueryFunctionEarliest.js";
import { CFWQueryFunctionEarliestSet } from "../functions/CFWQueryFunctionEarliestSet.js";
import { CFWQueryFunctionExtract } from "../functions/CFWQueryFunctionExtract.js";
import { CFWQueryFunctionExtractAll } from "../functions/CFWQueryFunctionExtractAll.js";
import { CFWQueryFunctionExtractBounds } from "../functions/CFWQueryFunctionExtractBounds.js";
import { CFWQueryFunctionFields } from "../functions/CFWQueryFunctionFields.js";
import { CFWQueryFunctionFieldsMatching } from "../functions/CFWQueryFunctionFieldsMatching.js";
import { CFWQueryFunctionFileCSV } from "../functions/CFWQueryFunctionFileCSV.js";
import { CFWQueryFunctionFileExcel } from "../functions/CFWQueryFunctionFileExcel.js";
import { CFWQueryFunctionFileJson } from "../functions/CFWQueryFunctionFileJson.js";
import { CFWQueryFunctionFileString } from "../functions/CFWQueryFunctionFileString.js";
import { CFWQueryFunctionFirst } from "../functions/CFWQueryFunctionFirst.js";
import { CFWQueryFunctionFloor } from "../functions/CFWQueryFunctionFloor.js";
import { CFWQueryFunctionG } from "../functions/CFWQueryFunctionG.js";
import { CFWQueryFunctionGlobals } from "../functions/CFWQueryFunctionGlobals.js";
import { CFWQueryFunctionIf } from "../functions/CFWQueryFunctionIf.js";
import { CFWQueryFunctionIndexOf } from "../functions/CFWQueryFunctionIndexOf.js";
import { CFWQueryFunctionInterval } from "../functions/CFWQueryFunctionInterval.js";
import { CFWQueryFunctionIntervalPoints } from "../functions/CFWQueryFunctionIntervalPoints.js";
import { CFWQueryFunctionIntervalUnit } from "../functions/CFWQueryFunctionIntervalUnit.js";
import { CFWQueryFunctionIsArray } from "../functions/CFWQueryFunctionIsArray.js";
import { CFWQueryFunctionIsBoolean } from "../functions/CFWQueryFunctionIsBoolean.js";
import { CFWQueryFunctionIsNull } from "../functions/CFWQueryFunctionIsNull.js";
import { CFWQueryFunctionIsNullOrEmpty } from "../functions/CFWQueryFunctionIsNullOrEmpty.js";
import { CFWQueryFunctionIsNumber } from "../functions/CFWQueryFunctionIsNumber.js";
import { CFWQueryFunctionIsObject } from "../functions/CFWQueryFunctionIsObject.js";
import { CFWQueryFunctionIsString } from "../functions/CFWQueryFunctionIsString.js";
import { CFWQueryFunctionIsUndef } from "../functions/CFWQueryFunctionIsUndef.js";
import { CFWQueryFunctionLast } from "../functions/CFWQueryFunctionLast.js";
import { CFWQueryFunctionLastIndexOf } from "../functions/CFWQueryFunctionLastIndexOf.js";
import { CFWQueryFunctionLatest } from "../functions/CFWQueryFunctionLatest.js";
import { CFWQueryFunctionLatestSet } from "../functions/CFWQueryFunctionLatestSet.js";
import { CFWQueryFunctionLength } from "../functions/CFWQueryFunctionLength.js";
import { CFWQueryFunctionLiteral } from "../functions/CFWQueryFunctionLiteral.js";
import { CFWQueryFunctionLowercase } from "../functions/CFWQueryFunctionLowercase.js";
import { CFWQueryFunctionM } from "../functions/CFWQueryFunctionM.js";
import { CFWQueryFunctionMatches } from "../functions/CFWQueryFunctionMatches.js";
import { CFWQueryFunctionMax } from "../functions/CFWQueryFunctionMax.js";
import { CFWQueryFunctionMedian } from "../functions/CFWQueryFunctionMedian.js";
import { CFWQueryFunctionMessage } from "../functions/CFWQueryFunctionMessage.js";
import { CFWQueryFunctionMeta } from "../functions/CFWQueryFunctionMeta.js";
import { CFWQueryFunctionMin } from "../functions/CFWQueryFunctionMin.js";
import { CFWQueryFunctionNow } from "../functions/CFWQueryFunctionNow.js";
import { CFWQueryFunctionNullIf } from "../functions/CFWQueryFunctionNullIf.js";
import { CFWQueryFunctionNullTo } from "../functions/CFWQueryFunctionNullTo.js";
import { CFWQueryFunctionObject } from "../functions/CFWQueryFunctionObject.js";
import { CFWQueryFunctionObjectLookup } from "../functions/CFWQueryFunctionObjectLookup.js";
import { CFWQueryFunctionP } from "../functions/CFWQueryFunctionP.js";
import { CFWQueryFunctionParam } from "../functions/CFWQueryFunctionParam.js";
import { CFWQueryFunctionPerc } from "../functions/CFWQueryFunctionPerc.js";
import { CFWQueryFunctionPrev } from "../functions/CFWQueryFunctionPrev.js";
import { CFWQueryFunctionRandom } from "../functions/CFWQueryFunctionRandom.js";
import { CFWQueryFunctionRandomColorGroup } from "../functions/CFWQueryFunctionRandomColorGroup.js";
import { CFWQueryFunctionRandomColorHSL } from "../functions/CFWQueryFunctionRandomColorHSL.js";
import { CFWQueryFunctionRandomFloat } from "../functions/CFWQueryFunctionRandomFloat.js";
import { CFWQueryFunctionRandomFrom } from "../functions/CFWQueryFunctionRandomFrom.js";
import { CFWQueryFunctionRecord } from "../functions/CFWQueryFunctionRecord.js";
import { CFWQueryFunctionRecords } from "../functions/CFWQueryFunctionRecords.js";
import { CFWQueryFunctionReplace } from "../functions/CFWQueryFunctionReplace.js";
import { CFWQueryFunctionReplaceFirst } from "../functions/CFWQueryFunctionReplaceFirst.js";
import { CFWQueryFunctionReplaceRegex } from "../functions/CFWQueryFunctionReplaceRegex.js";
import { CFWQueryFunctionRound } from "../functions/CFWQueryFunctionRound.js";
import { CFWQueryFunctionSin } from "../functions/CFWQueryFunctionSin.js";
import { CFWQueryFunctionSeparators } from "../functions/CFWQueryFunctionSeparators.js";
import { CFWQueryFunctionSourceEach } from "../functions/CFWQueryFunctionSourceEach.js";
import { CFWQueryFunctionSourcepage } from "../functions/CFWQueryFunctionSourcepage.js";
import { CFWQueryFunctionSplit } from "../functions/CFWQueryFunctionSplit.js";
import { CFWQueryFunctionStartsWith } from "../functions/CFWQueryFunctionStartsWith.js";
import { CFWQueryFunctionStdev } from "../functions/CFWQueryFunctionStdev.js";
import { CFWQueryFunctionSubquery } from "../functions/CFWQueryFunctionSubquery.js";
import { CFWQueryFunctionSubstring } from "../functions/CFWQueryFunctionSubstring.js";
import { CFWQueryFunctionSum } from "../functions/CFWQueryFunctionSum.js";
import { CFWQueryFunctionSumIf } from "../functions/CFWQueryFunctionSumIf.js";
import { CFWQueryFunctionTan } from "../functions/CFWQueryFunctionTan.js";
import { CFWQueryFunctionTimeFormat } from "../functions/CFWQueryFunctionTimeFormat.js";
import { CFWQueryFunctionTimeframeDuration } from "../functions/CFWQueryFunctionTimeframeDuration.js";
import { CFWQueryFunctionTimeframeMax } from "../functions/CFWQueryFunctionTimeframeMax.js";
import { CFWQueryFunctionTimeframeOffset } from "../functions/CFWQueryFunctionTimeframeOffset.js";
import { CFWQueryFunctionTimeOffset } from "../functions/CFWQueryFunctionTimeOffset.js";
import { CFWQueryFunctionTimeParse } from "../functions/CFWQueryFunctionTimeParse.js";
import { CFWQueryFunctionTimeRound } from "../functions/CFWQueryFunctionTimeRound.js";
import { CFWQueryFunctionTimeTruncate } from "../functions/CFWQueryFunctionTimeTruncate.js";
import { CFWQueryFunctionToJSON } from "../functions/CFWQueryFunctionToJSON.js";
import { CFWQueryFunctionTrim } from "../functions/CFWQueryFunctionTrim.js";
import { CFWQueryFunctionType } from "../functions/CFWQueryFunctionType.js";
import { CFWQueryFunctionUppercase } from "../functions/CFWQueryFunctionUppercase.js";
import { CFWQueryFunctionUserdata } from "../functions/CFWQueryFunctionUserdata.js";
import { CFWQueryFunctionValue } from "../functions/CFWQueryFunctionValue.js";
import { CFWQueryFunctionSourceWebResponse } from "../functions/CFWQueryFunctionSourceWebResponse.js";
import { CFWQuerySourceCSV } from "../sources/CFWQuerySourceCSV.js";
import { CFWQuerySourceEmpty } from "../sources/CFWQuerySourceEmpty.js";
import { CFWQuerySourceJson } from "../sources/CFWQuerySourceJson.js";
import { CFWQuerySourceRandom } from "../sources/CFWQuerySourceRandom.js";
import { CFWQuerySourceText } from "../sources/CFWQuerySourceText.js";
import { CFWQuerySourceDirect } from "../sources/CFWQuerySourceDirect.js";
import { CFWQuerySourceWeb } from "../sources/CFWQuerySourceWeb.js";
import { FeatureQuery } from "./FeatureQuery.js";

FeatureQuery.components.commands = [
	  CFWQueryCommandSource
	, CFWQueryCommandAggregate
	, CFWQueryCommandAwait
	, CFWQueryCommandBollBands
	, CFWQueryCommandChangepoint
	, CFWQueryCommandChart
	, CFWQueryCommandChartFields
	, CFWQueryCommandComment
	, CFWQueryCommandCrates
	, CFWQueryCommandDecompose
	, CFWQueryCommandDisplay
	, CFWQueryCommandDisplayFields
	, CFWQueryCommandDistinct
	, CFWQueryCommandEach
	, CFWQueryCommandElse
	, CFWQueryCommandEnd
	, CFWQueryCommandExecute
	, CFWQueryCommandFilter
	, CFWQueryCommandFormatBoxplot
	, CFWQueryCommandFormatCSS
	, CFWQueryCommandFormatField
	, CFWQueryCommandFormatLink
	, CFWQueryCommandFormatQuery
	, CFWQueryCommandFormatRecord
	, CFWQueryCommandForwardFill
	, CFWQueryCommandGlobals
	, CFWQueryCommandHide
	, CFWQueryCommandIf
	, CFWQueryCommandIndex
	, CFWQueryCommandKeep
	, CFWQueryCommandMapArrays
	, CFWQueryCommandMessage
	, CFWQueryCommandMetadata
	, CFWQueryCommandMimic
	, CFWQueryCommandMovAvg
	, CFWQueryCommandMovDiff
	, CFWQueryCommandMove
	, CFWQueryCommandMovOutlier
	, CFWQueryCommandMovStdev
	, CFWQueryCommandNullTo
	, CFWQueryCommandOutlier
	, CFWQueryCommandParamDefaults
	, CFWQueryCommandParseCSV
	, CFWQueryCommandPercentiles
	, CFWQueryCommandPSAR
	, CFWQueryCommandRecord
	, CFWQueryCommandRemove
	, CFWQueryCommandRename
	, CFWQueryCommandRenameUseFirst
	, CFWQueryCommandResultCompare
	, CFWQueryCommandResultConcat
	, CFWQueryCommandResultCopy
	, CFWQueryCommandResultJoin
	, CFWQueryCommandResultRemove
	, CFWQueryCommandRSI
	, CFWQueryCommandScore
	, CFWQueryCommandSet
	, CFWQueryCommandSkip
	, CFWQueryCommandSort
	, CFWQueryCommandStats
	, CFWQueryCommandStatsMatrix
	, CFWQueryCommandStored
	, CFWQueryCommandTail
	, CFWQueryCommandTop
	, CFWQueryCommandTopN
	, CFWQueryCommandUnbox
	, CFWQueryCommandUndefinedTo
	, CFWQueryCommandUnhide
];

FeatureQuery.components.functions = [
	  CFWQueryFunctionAbs
	, CFWQueryFunctionArray
	, CFWQueryFunctionArrayAdd
	, CFWQueryFunctionArrayConcat
	, CFWQueryFunctionArrayDedup
	, CFWQueryFunctionArrayLookup
	, CFWQueryFunctionArrayReverse
	, CFWQueryFunctionArraySplit
	, CFWQueryFunctionArrayStringify
	, CFWQueryFunctionAvg
	, CFWQueryFunctionCase
	, CFWQueryFunctionCeil
	, CFWQueryFunctionClone
	, CFWQueryFunctionCoalesce
	, CFWQueryFunctionContains
	, CFWQueryFunctionCorr
	, CFWQueryFunctionCos
	, CFWQueryFunctionCount
	, CFWQueryFunctionCountIf
	, CFWQueryFunctionCountNulls
	, CFWQueryFunctionCredentials
	, CFWQueryFunctionDecode
	, CFWQueryFunctionDecodeBase64
	, CFWQueryFunctionDistinct
	, CFWQueryFunctionDistinctStream
	, CFWQueryFunctionEncode
	, CFWQueryFunctionEncodeBase64
	, CFWQueryFunctionEndsWith
	, CFWQueryFunctionEarliest
	, CFWQueryFunctionEarliestSet
	, CFWQueryFunctionExtract
	, CFWQueryFunctionExtractAll
	, CFWQueryFunctionExtractBounds
	, CFWQueryFunctionFields
	, CFWQueryFunctionFieldsMatching
	, CFWQueryFunctionFileCSV
	, CFWQueryFunctionFileExcel
	, CFWQueryFunctionFileJson
	, CFWQueryFunctionFileString
	, CFWQueryFunctionFirst
	, CFWQueryFunctionFloor
	, CFWQueryFunctionG
	, CFWQueryFunctionGlobals
	, CFWQueryFunctionIf
	, CFWQueryFunctionIndexOf
	, CFWQueryFunctionInterval
	, CFWQueryFunctionIntervalPoints
	, CFWQueryFunctionIntervalUnit
	, CFWQueryFunctionIsArray
	, CFWQueryFunctionIsBoolean
	, CFWQueryFunctionIsNull
	, CFWQueryFunctionIsNullOrEmpty
	, CFWQueryFunctionIsNumber
	, CFWQueryFunctionIsObject
	, CFWQueryFunctionIsString
	, CFWQueryFunctionIsUndef
	, CFWQueryFunctionLast
	, CFWQueryFunctionLastIndexOf
	, CFWQueryFunctionLatest
	, CFWQueryFunctionLatestSet
	, CFWQueryFunctionLength
	, CFWQueryFunctionLiteral
	, CFWQueryFunctionLowercase
	, CFWQueryFunctionM
	, CFWQueryFunctionMatches
	, CFWQueryFunctionMax
	, CFWQueryFunctionMedian
	, CFWQueryFunctionMessage
	, CFWQueryFunctionMeta
	, CFWQueryFunctionMin
	, CFWQueryFunctionNow
	, CFWQueryFunctionNullIf
	, CFWQueryFunctionNullTo
	, CFWQueryFunctionObject
	, CFWQueryFunctionObjectLookup
	, CFWQueryFunctionP
	, CFWQueryFunctionParam
	, CFWQueryFunctionPerc
	, CFWQueryFunctionPrev
	, CFWQueryFunctionRandom
	, CFWQueryFunctionRandomColorGroup
	, CFWQueryFunctionRandomColorHSL
	, CFWQueryFunctionRandomFloat
	, CFWQueryFunctionRandomFrom
	, CFWQueryFunctionRecord
	, CFWQueryFunctionRecords
	, CFWQueryFunctionReplace
	, CFWQueryFunctionReplaceFirst
	, CFWQueryFunctionReplaceRegex
	, CFWQueryFunctionRound
	, CFWQueryFunctionSin
	, CFWQueryFunctionSeparators
	, CFWQueryFunctionSourceEach
	, CFWQueryFunctionSourcepage
	, CFWQueryFunctionSplit
	, CFWQueryFunctionStartsWith
	, CFWQueryFunctionStdev
	, CFWQueryFunctionSubquery
	, CFWQueryFunctionSubstring
	, CFWQueryFunctionSum
	, CFWQueryFunctionSumIf
	, CFWQueryFunctionTan
	, CFWQueryFunctionTimeFormat
	, CFWQueryFunctionTimeframeDuration
	, CFWQueryFunctionTimeframeMax
	, CFWQueryFunctionTimeframeOffset
	, CFWQueryFunctionTimeOffset
	, CFWQueryFunctionTimeParse
	, CFWQueryFunctionTimeRound
	, CFWQueryFunctionTimeTruncate
	, CFWQueryFunctionToJSON
	, CFWQueryFunctionTrim
	, CFWQueryFunctionType
	, CFWQueryFunctionUppercase
	, CFWQueryFunctionUserdata
	, CFWQueryFunctionValue
	// part of the feature "Web Extensions" in the Java project
	, CFWQueryFunctionSourceWebResponse
];

FeatureQuery.components.sources = [
	  CFWQuerySourceCSV
	, CFWQuerySourceEmpty
	, CFWQuerySourceJson
	, CFWQuerySourceRandom
	, CFWQuerySourceText
	// only available in JavaScript
	, CFWQuerySourceDirect
	// part of the feature "Web Extensions" in the Java project
	, CFWQuerySourceWeb
];
