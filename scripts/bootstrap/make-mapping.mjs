/**************************************************************************************************************
 * Creates the mapping file for Java2JS.java: which Java file becomes which JavaScript module, and which
 * JavaScript module replaces a class of the Java runtime or of a library.
 *
 * Usage: node make-mapping.mjs <repositoryRoot> <xrutilsSources> <mappingFile>
 *
 * The mapping file has one entry per line, in one of these two forms:
 *   <Java file>|<JavaScript module>
 *   class|<Java class>|<JavaScript module>|<name of the class in JavaScript>
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";

const [root, xrutils, target] = process.argv.slice(2);

/** Folders with the Java files. */
const JAVA_CFW = path.join(root, "src/main/java/com/xresch/cfw");
const JAVA_QUERY = path.join(JAVA_CFW, "features/query");
const JAVA_TESTS = path.join(root, "src/test/java/com/xresch/cfw/tests/features/query");
const JAVA_XRUTILS = path.join(xrutils, "com/xresch/xrutils/utils");

/** Classes that would hide an object of JavaScript, they get the prefix "Java". */
const HIDDEN_NAMES = ["Boolean", "Number", "Date", "Map", "Set"];

/** The lines of the mapping file. */
const lines = [];

//#############################################################################################################
// Functions
//#############################################################################################################

/** The modules of the tests are in the folder "test", all others in the folder "src". */
function getModulePath(module) {
	return module.startsWith("test/") ? module : "src/" + module;
}

/*****************************************************************************************************
 * Adds one Java file that gets converted.
 *****************************************************************************************************/
function addFile(javaFile, module) {
	if(!fs.existsSync(javaFile)) {
		console.error("missing: " + javaFile);
		return;
	}
	lines.push(path.resolve(javaFile) + "|" + getModulePath(module));
}

/*****************************************************************************************************
 * Adds multiple Java files of one folder.
 *
 * @param names of the classes, they are also the names of the modules
 *****************************************************************************************************/
function addFiles(javaFolder, moduleFolder, names) {
	for(const name of names) {
		addFile(path.join(javaFolder, name + ".java"), moduleFolder + "/" + name + ".js");
	}
}

/*****************************************************************************************************
 * Adds all Java files of one folder.
 *****************************************************************************************************/
function addFolder(javaFolder, moduleFolder) {
	const names = fs.readdirSync(javaFolder)
			.filter(name => name.endsWith(".java"))
			.map(name => name.replace(".java", ""));

	addFiles(javaFolder, moduleFolder, names);
}

/*****************************************************************************************************
 * Adds a Java class that is not converted, because a module already contains a replacement for it.
 *****************************************************************************************************/
function addClass(module, javaClass, name) {
	lines.push("class|" + javaClass + "|" + getModulePath(module) + "|" + name);
}

/*****************************************************************************************************
 * Adds multiple Java classes that are replaced by classes with the same name in one module.
 *****************************************************************************************************/
function addClasses(module, javaClasses) {
	for(const javaClass of javaClasses) {
		const name = javaClass.split(".").pop();
		addClass(module, javaClass, HIDDEN_NAMES.includes(name) ? "Java" + name : name);
	}
}

//#############################################################################################################
// Converted Files
//#############################################################################################################

//================================================================
// Query: the base classes, the parser and all components
//================================================================
addFiles(JAVA_QUERY, "core", [
	  "CFWQueryAutocompleteHandler"
	, "CFWQueryAutocompleteHelper"
	, "CFWQueryCommand"
	, "CFWQueryContext"
	, "CFWQueryExecutor"
	, "CFWQueryFieldnameManager"
	, "CFWQueryFunction"
	, "CFWQueryMemoryException"
	, "CFWQueryRegistry"
	, "CFWQueryResult"
	, "CFWQueryResultList"
	, "CFWQuerySource"
	, "EnhancedJsonObject"
	, "_CFWQueryCommon"
	, "_CFWQueryCommonStringParser"
]);

// the name CFWQuery is used by the public API
addFile(path.join(JAVA_QUERY, "CFWQuery.java"), "core/CFWInternalQuery.js");

addFolder(path.join(JAVA_QUERY, "parse"), "parse");
addFolder(path.join(JAVA_QUERY, "old"), "parse/old");
addFolder(path.join(JAVA_QUERY, "commands"), "commands");
addFolder(path.join(JAVA_QUERY, "functions"), "functions");

addFiles(path.join(JAVA_QUERY, "sources"), "sources", [
	  "CFWQuerySourceCSV"
	, "CFWQuerySourceEmpty"
	, "CFWQuerySourceJson"
	, "CFWQuerySourceRandom"
	, "CFWQuerySourceText"
]);

//================================================================
// Web: the source and its function are in another feature
//================================================================
addFiles(path.join(JAVA_CFW, "extensions/web"), "sources", ["CFWQuerySourceWeb"]);
addFiles(path.join(JAVA_CFW, "extensions/web"), "functions", ["CFWQueryFunctionSourceWebResponse"]);

//================================================================
// Other parts of the Core Framework that are used by the query
//================================================================
addFolder(path.join(JAVA_CFW, "pipeline"), "pipeline");

addFiles(path.join(JAVA_CFW, "features/core"), "core/autocomplete", [
	  "AutocompleteItem"
	, "AutocompleteList"
	, "AutocompleteResult"
	, "CFWAutocompleteHandler"
]);

addFiles(path.join(JAVA_CFW, "datahandling"), "runtime/ported", ["CFWTimeframe"]);
addFiles(path.join(JAVA_CFW, "utils/json"), "runtime/ported", ["JsonTimerangeChecker"]);

//================================================================
// Library xrutils
//================================================================
addFiles(JAVA_XRUTILS, "runtime/ported", [
	  "XRMath"
	, "XRTimeUnit"
	, "XRTime"
	, "XRText"
	, "XRCSV"
	, "XRRandom"
]);

addFolder(path.join(JAVA_XRUTILS, "random"), "runtime/ported/random");

//================================================================
// Tests
//================================================================
addFolder(JAVA_TESTS, "test/java");

//#############################################################################################################
// Replaced Classes
//#############################################################################################################

//================================================================
// Java Runtime
//================================================================
addClasses("runtime/java/JavaCollections.js", [
	  "java.util.ArrayList"
	, "java.util.LinkedHashMap"
	, "java.util.HashMap"
	, "java.util.TreeMap"
	, "java.util.HashSet"
	, "java.util.LinkedHashSet"
	, "java.util.TreeSet"
	, "java.util.Stack"
	, "java.util.Properties"
	, "java.util.Collections"
	, "java.util.Arrays"
	, "java.util.concurrent.LinkedBlockingQueue"
	, "com.google.common.collect.EvictingQueue"
	, "java.util.List"
	, "java.util.Set"
	, "java.util.Map"
	, "java.util.Collection"
]);

addClasses("runtime/java/JavaExceptions.js", [
	  "java.text.ParseException"
	, "java.lang.Exception"
	, "java.lang.RuntimeException"
	, "java.lang.NumberFormatException"
	, "java.lang.IndexOutOfBoundsException"
	, "java.lang.NullPointerException"
	, "java.lang.InterruptedException"
	, "java.lang.Throwable"
	, "java.lang.OutOfMemoryError"
	, "java.lang.IllegalArgumentException"
	, "java.io.IOException"
	, "java.lang.IllegalStateException"
	, "java.lang.ArithmeticException"
	, "java.time.DateTimeException"
]);

addClasses("runtime/java/JavaNumbers.js", [
	  "java.lang.Integer"
	, "java.lang.Long"
	, "java.lang.Double"
	, "java.lang.Float"
	, "java.lang.Boolean"
	, "java.lang.Character"
	, "java.lang.Number"
]);

addClasses("runtime/java/BigDecimal.js", [
	  "java.math.BigDecimal"
	, "java.math.RoundingMode"
	, "java.math.MathContext"
]);

addClasses("runtime/java/JavaRegex.js", [
	  "java.util.regex.Pattern"
	, "java.util.regex.Matcher"
]);

addClasses("runtime/java/JavaTime.js", [
	  "java.time.ZonedDateTime"
	, "java.time.ZoneOffset"
	, "java.time.ZoneId"
	, "java.time.LocalDate"
	, "java.time.temporal.ChronoUnit"
	, "java.time.format.DateTimeFormatter"
	, "java.util.Date"
	, "java.util.TimeZone"
	, "java.util.Calendar"
	, "java.text.SimpleDateFormat"
	, "java.sql.Timestamp"
	, "java.time.Duration"
	, "java.time.Instant"
	, "org.joda.time.Instant"
]);

addClasses("runtime/java/JavaUtils.js", [
	  "java.lang.StringBuilder"
	, "java.lang.System"
	, "java.util.Objects"
	, "java.lang.Thread"
	, "java.util.Base64"
	, "java.util.concurrent.TimeUnit"
	, "java.util.concurrent.CountDownLatch"
	, "com.google.common.base.Strings"
	, "org.apache.commons.lang3.math.NumberUtils"
	, "org.apache.commons.lang3.StringUtils"
	, "java.util.Scanner"
	, "java.util.Random"
	, "java.util.UUID"
	, "java.util.concurrent.ThreadLocalRandom"
]);

addClasses("runtime/java/DecimalFormat.js", ["java.text.DecimalFormat"]);

//================================================================
// Library Gson
//================================================================
addClasses("runtime/gson/Gson.js", [
	  "com.google.gson.JsonElement"
	, "com.google.gson.JsonObject"
	, "com.google.gson.JsonArray"
	, "com.google.gson.JsonPrimitive"
	, "com.google.gson.JsonNull"
	, "com.google.gson.JsonParser"
]);

//================================================================
// Core Framework and xrutils
//================================================================
addClasses("runtime/cfw/CFW.js", ["com.xresch.cfw._main.CFW"]);
addClass("runtime/cfw/CFW.js", "com.xresch.xrutils.base.XR", "CFW");

addClasses("runtime/cfw/CFWMessages.js", [
	  "com.xresch.cfw._main.CFWMessages"
	, "com.xresch.cfw._main.CFWMessages.MessageType"
	, "com.xresch.cfw.response.bootstrap.CFWHTMLItemAlertMessage"
]);

addClasses("runtime/cfw/CFWLog.js", [
	  "com.xresch.cfw.logging.CFWLog"
	, "java.util.logging.Logger"
]);

addClasses("runtime/cfw/CFWObject.js", [
	  "com.xresch.cfw.datahandling.CFWObject"
	, "com.xresch.cfw.datahandling.CFWField"
	, "com.xresch.cfw.datahandling.CFWField.FormFieldType"
	, "com.xresch.cfw.validation.NotNullOrEmptyValidator"
	, "com.xresch.cfw.validation.CustomValidator"
]);

addClass("runtime/cfw/CFWJson.js", "com.xresch.xrutils.utils.XRJson", "CFWJson");
addClass("runtime/ported/XRRandom.js", "com.xresch.cfw.utils.CFWRandom", "XRRandom");

addClasses("core/CFWQueryComponentType.js", ["com.xresch.cfw.features.query.FeatureQuery.CFWQueryComponentType"]);
addClasses("runtime/cfw/CFWParameter.js", ["com.xresch.cfw.features.parameter.CFWParameter"]);
addClasses("core/FeatureQuery.js", ["com.xresch.cfw.features.query.FeatureQuery"]);
addClass("core/CFWInternalQuery.js", "com.xresch.cfw.features.query.CFWQuery", "CFWInternalQuery");

//================================================================
// Tests
//================================================================
addClasses("test/support/Assertions.js", [
	  "org.junit.jupiter.api.Assertions"
	, "com.xresch.cfw.tests._master.DBTestMaster"
	, "com.xresch.cfw.tests.assets.CFWTestUtils"
	, "com.xresch.cfw.db.CFWDB"
	, "com.xresch.cfw.features.filemanager.CFWStoredFile"
	, "com.xresch.cfw.features.usermgmt.CFWSessionData"
	, "com.xresch.cfw.features.usermgmt.User"
	, "java.io.StringBufferInputStream"
]);

//#############################################################################################################
// Output
//#############################################################################################################
fs.writeFileSync(target, lines.join("\n") + "\n");
console.log(lines.length + " entries");
