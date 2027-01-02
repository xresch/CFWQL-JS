/**************************************************************************************************************
 * The messages that are shown to the user, and their types.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JavaEnum } from "../java/JavaEnum.js";
import { CFWContextRequest } from "./CFWContextRequest.js";

/**************************************************************************************************************
 * The types a message can have.
 **************************************************************************************************************/
export class MessageType extends JavaEnum {

	static INFO = new MessageType("INFO", 0);
	static SUCCESS = new MessageType("SUCCESS", 1);
	static WARNING = new MessageType("WARNING", 2);
	static ERROR = new MessageType("ERROR", 3);

	/** Returns true if there is a type with exactly this name. */
	static hasMessageType(value) {
		return MessageType.values().some(type => type.name() === value);
	}
}

/**************************************************************************************************************
 * Adds messages to the result of the query that is currently executed.
 **************************************************************************************************************/
export class CFWMessages {
	static addMessage(type, message) { CFWContextRequest.addAlertMessage(type, message); }
	static addInfoMessage(message) { CFWMessages.addMessage(MessageType.INFO, message); }
	static addSuccessMessage(message) { CFWMessages.addMessage(MessageType.SUCCESS, message); }
	static addWarningMessage(message) { CFWMessages.addMessage(MessageType.WARNING, message); }
	static addErrorMessage(message) { CFWMessages.addMessage(MessageType.ERROR, message); }
}
