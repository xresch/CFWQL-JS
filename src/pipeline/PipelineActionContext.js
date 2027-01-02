/**************************************************************************************************************
 * Properties that are shared between the actions of a Pipeline.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { Properties } from "../runtime/java/JavaCollections.js";

export class PipelineActionContext {

	properties = new Properties();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor() {

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	addProp(key, value) {
		this.properties.put(key, value);
		return this;
	}
}
