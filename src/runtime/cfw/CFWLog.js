/**************************************************************************************************************
 * Counterpart of the class CFWLog of the Java project.
 *
 * severe() adds an ERROR message to the result and warn() adds a WARNING, as in the original. There is no log
 * file in a browser. Set CFWLog.isConsoleEnabled = true to see everything in the console, including the
 * exceptions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWMessages } from "./CFWMessages.js";

export class CFWLog {

	static isConsoleEnabled = false;

	isSilent = false;

	constructor(logger) { this.logger = logger; }

	static getLogger(name) { return new CFWLog(name); }

	/** Do not show the message to the user. */
	silent(isSilent) {
		this.isSilent = isSilent;
		return this;
	}

	severe(message, throwable = null) {
		if(!this.isSilent) { CFWMessages.addErrorMessage(message); }
		this.toConsole("error", message, throwable);
	}

	warn(message, throwable = null) {
		if(!this.isSilent) { CFWMessages.addWarningMessage(message); }
		this.toConsole("warn", message, throwable);
	}

	info(message) { this.toConsole("info", message); }
	debug(message) { this.toConsole("debug", message); }
	finer(message) { this.toConsole("debug", message); }

	toConsole(level, message, throwable = null) {
		if(!CFWLog.isConsoleEnabled) { return; }
		if(throwable != null) { console[level](message, throwable); }
		else { console[level](message); }
	}
}
