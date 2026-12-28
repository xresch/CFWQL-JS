/**************************************************************************************************************
 * Port of the Java class CFWToken of the Core Framework.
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
