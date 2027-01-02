/**************************************************************************************************************
 * The examples of the tab "Debugging" that show messages on purpose, with the types of the messages in their
 * order. All other examples of the page must not show any message.
 *
 * Is used by test/js/examples.test.js and scripts/test-browser-examples.mjs.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
const MESSAGES = {
	  "Error: Typing Mistake": ["ERROR"]
	, "message(): Show Values": ["INFO", "SUCCESS", "INFO", "SUCCESS"]
	, "message: Show Problems in the Data": ["WARNING", "ERROR"]
};

/** Returns the types of the messages that an example has to show. */
export function getExpectedMessages(tab, example) {
	return (tab === "Debugging") ? MESSAGES[example] ?? [] : [];
}
