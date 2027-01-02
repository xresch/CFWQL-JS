/**************************************************************************************************************
 * Executes generator functions. There are no threads in a browser, therefore a query uses "yield" at every place
 * where it can be interrupted:
 *
 *   yield;						the query is running for a while, the page can be updated and react to the user
 *   yield isAsync => ...;		something to wait for: returns a promise if isAsync is true, otherwise it has to
 *								be finished when the function returns
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWContextRequest } from "../runtime/cfw/CFWContextRequest.js";

export class Steps {

	/** After this time a query lets the page do something else. Short enough that nobody notices it. */
	static MAX_MILLIS = 30;

	/******************************************************************************************************
	 * Executes everything at once and returns the result. The page does not react until it is finished.
	 ******************************************************************************************************/
	static execute(steps, context = CFWContextRequest.current) {
		return CFWContextRequest.runWith(context, () => {
			let step = steps.next();
			while(!step.done) {
				step.value?.(false);
				step = steps.next();
			}
			return step.value;
		});
	}

	/******************************************************************************************************
	 * Same as execute(), but returns a promise and the page still reacts. Other queries can be executed in the
	 * meantime, so the context is only active while this query is running.
	 ******************************************************************************************************/
	static async executeAsync(steps, context) {
		while(true) {
			const step = CFWContextRequest.runWith(context, () => {
				context.pauseAtMillis = Date.now() + Steps.MAX_MILLIS;
				return steps.next();
			});
			if(step.done) { return step.value; }
			await (step.value === undefined ? Steps.pause() : CFWContextRequest.runWith(context, () => step.value(true)));
		}
	}

	/******************************************************************************************************
	 * For methods that can be generator functions, but do not have to: pass what they have returned.
	 ******************************************************************************************************/
	static *from(returned) {
		if(typeof returned?.next === "function") { yield* returned; }
	}

	/******************************************************************************************************
	 * Returns true if the query should use "yield". Never the case with execute().
	 ******************************************************************************************************/
	static isPauseNeeded() { return Date.now() >= CFWContextRequest.current.pauseAtMillis; }

	/******************************************************************************************************
	 * Lets the browser do everything that is waiting. A timer would be delayed by a second or more if the page
	 * is in the background, therefore it is only used if there is nothing else.
	 ******************************************************************************************************/
	static pause() {
		return new Promise(resolve => {
			if(globalThis.MessageChannel === undefined) { setTimeout(resolve, 0); return; }
			const { port1, port2 } = new globalThis.MessageChannel();
			port1.onmessage = () => { port1.close(); resolve(); };
			port2.postMessage(null);
		});
	}
}
