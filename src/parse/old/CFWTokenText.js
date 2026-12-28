import { CFWToken } from "./CFWToken.js";

/**************************************************************************************************************
 * Port of the Java class CFWTokenText of the Core Framework.
 *
 * @license MIT-License
 **************************************************************************************************************/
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
