/**************************************************************************************************************
 * Base class for everything that can be parsed by an old tokenizer of the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
export class Parseable {

	parse(context) { throw new Error("Parseable.parse() has to be implemented."); }

}
