/**************************************************************************************************************
 * A token of the old tokenizer that contains text, see QuoteSensitiveTokenizer.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWToken } from "./CFWToken.js";

export class CFWTokenText extends CFWToken {

	_wasQuoted = false;

	constructor(text) {
		super(text);
	}

	wasQuoted(wasQuoted) {
		if(wasQuoted === undefined) { return this._wasQuoted; }

		this._wasQuoted = wasQuoted;
		return this;
	}


}
