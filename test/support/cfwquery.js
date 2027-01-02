/**************************************************************************************************************
 * Loads the built files the same way as <script> tags do, and exports the classes used by the tests.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import vm from "node:vm";
import { addVersion } from "../../scripts/version.mjs";

for(const file of ["dist/cfwquery-core.js", "dist/cfwquery-manual.js"].map(addVersion)) {
	vm.runInThisContext(fs.readFileSync(new URL("../../"+file, import.meta.url), "utf8"), { filename: file });
}

export const CFWQuery = globalThis.CFWQuery;

export const {
	  ArrayList, BigDecimal, Calendar, CFW, CFWContextRequest, CFWInternalQuery, CFWLog, CFWQueryAutocompleteHandler
	, CFWQueryComponentType, CFWQueryContext, CFWQueryExecutor, CFWQueryParser, CFWQueryRegistry, CFWQueryTokenType
	, CFWQueryTokenizer, EnhancedJsonObject, FeatureQuery, fromPlainValue, Instant, JavaDate, JavaDouble, JavaRegex
	, JavaUtils, JsonArray, JsonNull, JsonObject, JsonPrimitive, ParseException, Pattern, QueryPartArray
	, QueryPartAssignment, QueryPartBinaryExpression, QueryPartGroup, QueryPartJsonMemberAccess, QueryPartValue
	, QuoteSensitiveTokenizer, setWeekDefinition, SimpleDateFormat, System, toPlainValue, User, XRTimeUnit
} = CFWQuery.internals;
