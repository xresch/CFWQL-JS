/**************************************************************************************************************
 * Takes over the manual pages of the Java project into the folder docs, and corrects everything that is
 * different in JavaScript. Was used once to create the pages, afterwards the pages in docs are the original.
 *
 *   node scripts/bootstrap/create-docs.mjs             creates the pages that do not exist yet
 *   node scripts/bootstrap/create-docs.mjs --all       overwrites changed pages as well
 *
 * Only reads from the Java project, and only writes to docs. A correction that does not match anymore stops
 * the script before anything is written.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const cfw = path.resolve(root, "../src/main/java/com/xresch/cfw");
const manual = path.join(cfw, "features/query/manual");
const web = path.join(cfw, "extensions/web/resources");
const docs = path.join(root, "docs");
const isOverwrite = process.argv.includes("--all");

//#############################################################################################################
// Pages
//#############################################################################################################
const listPages = folder => fs.readdirSync(folder).filter(name => name.endsWith(".html"));

/** target file >> source file */
const pages = new Map();
for(const folder of ["commands", "functions"]) {
	for(const name of listPages(path.join(manual, folder))) { pages.set(folder+"/"+name, path.join(manual, folder, name)); }
}
for(const name of ["csv", "empty", "json", "random", "text"]) { pages.set("sources/source_"+name+".html", path.join(manual, "sources/source_"+name+".html")); }
pages.set("sources/source_web.html", path.join(web, "source_web.html"));
pages.set("functions/function_sourceWebResponse.html", path.join(web, "function_sourceWebResponse.html"));

/** The titles are defined in the code of the Java project, here they are part of the pages. */
const GENERAL_TITLES = {
	  "000_query.html": "Query Language"
	, "100_query_cheatsheet.html": "Cheat Sheet"
	, "200_query_objects_arrays.html": "Using Objects and Arrays"
	, "300_query_time.html": "Working with Time"
	, "800_query_specialcases.html": "Special Cases"
};
for(const name of Object.keys(GENERAL_TITLES)) { pages.set("general/"+name, path.join(manual, name)); }

//#############################################################################################################
// Links between pages: cfw_manual_loadPage() only exists in the Java application
//#############################################################################################################
const createLink = (folder, name, type, label) =>
		"<a href=\"../"+folder+"/"+name+"\" data-manual-type=\""+type+"\" data-manual-name=\""
		+(type === "GENERAL" ? name : name.replace(/^[a-z]+_|\.html$/g, ""))+"\">"+label+"</a>";

const LINK_TARGETS = {
	  "Credentials": ["functions", "function_credentials.html", "FUNCTION"]
	, "Query|Commands|formatboxplot": ["commands", "command_formatboxplot.html", "COMMAND"]
	, "Query|Commands|formatfield": ["commands", "command_formatfield.html", "COMMAND"]
	, "Query|Commands|unbox": ["commands", "command_unbox.html", "COMMAND"]
	, "Query|Functions|timeformat": ["functions", "function_timeformat.html", "FUNCTION"]
	, "Query|Functions|timeframeDuration": ["functions", "function_timeframeDuration.html", "FUNCTION"]
	, "Query|Using Objects and Arrays": ["general", "200_query_objects_arrays.html", "GENERAL"]
	, "Query|Working with Time": ["general", "300_query_time.html", "GENERAL"]
};

//#############################################################################################################
// Corrections
//#############################################################################################################
const JDBC_EXAMPLE = /<pre><code class="language-cfwquery">\| source jdbc[\s\S]*?<\/code><\/pre>/;
const TIME_EXAMPLE = `<pre><code class="language-cfwquery">| source web
	url = "https://api.example.com/measurements"
		+ "?from=" + encode(earliest("yyyy-MM-dd HH:mm:ss", true))
		+ "&amp;to=" + encode(latest("yyyy-MM-dd HH:mm:ss", true))</code></pre>`;

const createHookSection = (hook, text, example) => `

<h2>JavaScript: Providing the Data</h2>
<p>${text} The website has to provide it with the hook <code>${hook}</code>.
Without this hook, the result contains an error message.</p>
<pre><code class="language-javascript">${example}</code></pre>
`;

const FILE_HOOK = createHookSection("file", "A browser does not have a file manager."
	, `CFWQuery.setHooks({
	// returns the content of the file, or null if it does not exist
	  file: id =&gt; myFiles[id]
	// optional, used by the content assist
	, listFiles: () =&gt; [ { id: 197, name: "people.csv" } ]
});`);

/** file >> list of [text or regular expression, replacement], or a string that is added at the end */
const CORRECTIONS = {

	//================================================================
	// General
	"general/000_query.html": [
		  [/The query feature give you[\s\S]*?available for your use\./, `The query language gives you the possibility to fetch data from various sources and manipulate the data with commands to fit your needs.
	This is the JavaScript version, it runs completely in the browser. The website can provide data to the queries, see `
			+createLink("general", "900_query_api.html", "GENERAL", "JavaScript API")+`.`]
	]
	, "general/100_query_cheatsheet.html": [
		  [/A timeframe selector is available to specify[\s\S]*?use the content assist\./, `The website defines the time frame for a query with the method timeframe(), the default are the last 30 minutes.
			It depends on the source if time is actually used and how it is applied. Check the
			documentation for the source you are using or use the content assist.`]
		, ["All the data fetched by the query is processed in the memory and is returned to the client once all data is processed.", "All the data fetched by the query is processed in the memory of the browser and is returned once all data is processed."]
		, ["The limits are set by the system administrator.", "The website can change the limits with CFWQuery.setConfig()."]
		, ["<div>CPU Intensive</div>", "<div>Processing Order</div>"]
		, ["As commands are chained together and executed in parallel, as more commands a query has the more threads are started and as higher it's CPU usage.", "Commands and queries are executed one after another. Every command needs some time, so use sources with a reasonable amount of records."]
		, ["Use the message function to output values to the Web UI as popup messages():", "Use the message function to add values to the messages of the result:"]
		, [/The <a href="#" onclick="cfw_manual_loadPage\('Credentials'\)">Credentials<\/a> feature can be used\s*to store credentials and store values/, "The "+createLink("functions", "function_credentials.html", "FUNCTION", "credentials()")+"-function can be used\n\t\t\tto read credentials provided by the website, and values"]
		, ["prone to changes like URLs in a central place", "prone to changes like URLs, from a central place"]
		, ["You can handle parameters from dashboards and other sources using", "You can handle parameters defined by the website using"]
	]
	, "general/300_query_time.html": [
		  ["To insert the selected timeframe into your database queries, web requests and similar", "To insert the selected timeframe into your web requests and similar"]
		, [JDBC_EXAMPLE, TIME_EXAMPLE]
		, [/You can find the functions that can be used to manipulate time in the section\s*<a [^>]*>Functions<\/a> tagged with "time"\./, "You can find the functions that can be used to manipulate time in the list of functions, most of them have a name that starts with \"time\", \"interval\", \"earliest\" or \"latest\"."]
		, ["For formatting time on serverside, and having formatted time in exports", "For formatting time while the query is executed, and having formatted time in exports"]
		, [/$/, `

<h2>Time Zones</h2>
<p>Functions like timeformat(), timeparse() and timeround() use UTC by default. The website can choose another time zone with CFWQuery.setTimezone().
Functions with the parameter useClientTimezone use the time zone of the browser.</p>
`]
	]
	, "general/800_query_specialcases.html": [
		[/<p>\s*The query language supports the creation and use of objects\.[\s\S]*?<\/p>/, "<p>\n\tThis page shows some special things you can do with queries.\n</p>"]
	]

	//================================================================
	// Commands
	, "commands/command_source.html": [
		  [/The default and maximum values for this parameter are set by your system administrator[^\n]*/, "The default is 50'000 and the maximum is 250'000 records. The website can change both values with CFWQuery.setConfig(\"Fetch Limit Default\", ...) and CFWQuery.setConfig(\"Fetch Limit Max\", ...)."]
		, ["but the default fetch limit is 10'000, you can specify the limit\n", "but the default fetch limit is 50'000, you can specify the limit:\n"]
		, ["The following example executes the source \"web\" for each of the defined URLs:", "The following example executes the source \"web\" for each of the defined URLs. In a browser this only works for servers that permit it, see source web:"]
	]
	, "commands/command_chart.html": [
		  ["This can be useful to refresh a whole dashboard or when you are creating multicharts.", "With zoomrefresh, the canvas of the chart sends the event 'cfwquery:zoom' to the page. The website can use the values 'earliest' and 'latest' in event.detail to execute the query again."]
		, [/The dashboard allows you to define a chart settings parameter, which allows your user to set his own chart settings\. *\n/, "You can use a parameter for the chart settings, which allows your users to set their own chart settings.\n"]
	]
	, "commands/command_display.html": [
		  [/You can also display a store button that allows the user[^\n]*File Manager: <\/p>/, "The parameter 'store' is accepted, but does not do anything in JavaScript: there is no file manager. </p>"]
		, ["<h2>Download and Store</h2>", "<h2>Download</h2>"]
		, ["\tstore = true\n", ""]
	]
	// there are no icons in the JavaScript version
	, "commands/command_formatquery.html": [
		  [/\ticon = "[^"]*square"\r?\n/, ""]
		, [/icon = "[^"]*filter"/, 'label = "Filter"']
		, [/icon = "[^"]*chart-area"/, 'label = "Chart"']
	]
	, "commands/command_set.html": [[/"button", "[^"]*", "blank"\]/, '"button", "blank"]']]
	, "commands/command_renameUseFirst.html": [
		  ["This command was introduced to handle reading data from excel files with headers.", "This command is useful if the names of the fields are part of the data."]
		, ["Following code will read data from an excel file and use the first row as new field names.", "Following code will use the first record as new field names."]
		, [/\| source file\s*file = [^\n]*\n\s*sheet = "sameNames"\n/, "| source json data='[\n\t  {\"A\": \"NAME\",   \"B\": \"VALUE\", \"C\": \"VALUE\"}\n\t, {\"A\": \"Aurora\", \"B\": 11,      \"C\": 22}\n\t, {\"A\": \"Hera\",   \"B\": 33,      \"C\": 44}\n]'\n"]
	]
	, "commands/command_statsmatrix.html": [
		  ["Following example extracts records from an XML-Export and uses", "Following example extracts records from XML and uses"]
		, [/\| source file\s*as = 'xmltree'\s*file = [^\n]*\n/, "| source web\n\tas = 'xmltree'\n\turl = \"./data.xml\"\n"]
	]
	, "commands/command_stored.html": [
		[/$/, createHookSection("storedQuery", "A browser does not have a database with stored queries."
			, `CFWQuery.setHooks({
	// returns the query, or null if it does not exist
	  storedQuery: id =&gt; myQueries[id]
	// optional, used by the content assist
	, listStoredQueries: () =&gt; [ { id: 123, name: "My Stored Query" } ]
});`)]
	]

	//================================================================
	// Functions
	, "functions/function_earliest.html": [
		  ["# format on server side, uses UTC time zone", "# uses UTC time zone"]
		, ["useful to insert time for filtering in database queries:", "useful to insert time for filtering in web requests:"]
		, [JDBC_EXAMPLE, TIME_EXAMPLE]
	]
	, "functions/function_latest.html": [
		  ["# format on server side, uses UTC time zone", "# uses UTC time zone"]
		, ["useful to insert time for filtering in database queries:", "useful to insert time for filtering in web requests:"]
		, [JDBC_EXAMPLE, TIME_EXAMPLE]
	]
	, "functions/function_now.html": [["# format on server side, uses time zone offset of client", "# format while the query is executed"]]
	, "functions/function_timeformat.html": [["# format on server side, uses UTC time zone", "# format while the query is executed, uses UTC time zone"]]
	, "functions/function_message.html": [
		  ["which will be displayed as toast messages in the browser.", "which are part of the result and are displayed above it."]
		, [/\nAnother thing that is useful to know in this regard[^\n]*/, "</p>"]
		, [", \"ERROR\")5</code>", ", \"ERROR\")</code>"]
	]
	, "functions/function_credentials.html": [
		  [/The credentials function is used to retrieve credentials from the list of credentials\(Menu[\s\S]*?manual execution of the query\./, "The credentials function is used to retrieve credentials that are provided by the website."]
		, ["While the query is parsed, the parser checks if the users has the required permissions to use the selected credentials.", "While the query is parsed, the parser checks if the credentials exist."]
		, ["To still be able to make it dynamic on a dashboard, you can use a parameter-placeholder as follows:", "To still be able to make it dynamic, you can use a parameter-placeholder as follows:"]
		, [/#   >> error: if no credentials with the given name exist in the DB\s*#   >> error: if the user has no access[^\n]*\n\s*#      on save[^\n]*\n\s*#      like by[^\n]*\n/, "#   >> warning and an object with null values: if there are no credentials with the given name\n"]
		, [/$/, createHookSection("credentials", "<b>Everything that is available in the browser can be read by the user of the page.</b> Never provide passwords or tokens that the user must not know."
			, `CFWQuery.setHooks({
	// returns the credentials, or null if they do not exist. Fields: name, account, password, token,
	// secret, domain, hostname, port, url, data, custom
	  credentials: idOrName =&gt; ({ name: idOrName, account: "aurora", password: getFromUser() })
	// optional, used by the content assist
	, listCredentials: () =&gt; [ { id: 1, name: "myCreds" } ]
});`)]
	]
	, "functions/function_userdata.html": [
		[/$/, createHookSection("user", "A browser does not know who the user of the website is."
			, `CFWQuery.setHooks({
	// usernameOrMail is null for the current user. Return null if the user does not exist
	user: usernameOrMail =&gt; ({ id: 42, username: "aurora", firstname: "Aurora", lastname: "Testonia", email: "aurora@example.com", status: "Active" })
});`)]
	]
	, "functions/function_fileCSV.html": [[/form the file manager/, "provided by the website"], [/$/, FILE_HOOK]]
	, "functions/function_fileString.html": [[/form the file manager/, "provided by the website"], [/$/, FILE_HOOK]]
	, "functions/function_fileJson.html": [["THis function has the purpose to load a json file form the file manager.", "This function has the purpose to load a json file provided by the website."], [/$/, FILE_HOOK]]
	, "functions/function_fileExcel.html": [
		  [/form the file manager/, "provided by the website"]
		, [/$/, createHookSection("excel", "Reading Excel files needs a library that is not part of this project, for example SheetJS."
			, `CFWQuery.setHooks({
	// returns the rows as an array of objects, or null if the file does not exist. sheetName is null for the
	// first sheet. Without a header, use the names of the columns: { A: ..., B: ... }
	  excel: (id, sheetName, hasHeader) =&gt; [ { FIRSTNAME: "Aurora", VALUE: 42 } ]
	// optional, used by the content assist
	, listFiles: () =&gt; [ { id: 358, name: "data.xlsx" } ]
});`)]
	]

	//================================================================
	// Sources
	, "sources/source_csv.html": [["By default it splits the text by the newline character ','.", "By default the values are separated by a comma ','."], ["An simple query", "A simple query"]]
	, "sources/source_random.html": [["The following query creates 100 random records:", "The following query creates 1000 random records:"], ["source random records=20000 limit=20002", "source random records=60000 limit=60000"]]
	, "sources/source_text.html": [["Following query splits by newline, keeps empty lines an uses", "Following query splits by newline, keeps empty lines and uses"]]
	, "sources/source_web.html": [
		  [/<h2>List of As-Options<\/h2>/, `<h2>Differences in the Browser</h2>
<ul>
	<li><b>Other servers (CORS):&nbsp;</b> A browser only lets a page read responses of the server it was loaded from, and of servers that explicitly permit it.
		Many of the URLs in the examples below do not permit it. If a request is refused, the result contains a message, and the console of the browser contains the reason.</li>
	<li><b>HTTPS:&nbsp;</b> A page loaded with https can't send requests to an address with http.</li>
	<li><b>Waiting:&nbsp;</b> The page does not react until the response is there if the query was started with execute(), or if the source is part of the function subquery(). It does with executeAsync() and in the editor.
		Slow servers are better requested by the website itself, use the source "direct" for the data.</li>
	<li><b>Authentication:&nbsp;</b> Only the methods "basic" and "basic_header" are available, both send the header 'Authorization'. The methods "digest", "ntlm" and "kerberos" create an error message:
		they are handled by the browser itself and can't be controlled by a page.</li>
	<li><b>Headers:&nbsp;</b> Browsers do not permit to set headers like 'Cookie', 'Host', 'Origin' or 'User-Agent'. They are ignored with a warning.
		For other servers, only some headers of the response are readable.</li>
	<li><b>Relative URLs:&nbsp;</b> URLs that start with "/", "./", "../" or "?" belong to the server of the page, for example url="./data.json".
		As in the original, "https://" is added to all others that do not contain a protocol.</li>
</ul>

<h2>List of As-Options</h2>`]
		, ["you might consider storing them in \"Tools &gt;&gt; Credentials\" and using the credentials()-function.", "you might consider using the credentials()-function."]
		, [/#########################################\n# Digest\n[\s\S]*?\| formatfield headers = list\n;\n/, ""]
	]
};

/** Corrections for all pages. */
function correctAll(file, html) {

	// there are no icons in the JavaScript version
	html = html.replaceAll(/<i class="[^"]*"><\/i>&nbsp;/g, "").replaceAll(' target="newtab"', "");
	// the class was added by the highlighting of the browser when the page was written
	html = html.replaceAll("language-cfwquery hljs", "language-cfwquery");

	html = html.replaceAll(/<a href="#" onclick="cfw_manual_loadPage\('([^']+)'\);?">([^<]*)<\/a>/g, (match, target, label) => {
		if(LINK_TARGETS[target] === undefined) { throw new Error(file+": no page for the link '"+target+"'"); }
		return createLink(...LINK_TARGETS[target], label);
	});

	const title = GENERAL_TITLES[path.basename(file)];
	return ((title === undefined) ? "" : "<h1>"+title+"</h1>\n") + html.trim() + "\n";
}

//#############################################################################################################
// Create
//#############################################################################################################
const results = new Map();
for(const [file, source] of pages) {
	let html = fs.readFileSync(source, "utf8").replaceAll("\r\n", "\n").replace(/^\uFEFF/, "");

	for(const [search, replacement] of CORRECTIONS[file] ?? []) {
		const isFound = (typeof search === "string") ? html.includes(search) : search.test(html);
		if(!isFound) { throw new Error(file+": the text to correct does not exist: "+search); }
		html = (typeof search === "string") ? html.replaceAll(search, () => replacement) : html.replace(search, () => replacement);
	}
	results.set(file, correctAll(file, html));
}
for(const file of Object.keys(CORRECTIONS)) {
	if(!results.has(file)) { throw new Error("There is no page for the corrections of "+file); }
}

let created = 0;
for(const [file, html] of results) {
	const target = path.join(docs, file);
	if(fs.existsSync(target) && !isOverwrite) { continue; }
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.writeFileSync(target, html);
	created++;
}
console.log(results.size+" pages, "+created+" written, "+Object.keys(CORRECTIONS).length+" corrected by hand");
