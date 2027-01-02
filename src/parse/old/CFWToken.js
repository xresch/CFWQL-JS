/**************************************************************************************************************
 * Base class for the tokens of the old tokenizer, see QuoteSensitiveTokenizer.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWToken {

	token = null;

	constructor(text) {
		this.token = text;
	}

	getText() {
		return this.token;
	}

}
