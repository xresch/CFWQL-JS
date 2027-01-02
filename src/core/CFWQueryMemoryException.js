/**************************************************************************************************************
 * The exception of the Java project for queries that need too much memory. A browser has no such limit, here it is
 * never thrown.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { RuntimeException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryMemoryException extends RuntimeException {

	/**
	 *
	 */
	static serialVersionUID = 1;

}
