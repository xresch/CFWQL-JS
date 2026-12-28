/**************************************************************************************************************
 * Loads the built single file the same way as a <script> tag does, and exports the classes used by the tests.
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import vm from "node:vm";

const bundle = new URL("../../dist/cfwquery.js", import.meta.url);
vm.runInThisContext(fs.readFileSync(bundle, "utf8"), { filename: "dist/cfwquery.js" });

export const CFWQuery = globalThis.CFWQuery;

export const {
	  ArrayList, BigDecimal, Calendar, CFW, CFWContextRequest, CFWInternalQuery, CFWLog, CFWQueryAutocompleteHandler
	, CFWQueryComponentType, CFWQueryContext, CFWQueryExecutor, CFWQueryParser, CFWQueryRegistry, CFWQueryTokenType
	, CFWQueryTokenizer, EnhancedJsonObject, FeatureQuery, fromPlainValue, Instant, JavaDate, JavaDouble, JavaRegex
	, JavaUtils, JsonArray, JsonNull, JsonObject, JsonPrimitive, ParseException, Pattern, QueryPartArray
	, QueryPartAssignment, QueryPartBinaryExpression, QueryPartGroup, QueryPartJsonMemberAccess, QueryPartValue
	, QuoteSensitiveTokenizer, setWeekDefinition, SimpleDateFormat, System, toPlainValue, User, XRTimeUnit
} = CFWQuery.internals;
