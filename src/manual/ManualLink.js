/**************************************************************************************************************
 * Keeps the address of the browser up to date, so that it can be used as a link to the page of the manual that is
 * shown: ?cfwqueryPage=command|sort
 *
 * The parameter is removed when the manual is not visible anymore, no matter how this was done by the website:
 * closed, hidden with "display: none", or removed from the page.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { ManualAccess } from "../render/ManualAccess.js";

export class ManualLink {

	/** All manuals that are visible. The address is the one of the last manual, a window is above the others. */
	static visibleManuals = [];

	/** the page that is shown: { type, name }, or null if it is something without a link, like a search */
	page = null;

	/******************************************************************************************************
	 * @param element the DOM element of the manual
	 ******************************************************************************************************/
	constructor(element) {
		// the browser reports the size 0 for everything that is hidden or removed
		new ResizeObserver(entries => this.setVisible(entries.at(-1).contentRect.width > 0)).observe(element);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setPage(page) {
		this.page = page;
		if(ManualLink.visibleManuals.includes(this)) { ManualLink.updateAddress(); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setVisible(isVisible) {
		if(isVisible === ManualLink.visibleManuals.includes(this)) { return; }

		const others = ManualLink.visibleManuals.filter(other => other !== this);
		ManualLink.visibleManuals = isVisible ? [...others, this] : others;
		ManualLink.updateAddress();
	}

	/******************************************************************************************************
	 * Replaces the address without a new entry in the history of the browser: the button "Back" leaves the
	 * website, like before.
	 ******************************************************************************************************/
	static updateAddress() {
		const page = ManualLink.visibleManuals.at(-1)?.page ?? null;
		const address = ManualAccess.createLink(window.location.href, page);
		if(address === window.location.href) { return; }

		try { window.history.replaceState(window.history.state, "", address); }
		catch { /* is not permitted for some embedded pages, the manual works without it */ }
	}

	/******************************************************************************************************
	 * Shows the page of the link that was used to open the website. Waits until the website is loaded. If it has
	 * not shown the page by itself until then, for example with renderManual(), the page is shown in a window.
	 ******************************************************************************************************/
	static openRequestedPage() {
		if(ManualAccess.requestedPage === null) { return; }

		const open = () => {
			if(ManualAccess.requestedPage === null) { return; }
			if(ManualAccess.editor !== null) { ManualAccess.editor.openManual(); }
			else { ManualAccess.open(); }
		};
		if(document.readyState === "complete") { setTimeout(open); }
		else { window.addEventListener("load", open, { once: true }); }
	}
}
