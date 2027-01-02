/**************************************************************************************************************
 * Base class for everything that is an enum in the Java project.
 *
 * Values are declared as static fields:
 *   class Color extends JavaEnum {
 *       static RED = new Color("RED", 0);
 *   }
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { IllegalArgumentException } from "./JavaExceptions.js";

// all values by enum class, in the order of their declaration
const VALUES_BY_CLASS = new Map();

/**************************************************************************************************************
 * Finds the class that directly extends JavaEnum. Needed because enum values can be instances of a subclass
 * when they override methods.
 **************************************************************************************************************/
function findEnumClass(someClass) {
	while(someClass != null && Object.getPrototypeOf(someClass) !== JavaEnum) {
		someClass = Object.getPrototypeOf(someClass);
	}
	return someClass;
}

export class JavaEnum {

	_enumName = null;
	_ordinal = 0;

	constructor(name, ordinal) {
		this._enumName = name;
		this._ordinal = ordinal;

		const enumClass = findEnumClass(new.target);
		if(!VALUES_BY_CLASS.has(enumClass)) { VALUES_BY_CLASS.set(enumClass, []); }
		VALUES_BY_CLASS.get(enumClass).push(this);
	}

	/******************************************************************************************************
	 * Returns all the values of the enum as an array.
	 ******************************************************************************************************/
	static values() {
		return [...(VALUES_BY_CLASS.get(findEnumClass(this)) ?? [])];
	}

	/******************************************************************************************************
	 * Returns the value with the given name, throws an exception if there is no such value.
	 ******************************************************************************************************/
	static valueOf(name) {
		const enumClass = findEnumClass(this);
		for(const value of VALUES_BY_CLASS.get(enumClass) ?? []) {
			if(value._enumName === name) { return value; }
		}
		throw new IllegalArgumentException("No enum constant "+enumClass.name+"."+name);
	}

	name() { return this._enumName; }
	ordinal() { return this._ordinal; }
	toString() { return this._enumName; }
	equals(other) { return this === other; }
	compareTo(other) { return this._ordinal - other._ordinal; }
}
