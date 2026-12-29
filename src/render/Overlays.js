import { $ } from "./Libraries.js";
import { RenderUtils } from "./RenderUtils.js";

/**************************************************************************************************************
 * Popovers and modals. The Java project uses Bootstrap 4 for them. This library has its own small version, so
 * that it works on websites with any version of Bootstrap, or without it.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class Overlays {

	static POPOVER_DELAY = 200;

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
}
