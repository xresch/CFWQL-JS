/**************************************************************************************************************
 * Creates the mapping file for Java2JS.java: which Java file becomes which JavaScript module, and which
 * JavaScript module replaces a class of the Java runtime or of a library.
 *
 * Usage: node make-mapping.mjs <repositoryRoot> <xrutilsSources> <mappingFile>
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";

const [root, xrutils, target] = process.argv.slice(2);
const cfw = path.join(root, "src/main/java/com/xresch/cfw");
const query = path.join(cfw, "features/query");
const lines = [];

function file(source, module) {
	if(!fs.existsSync(source)) { console.error("missing: " + source); return; }
	lines.push(path.resolve(source) + "|" + (module.startsWith("test/") ? "" : "src/") + module);
}
function folder(source, module) {
	for(const name of fs.readdirSync(source).filter(n => n.endsWith(".java"))) {
		file(path.join(source, name), module + "/" + name.replace(".java", ".js"));
	}
}
function runtime(module, ...classes) {
	// names which would hide a JavaScript object get the prefix "Java"
	const hidden = ["Boolean", "Number", "Date", "Map", "Set"];
	for(const c of classes) {
		const name = c.split(".").pop();
		lines.push("class|" + c + "|" + (module.startsWith("test/") ? "" : "src/") + module + "|" + (hidden.includes(name) ? "Java" + name : name));
	}
}

//---------------------------------
// Converted Files
for(const n of ["CFWQueryAutocompleteHandler", "CFWQueryAutocompleteHelper", "CFWQueryCommand", "CFWQueryContext", "CFWQueryExecutor"
	, "CFWQueryFieldnameManager", "CFWQueryFunction", "CFWQueryMemoryException", "CFWQueryRegistry", "CFWQueryResult", "CFWQueryResultList"
	, "CFWQuerySource", "EnhancedJsonObject", "_CFWQueryCommon", "_CFWQueryCommonStringParser"]) {
	file(path.join(query, n + ".java"), "core/" + n + ".js");
}
file(path.join(query, "CFWQuery.java"), "core/CFWInternalQuery.js");
folder(path.join(query, "parse"), "parse");
folder(path.join(query, "old"), "parse/old");
folder(path.join(query, "commands"), "commands");
folder(path.join(query, "functions"), "functions");
for(const n of ["CSV", "Empty", "Json", "Random", "Text"]) { file(path.join(query, "sources/CFWQuerySource" + n + ".java"), "sources/CFWQuerySource" + n + ".js"); }
file(path.join(cfw, "extensions/web/CFWQuerySourceWeb.java"), "sources/CFWQuerySourceWeb.js");
file(path.join(cfw, "extensions/web/CFWQueryFunctionSourceWebResponse.java"), "functions/CFWQueryFunctionSourceWebResponse.js");
folder(path.join(cfw, "pipeline"), "pipeline");
for(const n of ["AutocompleteItem", "AutocompleteList", "AutocompleteResult", "CFWAutocompleteHandler"]) { file(path.join(cfw, "features/core/" + n + ".java"), "core/autocomplete/" + n + ".js"); }
for(const n of ["datahandling/CFWTimeframe", "utils/json/JsonTimerangeChecker"]) {
	file(path.join(cfw, n + ".java"), "runtime/ported/" + n.split("/").pop() + ".js");
}
for(const n of ["XRMath", "XRTimeUnit", "XRTime", "XRText", "XRCSV", "XRRandom"]) { file(path.join(xrutils, "com/xresch/xrutils/utils/" + n + ".java"), "runtime/ported/" + n + ".js"); }
folder(path.join(xrutils, "com/xresch/xrutils/utils/random"), "runtime/ported/random");
folder(path.join(root, "src/test/java/com/xresch/cfw/tests/features/query"), "test/java");

//---------------------------------
// Replacements of Library Classes
runtime("runtime/java/JavaCollections.js", "java.util.ArrayList", "java.util.LinkedHashMap", "java.util.HashMap", "java.util.TreeMap", "java.util.HashSet"
	, "java.util.LinkedHashSet", "java.util.TreeSet", "java.util.Stack", "java.util.Properties", "java.util.Collections", "java.util.Arrays"
	, "java.util.concurrent.LinkedBlockingQueue", "com.google.common.collect.EvictingQueue", "java.util.List", "java.util.Set", "java.util.Map", "java.util.Collection");
runtime("runtime/java/JavaExceptions.js", "java.text.ParseException", "java.lang.Exception", "java.lang.RuntimeException", "java.lang.NumberFormatException"
	, "java.lang.IndexOutOfBoundsException", "java.lang.NullPointerException", "java.lang.InterruptedException", "java.lang.Throwable", "java.lang.OutOfMemoryError"
	, "java.lang.IllegalArgumentException", "java.io.IOException", "java.lang.IllegalStateException", "java.lang.ArithmeticException", "java.time.DateTimeException");
runtime("runtime/java/JavaNumbers.js", "java.lang.Integer", "java.lang.Long", "java.lang.Double", "java.lang.Float", "java.lang.Boolean", "java.lang.Character", "java.lang.Number");
runtime("runtime/java/BigDecimal.js", "java.math.BigDecimal", "java.math.RoundingMode", "java.math.MathContext");
runtime("runtime/java/JavaRegex.js", "java.util.regex.Pattern", "java.util.regex.Matcher");
runtime("runtime/java/JavaTime.js", "java.time.ZonedDateTime", "java.time.ZoneOffset", "java.time.ZoneId", "java.time.LocalDate", "java.time.temporal.ChronoUnit"
	, "java.time.format.DateTimeFormatter", "java.util.Date", "java.util.TimeZone", "java.util.Calendar", "java.text.SimpleDateFormat", "java.sql.Timestamp", "java.time.Duration", "java.time.Instant", "org.joda.time.Instant");
runtime("runtime/java/JavaUtils.js", "java.lang.StringBuilder", "java.lang.System", "java.util.Objects", "java.lang.Thread", "java.util.Base64", "java.util.concurrent.TimeUnit"
	, "java.util.concurrent.CountDownLatch", "com.google.common.base.Strings", "org.apache.commons.lang3.math.NumberUtils", "org.apache.commons.lang3.StringUtils", "java.util.Scanner"
	, "java.util.Random", "java.util.UUID", "java.util.concurrent.ThreadLocalRandom");
runtime("runtime/java/DecimalFormat.js", "java.text.DecimalFormat");
runtime("runtime/gson/Gson.js", "com.google.gson.JsonElement", "com.google.gson.JsonObject", "com.google.gson.JsonArray", "com.google.gson.JsonPrimitive", "com.google.gson.JsonNull", "com.google.gson.JsonParser");
runtime("runtime/cfw/CFW.js", "com.xresch.cfw._main.CFW");
lines.push("class|com.xresch.xrutils.base.XR|src/runtime/cfw/CFW.js|CFW");
runtime("runtime/cfw/CFWMessages.js", "com.xresch.cfw._main.CFWMessages", "com.xresch.cfw._main.CFWMessages.MessageType", "com.xresch.cfw.response.bootstrap.CFWHTMLItemAlertMessage");
runtime("runtime/cfw/CFWLog.js", "com.xresch.cfw.logging.CFWLog", "java.util.logging.Logger");
runtime("runtime/cfw/CFWObject.js", "com.xresch.cfw.datahandling.CFWObject", "com.xresch.cfw.datahandling.CFWField", "com.xresch.cfw.datahandling.CFWField.FormFieldType"
	, "com.xresch.cfw.validation.NotNullOrEmptyValidator", "com.xresch.cfw.validation.CustomValidator");
lines.push("class|com.xresch.xrutils.utils.XRJson|src/runtime/cfw/CFWJson.js|CFWJson");
lines.push("class|com.xresch.cfw.utils.CFWRandom|src/runtime/ported/XRRandom.js|XRRandom");
runtime("core/CFWQueryComponentType.js", "com.xresch.cfw.features.query.FeatureQuery.CFWQueryComponentType");
runtime("runtime/cfw/CFWParameter.js", "com.xresch.cfw.features.parameter.CFWParameter");
runtime("core/FeatureQuery.js", "com.xresch.cfw.features.query.FeatureQuery");
lines.push("class|com.xresch.cfw.features.query.CFWQuery|src/core/CFWInternalQuery.js|CFWInternalQuery");
runtime("test/support/Assertions.js", "org.junit.jupiter.api.Assertions", "com.xresch.cfw.tests._master.DBTestMaster", "com.xresch.cfw.tests.assets.CFWTestUtils"
	, "com.xresch.cfw.db.CFWDB", "com.xresch.cfw.features.filemanager.CFWStoredFile", "com.xresch.cfw.features.usermgmt.CFWSessionData", "com.xresch.cfw.features.usermgmt.User", "java.io.StringBufferInputStream");

fs.writeFileSync(target, lines.join("\n") + "\n");
console.log(lines.length + " entries");
