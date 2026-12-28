/**************************************************************************************************************
 * Tests for the editor, the content assist, the highlighting and the manual.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { ALL_LIBRARIES, createPage, EVIL } from "../support/page.js";

const wait = (millis = 80) => new Promise(resolve => setTimeout(resolve, millis));

function create(options = {}, libraries = ALL_LIBRARIES) {
	const page = createPage(libraries);
	const editor = page.CFWQuery.createEditor(page.target, options);
	/** Executes what is defined for a combination of keys. */
	const press = name => editor.codeMirror.getOption("extraKeys")[name]();
	return { page, editor, press, codeMirror: editor.codeMirror };
}

describe("editor", () => {

	it("executes the query with data and parameters and shows the result", async () => {
		const results = [];
		const { page, editor } = create({ query: "| source direct | filter V > param('min')", data: [{ V: 1 }, { V: 5 }], params: { min: 3 }, onResult: result => results.push(result) });
		const result = await editor.execute();
		assert.equal(result.payload[0].records.length, 1);
		assert.deepEqual(results, [result]);
		assert.equal(page.target.querySelector(".cfwq-editor-results tbody td").textContent, "5");
		assert.deepEqual(page.errors, []);
	});

	it("accepts a selector and a jQuery object, throws an error if the container does not exist", () => {
		const page = createPage();
		assert.ok(page.CFWQuery.createEditor("#target").getQuery() === "");
		assert.ok(page.CFWQuery.createEditor(page.$("#target"), { query: "x" }).getQuery() === "x");
		assert.equal(page.target.querySelectorAll(".CodeMirror").length, 1);
		assert.throws(() => page.CFWQuery.createEditor("#unknown"), /does not exist/);
	});

	it("button: disabled while a query is running, highlighted after changes", async () => {
		const { page, editor } = create({ query: "| source empty" });
		const button = page.target.querySelector(".cfwq-execute");
		assert.equal(button.classList.contains("cfwq-highlight"), false);
		editor.setQuery("| source empty records=2");
		assert.equal(button.classList.contains("cfwq-highlight"), true);

		const running = editor.execute();
		assert.equal(button.disabled, true);
		assert.equal(await editor.execute(), null, "a second execution is ignored");
		await running;
		assert.equal(button.disabled, false);
		assert.equal(button.classList.contains("cfwq-highlight"), false);
	});

	it("Ctrl+Enter executes, results can be shown in another element", async () => {
		const page = createPage();
		const other = page.document.body.appendChild(page.document.createElement("section"));
		const editor = page.CFWQuery.createEditor(page.target, { query: "| source json data='[{\"A\": \"here\"}]'", resultElement: other });
		editor.codeMirror.getOption("extraKeys")["Ctrl-Enter"]();
		await wait();
		assert.match(other.textContent, /here/);
	});

	it("executing multiple times does not leave charts behind", async () => {
		const { page, editor } = create({ query: "| source random records=5 | chart x=TIME y=VALUE" });
		for(let i = 0; i < 3; i++) { await editor.execute(); }
		assert.equal(Object.keys(page.window.Chart.instances).length, 1);
		editor.destroy();
		assert.equal(Object.keys(page.window.Chart.instances).length, 0);
		assert.equal(await editor.execute(), null);
	});

	it("duplicates and moves lines", () => {
		const { codeMirror, press } = create({ query: "a\nb\nc" });
		codeMirror.setCursor(1, 1);
		press("Ctrl-Alt-Down");
		assert.equal(codeMirror.getValue(), "a\nb\nb\nc");
		assert.equal(codeMirror.getCursor().line, 2);
		press("Alt-Down");
		assert.equal(codeMirror.getValue(), "a\nb\nc\nb");
		press("Alt-Down");
		assert.equal(codeMirror.getValue(), "a\nb\nc\nb", "last line");
		codeMirror.setSelection({ line: 2, ch: 0 }, { line: 3, ch: 1 });
		press("Alt-Up");
		press("Alt-Up");
		press("Alt-Up");
		assert.equal(codeMirror.getValue(), "c\nb\na\nb");
		press("Ctrl-Alt-Up");
		assert.equal(codeMirror.getValue(), "c\nb\nc\nb\na\nb");
		assert.equal(codeMirror.getCursor("from").line, 0);
	});

	it("Tab indents, after Esc it leaves the editor", () => {
		const { codeMirror, press, page } = create({ query: "a\nb" });
		codeMirror.setCursor(0, 0);
		press("Tab");
		assert.equal(codeMirror.getValue(), "\ta\nb");
		codeMirror.setSelection({ line: 0, ch: 0 }, { line: 1, ch: 1 });
		press("Tab");
		assert.equal(codeMirror.getValue(), "\t\ta\n\tb");
		press("Shift-Tab");
		assert.equal(codeMirror.getValue(), "\ta\nb");

		press("Esc");
		assert.equal(press("Tab"), page.window.CodeMirror.Pass);
		assert.equal(press("Shift-Tab"), page.window.CodeMirror.Pass);
		page.window.CodeMirror.signal(codeMirror, "keydown", codeMirror, { key: "x" });
		assert.equal(press("Tab"), undefined);
		assert.match(page.target.querySelector(".cfwq-editor-hint").textContent, /Esc, then Tab: leave the editor/);
	});

	it("new lines keep the indentation", () => {
		const { codeMirror } = create({ query: "\t\ta" });
		codeMirror.setCursor(0, 3);
		codeMirror.execCommand("newlineAndIndent");
		assert.equal(codeMirror.getValue(), "\t\ta\n\t\t");
	});

	it("fullscreen", () => {
		const { page, editor, press } = create();
		editor.toggleFullscreen();
		assert.ok(page.target.querySelector(".cfwq-editor.cfwq-fullscreen") !== null);
		press("Esc");
		assert.equal(page.target.querySelector(".cfwq-fullscreen"), null);
	});

	it("missing libraries: message in the container and an error", () => {
		for(const [libraries, title] of [[["jQuery"], "CodeMirror 5"], [[], "jQuery 3"]]) {
			const page = createPage(libraries);
			assert.throws(() => page.CFWQuery.createEditor(page.target), error => error.message.includes("The editor needs the library "+title));
			assert.match(page.target.textContent, /is not loaded/);
		}
		const { page, press } = create({}, ALL_LIBRARIES.filter(name => name !== "ShowHint"));
		press("Ctrl-Space");
		assert.match(page.target.querySelector(".cfwq-editor-help").textContent, /needs the addon show-hint/);
	});
});

describe("content assist", () => {

	const getHints = page => [...page.document.querySelectorAll(".CodeMirror-hint")];
	const open = (query, position = query.length) => {
		const { page, editor, codeMirror, press } = create({ query });
		codeMirror.setCursor(codeMirror.posFromIndex(position));
		press("Ctrl-Space");
		return { page, editor, codeMirror, hints: getHints(page).map(element => element.querySelector("b").textContent), help: page.target.querySelector(".cfwq-editor-help") };
	};

	it("suggests commands, sources, parameters and functions", () => {
		assert.deepEqual(open("").hints, ["source"]);
		assert.ok(open("| sor").hints.includes("sort"));
		assert.deepEqual(open("| source ").hints, ["csv", "direct", "empty", "json", "random", "text", "web"]);
		assert.ok(open("| source random | filter f:").hints.includes("abs()"));
		assert.deepEqual(open("| source random | filter f:arrayl").hints, ["arraylookup()"]);
		assert.match(open("| source json ").help.textContent, /timeformat/);
		assert.match(open("| source random | sort ").help.textContent, /reversenulls/);
	});

	it("inserts the selected entry at the cursor", () => {
		const { page, codeMirror } = open("| source random | filter f:arrayl > 1", "| source random | filter f:arrayl".length);
		page.document.querySelector(".CodeMirror-hint").dispatchEvent(new page.window.MouseEvent("click", { bubbles: true }));
		assert.equal(codeMirror.getValue(), "| source random | filter arraylookup( > 1");
		assert.equal(codeMirror.getCursor().ch, "| source random | filter arraylookup(".length);
	});

	it("shows the manual page of the selected entry", () => {
		const { page, help } = open("| source rand");
		assert.match(help.textContent, /Manual: random/);
		[...help.querySelectorAll("button")].find(button => button.textContent === "Manual: random").click();
		assert.match(page.document.querySelector(".cfwq-modal h1").textContent, /Source: random/);
	});

	it("the query is never used as HTML", () => {
		const { page, help } = open('| "'+EVIL.replaceAll('"', "'")+'"');
		assert.match(help.textContent, /Command has to start with a literal string:<img/);
		assert.equal(page.document.querySelectorAll("img, body script").length, 0);

		const { CFWQueryAutocompleteHandler } = page.CFWQuery.internals;
		const query = '| "<img src=x onerror=alert(1)>"';
		assert.doesNotMatch(new CFWQueryAutocompleteHandler().getAutocompleteData(null, query, query.length).getHTMLDescription(), /<img/);
	});

	it("names from hooks are text", () => {
		const page = createPage();
		page.CFWQuery.setHooks({ listFiles: () => [{ id: 1, name: EVIL }] });
		const editor = page.CFWQuery.createEditor(page.target, { query: "| source csv data=file:" });
		editor.codeMirror.setCursor(0, 1000);
		editor.showSuggestions();
		assert.ok(getHints(page).length > 0);
		assert.match(getHints(page)[0].textContent, /<img src=x/);
		assert.equal(page.document.querySelectorAll("img, body script").length, 0);
	});

	it("never throws an error, for every position of the cursor", () => {
		const page = createPage([]);
		const { CFWQueryAutocompleteHandler } = page.CFWQuery.internals;
		const { CFWQueryEditor } = page.CFWQuery;
		const directory = new URL("../java/testdata/", import.meta.url);
		const sources = fs.readFileSync(new URL("../java/TestCFWQueryCommands.js", import.meta.url), "utf8");
		const long = [...sources.matchAll(/`([^`]{80,})`|"""([\s\S]{80,}?)"""/g)].map(match => match[1] ?? match[2]).filter(text => text.includes("source")).slice(0, 12);
		assert.ok(long.length >= 5, "queries of the tests have been found in "+directory);

		const queries = [...long, "", " ", "|", ";", "||", ";;|", "| ;", "'", '"', "`", "| source json data='[{", "| source json data=\"unfinished", "| filter f:", "| filter f:abs", "| filter abs("
						, "file:", "| source csv data=file:", "| source csv data=file:abc", "creds:", "| source web creds:", "| source web creds:abc", "| source unknown ", "| unknowncommand x", "| 'x'", "| 42", "| (", "| [", "# comment", "/* open"];
		let count = 0;
		for(const query of queries) {
			for(let position = 0; position <= query.length; position++) {
				const { items } = CFWQueryEditor.getSuggestions(query, position);
				count++;
				// without hooks there are no files and credentials to choose
				if(/(file|creds):\w*$/.test(query.substring(0, position))) { assert.deepEqual([...items], [], query); }
				for(const item of items) {
					const { from, to, text } = CFWQueryEditor.getReplacement(query, position, item);
					assert.ok(from >= 0 && from <= to && to === position && typeof text === "string");
				}
			}
		}
		assert.ok(count > 1000);
		assert.ok(new CFWQueryAutocompleteHandler() !== null);
	});
});

describe("highlighting", () => {

	const highlight = query => {
		const page = createPage(["CodeMirror"]);
		const element = page.document.createElement("code");
		page.CFWQuery.CFWQueryEditor.highlight(element, query);
		assert.equal(element.textContent, query);
		return [...element.querySelectorAll("span")].map(span => span.className.substring(3)+":"+span.textContent);
	};

	it("commands, sources, functions, strings, numbers and parameters", () => {
		assert.deepEqual(highlight("| source random records=10 # text | x\n| filter abs(A) >= -1.5 AND B == null"), [
			  "operator:|", "keyword:source", "builtin:random", "variable:records", "operator:=", "number:10", "comment:# text | x"
			, "operator:|", "keyword:filter", "def:abs", "variable:A", "operator:>", "operator:=", "number:-1.5", "operator:AND", "variable:B", "operator:=", "operator:=", "atom:null"]);
		assert.deepEqual(highlight("source x | set A=\"it's $p$ \\\" `\" B='x' C=`y` D=$p$"), [
			  "keyword:source", "builtin:x", "operator:|", "keyword:set", "variable:A", "operator:=", "string:\"it's ", "variable-2:$p$", "string: \\\" `\"", "variable:B", "operator:=", "string:'x'"
			, "variable:C", "operator:=", "string:`y`", "variable:D", "operator:=", "variable-2:$p$"]);
	});

	it("comments and strings with multiple lines", () => {
		assert.deepEqual(highlight("| off sort A\nB | top 5"), ["operator:|", "comment:off", "comment: sort A", "comment:B ", "operator:|", "keyword:top", "number:5"]);
		assert.deepEqual(highlight("/* a\nb */ source x"), ["comment:/*", "comment: a", "comment:b */", "keyword:source", "builtin:x"]);
		assert.deepEqual(highlight("| set A='1\n2'; source y").slice(-5), ["string:'1", "string:2'", "operator:;", "keyword:source", "builtin:y"]);
	});
});

describe("manual", () => {

	it("has a page for every source, command and function, without anything that could be executed", () => {
		const page = createPage();
		const { CFWQueryRegistry } = page.CFWQuery.internals;
		const { CFWQueryManual } = page.CFWQuery;
		const pages = [...CFWQueryManual.getPages()];
		assert.equal(pages.filter(entry => entry.type === "SOURCE").length, 7);
		assert.equal(pages.filter(entry => entry.type === "COMMAND").length, 68);
		assert.equal(pages.filter(entry => entry.type === "FUNCTION").length, CFWQueryRegistry.getFunctionList().size());

		for(const { type, name } of pages) {
			const element = CFWQueryManual.createPage(type, name)[0];
			assert.equal(element.querySelectorAll("script, img, iframe, [onclick], [style]").length, 0, name);
			assert.doesNotMatch(element.textContent, /\[object Object\]/, name);
			// some pages explain undefined values, but no element consists of nothing else
			assert.ok([...element.querySelectorAll("*")].every(child => !/^\W*undefined\W*$/.test(child.textContent)), name);
			assert.ok(element.textContent.trim().length > 100, "page of "+name+" is almost empty");
		}
	});

	it("list, search and examples", () => {
		const page = createPage();
		const queries = [];
		page.CFWQuery.renderManual(page.target, { onTry: query => queries.push(query) });
		page.$(page.target).find("input").val("movavg").trigger("input");
		const visible = [...page.target.querySelectorAll("nav button")].filter(button => button.style.display !== "none").map(button => button.textContent);
		assert.ok(visible.includes("movavg"));
		assert.ok(visible.length < 15);
		[...page.target.querySelectorAll("nav button")].find(button => button.textContent === "sort").click();
		page.target.querySelector(".cfwq-try").click();
		assert.match(queries[0], /source random/);
	});

	it("links between the pages open a page that exists", () => {
		const page = createPage();
		const { CFWQueryManual } = page.CFWQuery;
		let count = 0;
		for(const { type, name } of [...CFWQueryManual.getPages()]) {
			for(const link of CFWQueryManual.createPage(type, name)[0].querySelectorAll("a[data-manual-type]")) {
				count++;
				assert.ok(CFWQueryManual.getPageHTML(link.dataset.manualType, link.dataset.manualName) !== null, link.outerHTML);
				page.target.textContent = "";
				page.CFWQuery.renderManual(page.target);
				const content = page.target.querySelector(".cfwq-manual-content");
				const other = page.window.document.createElement("a");
				Object.assign(other.dataset, { ...link.dataset });
				content.querySelector(".cfwq-manual-page").append(other);
				other.click();
				assert.equal(page.target.querySelectorAll("nav button[aria-current]").length, 1);
				assert.equal(content.querySelector("h1").textContent, CFWQueryManual.createPage(link.dataset.manualType, link.dataset.manualName).find("h1").first().text());
			}
		}
		assert.ok(count >= 9, count+" links");
	});

	it("links to an alias open the page of the command", () => {
		const page = createPage();
		page.CFWQuery.renderManual(page.target);
		const { CFWQueryRegistry, CFWInternalQuery } = page.CFWQuery.internals;
		let count = 0;
		for(const alias of [...CFWQueryRegistry.getCommandList().keySet()]) {
			const mainName = CFWQueryRegistry.createCommandInstance(new CFWInternalQuery(), alias).getUniqueName();
			if(mainName.toLowerCase() === alias) { continue; }
			count++;
			const link = page.window.document.createElement("a");
			Object.assign(link.dataset, { manualType: "COMMAND", manualName: alias });
			page.target.querySelector(".cfwq-manual-page").append(link);
			link.click();
			assert.equal(page.target.querySelector(".cfwq-manual-content h1").textContent, "Command: "+mainName);
			assert.equal(page.target.querySelector("nav button[aria-current]").textContent, mainName.toLowerCase());
		}
		assert.ok(count > 0);
	});

	it("all examples can be executed without an error", () => {
		const page = createPage([]);
		const { CFWQueryManual } = createPage().CFWQuery;
		// these need something that only a website can provide
		const NEEDS_WEBSITE = /source +web|\b(file(CSV|Json|Excel|String)|credentials|userdata|sourceWebResponse)\(|\| *stored\b/i;
		const problems = [];
		let count = 0;
		for(const { type, name } of [...CFWQueryManual.getPages()]) {
			for(const code of CFWQueryManual.createPage(type, name)[0].querySelectorAll("code.language-cfwquery")) {
				// the description of the syntax is not an example
				if(code.parentElement.previousElementSibling?.textContent === "Syntax") { continue; }
				const query = code.textContent.trim();
				if(!/^(#.*\n|\/\*[^]*?\*\/|\s)*\|? *(source|globals|meta)/.test(query) || NEEDS_WEBSITE.test(query)) { continue; }
				count++;
				const result = new page.CFWQuery(query).execute();
				const errors = result.messages.filter(({ type: messageType, message }) => messageType === "ERROR" && !query.includes("| message"));
				if(!result.success || errors.length > 0) { problems.push(type+" "+name+": "+errors.map(({ message }) => message).join(" / ")+"\n"+query); }
			}
		}
		assert.ok(count > 150, count+" examples");
		assert.deepEqual(problems, []);
	});

	it("unknown pages", () => {
		const page = createPage();
		assert.match(page.CFWQuery.CFWQueryManual.createPage("COMMAND", EVIL)[0].textContent, /no manual page for '<img/);
	});
});
