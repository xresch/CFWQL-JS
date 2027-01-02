/**************************************************************************************************************
 * Popovers and modals. The Java project uses Bootstrap 4 for them. This library has its own small version, so
 * that it works on websites with any version of Bootstrap, or without it.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { $ } from "./Libraries.js";
import { RenderUtils } from "./RenderUtils.js";

export class Overlays {

	static POPOVER_DELAY = 200;
	static INFO_DURATION = 2500;

	static popover = null;
	static popoverTimer = null;
	static popoverOwner = null;

	/******************************************************************************************************
	 * Shows a popover when the mouse is over the element.
	 * @param createContent function that returns the content as a jQuery object
	 ******************************************************************************************************/
	static addPopover(element, createContent) {
		element.on("mouseenter", () => {
			clearTimeout(Overlays.popoverTimer);
			Overlays.popoverTimer = setTimeout(() => Overlays.showPopover(element, createContent()), Overlays.POPOVER_DELAY);
		});
		element.on("mouseleave", () => Overlays.hidePopover());
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static showPopover(element, content) {
		Overlays.hidePopover();
		if(!document.contains(element[0])) { return; }

		const popover = RenderUtils.createRoot().addClass("cfwq-popover").append(content);
		$(document.body).append(popover);
		Overlays.popover = popover;
		Overlays.popoverOwner = element[0];

		//----------------------------
		// Next to the element, but always inside of the window
		const box = element[0].getBoundingClientRect();
		const size = popover[0].getBoundingClientRect();
		const margin = 6;

		let left = box.right + margin;
		if(left + size.width > window.innerWidth) { left = box.left - size.width - margin; }
		if(left < 0) { left = Math.max(0, Math.min(box.left, window.innerWidth - size.width)); }

		let top = box.top + (box.height - size.height) / 2;
		top = Math.max(margin, Math.min(top, window.innerHeight - size.height - margin));

		popover.css({ left: left+"px", top: top+"px" });
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static hidePopover() {
		clearTimeout(Overlays.popoverTimer);
		if(Overlays.popover !== null) { RenderUtils.clear(Overlays.popover).remove(); }
		Overlays.popover = null;
		Overlays.popoverOwner = null;
	}

	/******************************************************************************************************
	 * Shows a short text at the top of the window, above everything else. It disappears by itself.
	 ******************************************************************************************************/
	static showInfo(text) {
		$(".cfwq-info").remove();
		const info = RenderUtils.createRoot().addClass("cfwq-info").attr("role", "status").text(text);
		$(document.body).append(info);
		setTimeout(() => info.remove(), Overlays.INFO_DURATION);
	}

	/******************************************************************************************************
	 * Shows a window above the page. It is closed with the button, with Escape or with a click next to it.
	 * @param onClose (optional) function that is executed after closing
	 * @return function that closes the window
	 ******************************************************************************************************/
	static showModal(title, content, onClose = null) {
		Overlays.hidePopover();

		const previousFocus = document.activeElement;
		const overlay = RenderUtils.createRoot().addClass("cfwq-modal-overlay");
		const modal = $("<div>").addClass("cfwq-modal").attr({ role: "dialog", "aria-modal": "true", "aria-label": String(title ?? "") });

		const close = () => {
			document.removeEventListener("keydown", onKey, true);
			RenderUtils.clear(overlay).remove();
			Overlays.hidePopover();
			previousFocus?.focus?.();
			onClose?.();
		};

		const onKey = event => {
			// only the window on top, and not if the key closes the suggestions or the time frame picker of the editor
			const isOnTop = $(".cfwq-modal-overlay").last()[0] === overlay[0];
			if(event.key !== "Escape" || !isOnTop || document.querySelector(".CodeMirror-hints, .cfwq-timeframe-open") !== null) { return; }
			event.stopPropagation();
			close();
		};

		const closeButton = RenderUtils.createButton("\u00d7", close).addClass("cfwq-modal-close").attr("aria-label", "Close");
		modal.append($("<div>").addClass("cfwq-modal-header").append($("<h3>").text(String(title ?? "")), closeButton));
		modal.append($("<div>").addClass("cfwq-modal-body").append(content));
		overlay.append(modal);

		overlay.on("mousedown", event => { if(event.target === overlay[0]) { close(); } });
		document.addEventListener("keydown", onKey, true);

		$(document.body).append(overlay);
		closeButton.trigger("focus");

		return close;
	}

	/******************************************************************************************************
	 * Shows something above the lower half of the page, also above a window that is already open. It is closed
	 * with the button, with Escape or with a click outside of it. The focus stays where it is.
	 * @return function that closes it, does nothing if it is already closed
	 ******************************************************************************************************/
	static showLowerHalf(title, content) {

		const previousFocus = document.activeElement;
		const overlay = RenderUtils.createRoot().addClass("cfwq-lower-half").attr({ role: "region", "aria-label": title });

		// the overlay itself, and windows that are opened from it: they are added to the page after it
		const isInside = element => element === overlay[0] || (overlay[0].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

		const close = () => {
			if(!overlay[0].isConnected) { return; }
			window.removeEventListener("mousedown", onMouseDown, true);
			window.removeEventListener("keydown", onKey, true);
			const hasFocus = overlay[0].contains(document.activeElement);
			RenderUtils.clear(overlay).remove();
			Overlays.hidePopover();
			if(hasFocus) { previousFocus?.focus?.(); }
		};

		// not "click": zooming a chart or selecting a text can end outside
		const onMouseDown = event => {
			if(isInside(event.target)) { return; }
			close();
			// a click next to the window below closes only one of them
			if(event.target.matches?.(".cfwq-modal-overlay")) { event.stopPropagation(); }
		};
		const onKey = event => {
			const lastWindow = $(".cfwq-modal-overlay").last()[0];
			if(event.key !== "Escape" || (lastWindow !== undefined && isInside(lastWindow))) { return; }
			event.stopPropagation();
			event.preventDefault();
			close();
		};

		overlay.append(
			  $("<div>").addClass("cfwq-modal-header").append($("<h3>").text(title), RenderUtils.createButton("\u00d7", close).addClass("cfwq-modal-close").attr("aria-label", "Close"))
			, $("<div>").addClass("cfwq-modal-body").append(content));
		$(document.body).append(overlay);

		// on the window, to be called before all other handlers
		window.addEventListener("mousedown", onMouseDown, true);
		window.addEventListener("keydown", onKey, true);
		return close;
	}
}
