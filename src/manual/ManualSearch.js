/**************************************************************************************************************
 * Searches in the content of the manual pages. Counterpart of the Java class ManualSearchEngine, which uses the
 * library Lucene.
 *
 * A page is found if it contains at least one of the searched words, or a word that starts with it. The pages
 * are sorted by relevance: it matters how often the words are used, how rare they are, and if they are part of
 * the title.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
export class ManualSearch {

	/** Maximal number of characters of the text that is shown for a page. */
	static SNIPPET_SIZE = 400;

	/** Number of characters that are shown before the first word that was found. */
	static SNIPPET_BEFORE = 80;

	/******************************************************************************************************
	 * @param pages array of objects with a title
	 * @param getHTML function(page) that returns the content
	 ******************************************************************************************************/
	constructor(pages, getHTML) {
		this.pages = pages;
		this.getHTML = getHTML;
		this.index = null;
	}

	/******************************************************************************************************
	 * Returns the words of the text in lower case with their position: [ { word, start, end } ]
	 ******************************************************************************************************/
	static getWords(text) {
		return [...text.matchAll(/[\p{L}\p{N}_]+/gu)].map(match => ({ word: match[0].toLowerCase(), start: match.index, end: match.index + match[0].length }));
	}

	/******************************************************************************************************
	 * Returns the text of a page without elements. Neighbours are separated with a blank, otherwise the last
	 * word of a paragraph and the first one of the next would become a single word.
	 ******************************************************************************************************/
	static getPlainText(html) {
		// the created document is inactive: nothing in it is loaded or executed
		const walker = document.createTreeWalker(new DOMParser().parseFromString(html, "text/html").body, 4 /* only texts */);
		const texts = [];
		while(walker.nextNode()) { texts.push(walker.currentNode.data); }
		return texts.join(" ").replace(/\s+/g, " ").trim();
	}

	/******************************************************************************************************
	 * Reads all pages, is done once for the first search.
	 ******************************************************************************************************/
	getIndex() {
		this.index ??= this.pages.map(page => {
			const text = ManualSearch.getPlainText(this.getHTML(page));
			return { page, text, words: ManualSearch.getWords(text), titleWords: ManualSearch.getWords(page.title).map(({ word }) => word) };
		});
		return this.index;
	}

	/******************************************************************************************************
	 * Returns the pages that contain the words, the best one first: [ { page, snippet } ]. The snippet is an
	 * array of texts: [ { text, isHit } ].
	 ******************************************************************************************************/
	search(query) {

		const terms = [...new Set(ManualSearch.getWords(query).map(({ word }) => word))];
		const index = this.getIndex();
		const averageLength = index.reduce((sum, { words }) => sum + words.length, 0) / index.length;

		//---------------------------------
		// Find Words
		const found = index.map(entry => ({ ...entry, score: 0, hits: entry.words.filter(({ word }) => terms.some(term => word.startsWith(term))) }))
							.filter(({ hits }) => hits.length > 0);

		//---------------------------------
		// Calculate Score, with the formula BM25 like Lucene
		for(const term of terms) {
			const getCount = ({ hits }) => hits.filter(({ word }) => word.startsWith(term)).length;
			const rarity = Math.log(1 + index.length / Math.max(1, found.filter(entry => getCount(entry) > 0).length));
			for(const entry of found) {
				const count = getCount(entry);
				entry.score += rarity * count / (count + 0.3 + 0.9 * entry.words.length / averageLength);
				if(entry.titleWords.includes(term)) { entry.score += 2 * rarity; }
			}
		}

		return found.sort((a, b) => b.score - a.score)
					.map(({ page, text, hits }) => ({ page, snippet: ManualSearch.createSnippet(text, hits) }));
	}

	/******************************************************************************************************
	 * Returns the part of the text that contains the most of the different words.
	 ******************************************************************************************************/
	static createSnippet(text, hits) {

		//---------------------------------
		// Find the best Part
		const size = ManualSearch.SNIPPET_SIZE - ManualSearch.SNIPPET_BEFORE;
		let best = [];
		let bestCount = 0;
		for(let i = 0; i < hits.length; i++) {
			const part = [];
			for(let k = i; k < hits.length && hits[k].end <= hits[i].start + size; k++) { part.push(hits[k]); }
			const count = new Set(part.map(({ word }) => word)).size;
			if(count > bestCount || best.length === 0) { best = part; bestCount = count; }
		}
		// a single word that is longer than the snippet
		if(best.length === 0) { best = [hits[0]]; }

		//---------------------------------
		// Start and end between two Words
		let start = Math.max(0, best[0].start - ManualSearch.SNIPPET_BEFORE);
		if(start > 0) { start = Math.min(best[0].start, text.indexOf(" ", start) + 1); }
		let end = Math.min(text.length, start + ManualSearch.SNIPPET_SIZE);
		if(end < text.length) { end = Math.max(best.at(-1).end, text.lastIndexOf(" ", end)); }

		//---------------------------------
		// Split at the Words that were found
		const snippet = [{ text: (start > 0) ? "[...] " : "", isHit: false }];
		let position = start;
		for(const hit of best) {
			snippet.push({ text: text.substring(position, hit.start), isHit: false }, { text: text.substring(hit.start, hit.end), isHit: true });
			position = hit.end;
		}
		snippet.push({ text: text.substring(position, end)+((end < text.length) ? " [...]" : ""), isHit: false });
		return snippet.filter(part => part.text !== "");
	}
}
