/**************************************************************************************************************
 * Wrapper class to enhance GSON JsonObject with additional methods.
 * The Java original also uses SoftReference to avoid Memory Leaks caused by too big queries. There is no such
 * thing in Javascript, therefore this class holds a normal reference.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { QueryPart } from "../parse/QueryPart.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { Properties } from "../runtime/java/JavaCollections.js";
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class EnhancedJsonObject {

	internal = null;

	// custom properties to add metadata etc.. to a record
	// only initialized if used
	metadata = null;

	constructor(object = new JsonObject()) {
		this.internal = object;
	}

	/*************************************************************************************************
	 * Returns the wrapped GSON JsonObject.
	 *
	 *************************************************************************************************/
	getWrappedObject() {
		return this.internal;
	}

	/*************************************************************************************************
	 * Change the object wrapped by this Enhanced object.
	 * Will do nothing if input is null
	 *
	 *************************************************************************************************/
	setWrappedObject(newObject) {
		if(newObject == null) { return; }
		this.internal = newObject;
	}


	/*************************************************************************************************
	 *
	 *************************************************************************************************/
	removeMultiple(...fieldnames) {
		const object = this.getWrappedObject();

		for(const fieldname of fieldnames) {
			object.remove(fieldname);
		}
	}

	/*************************************************************************************************
	 *
	 *************************************************************************************************/
	createGroupIDString(groupByFieldnames) {
		let groupID = "";

		for(const fieldname of groupByFieldnames) {
			const element = this.get(fieldname);
			if( CFW.JSON.isNull(element) ) {
				groupID += "-cfwNullPlaceholder";
			}else {
				groupID += this.get(fieldname).toString();
			}
		}
		return groupID;
	}

	/*************************************************************************************************
	 * Convenience method to add all fields of another object to this object.
	 * will override existing values with the same fieldname.
	 *
	 * @param object an EnhancedJsonObject or a JsonObject
	 *************************************************************************************************/
	addAll(object) {
		for(const entry of object.entrySet()) {
			this.add(entry.getKey(), entry.getValue());
		}
	}


	/*************************************************************************************************
	 * Returns the value of the specified member converted to a string.
	 *
	 * @param memberName name of the member that is being requested.
	 * @return a string or empty string, never null
	 *************************************************************************************************/
	convertToString(memberName) {

		const member = this.getWrappedObject().get(memberName);

		if(member == null || member.isJsonNull()) return "";

		if(member.isJsonPrimitive()) {
			const primitive = member.getAsJsonPrimitive();

			if(primitive.isString()) 	return primitive.getAsString();
			if(primitive.isBoolean()) 	return ""+primitive.getAsBoolean();
			if(primitive.isNumber()) 	return ""+primitive.getAsBigDecimal();

		}

		return member.toString();
	}


	//#####################################################################################################################
	//#####################################################################################################################
	// WRAPPED METHODS
	//#####################################################################################################################
	//#####################################################################################################################

	/*************************************************************************************************
	 * Creates a deep copy of this element and all its children
	 *************************************************************************************************/
	deepCopy() {
		return this.getWrappedObject().deepCopy();
	}

	/*************************************************************************************************
	 * Creates a deep copy of this element and all its children
	 *************************************************************************************************/
	clone() {
		const clone = new EnhancedJsonObject( this.getWrappedObject().deepCopy() );

		if(this.metadata != null) {
			for(const entry of this.metadata.entrySet()) {
				clone.addMetadata(entry.getKey().toString(), entry.getValue());
			}
		}

		return clone;
	}

	/*************************************************************************************************
	 * Adds a member, which is a name-value pair, to self. The name must be a String, but the value
	 * can be an arbitrary JsonElement, thereby allowing you to build a full tree of JsonElements
	 * rooted at this node.
	 *
	 * @param property name of the member.
	 * @param value the member object.
	 *************************************************************************************************/
	add(property, value) {
		this.getWrappedObject().add(property, value);
	}

	/*************************************************************************************************
	 * Removes the {@code property} from this {@link JsonObject}.
	 *
	 * @param property name of the member that should be removed.
	 * @return the {@link JsonElement} object that is being removed.
	 * @since 1.3
	 *************************************************************************************************/
	remove(property) {
	  return this.getWrappedObject().remove(property);
	}

	/*************************************************************************************************
	 * Convenience method to add a primitive member. The specified value is converted to a
	 * JsonPrimitive. If the value is a QueryPart, the value of the part is added.
	 *
	 * @param property name of the member.
	 * @param value the QueryPart, string, number or boolean associated with the member.
	 *************************************************************************************************/
	addProperty(property, value) {
		if(value instanceof QueryPart) {
			value.determineValue(null).addToJsonObject(property, this.getWrappedObject());
		}else {
			this.getWrappedObject().addProperty(property, value);
		}
	}

	/*************************************************************************************************
	 * Used to add a metadata to a record.
	 * Metadata is only used by code and will not be added to any object data.
	 *
	 * @param name name of the metadata.
	 * @param value the value of the metadata
	 *************************************************************************************************/
	addMetadata(name, value) {
		if(this.metadata == null) { this.metadata = new Properties(); }

		this.metadata.put(name, value);
	}

	/*************************************************************************************************
	 * Used to add a metadata to a record.
	 * Metadata is only used by code and will not be added to any object data.
	 *
	 * @param name name of the metadata.
	 * @return the object or null
	 *************************************************************************************************/
	getMetadata(name) {
		if(this.metadata == null) { return null; }

		return this.metadata.get(name);
	}


	/*************************************************************************************************
	 * Returns a set of members of this object. The set is ordered, and the order is in which the
	 * elements were added.
	 *
	 * @return a set of members of this object.
	 *************************************************************************************************/
	entrySet() {
	  return this.getWrappedObject().entrySet();
	}

	/*************************************************************************************************
	 * Returns a set of members key values.
	 *
	 * @return a set of member keys as Strings
	 * @since 2.8.1
	 *************************************************************************************************/
	keySet() {
	  return this.getWrappedObject().keySet();
	}

	/*************************************************************************************************
	 * Returns the number of key/value pairs in the object.
	 *
	 * @return the number of key/value pairs in the object.
	 *************************************************************************************************/
	size() {
	  return this.getWrappedObject().size();
	}

	/*************************************************************************************************
	 * Convenience method to check if a member with the specified name is present in this object.
	 *
	 * @param memberName name of the member that is being checked for presence.
	 * @return true if there is a member with the specified name, false otherwise.
	 *************************************************************************************************/
	has(memberName) {
	  return this.getWrappedObject().has(memberName);
	}

	/*************************************************************************************************
	 * Returns the member with the specified name.
	 *
	 * @param memberName name of the member that is being requested.
	 * @return the member matching the name. Null if no such member exists.
	 *************************************************************************************************/
	get(memberName) {
	  return this.getWrappedObject().get(memberName);
	}

	/*************************************************************************************************
	 * Convenience method to get the specified member as a JsonPrimitive element.
	 *
	 * @param memberName name of the member being requested.
	 * @return the JsonPrimitive corresponding to the specified member.
	 *************************************************************************************************/
	getAsJsonPrimitive(memberName) {
	  return this.getWrappedObject().getAsJsonPrimitive(memberName);
	}

	/*************************************************************************************************
	 * Convenience method to get the specified member as a JsonArray.
	 *
	 * @param memberName name of the member being requested.
	 * @return the JsonArray corresponding to the specified member.
	 *************************************************************************************************/
	getAsJsonArray(memberName) {
	  return this.getWrappedObject().getAsJsonArray(memberName);
	}

	/*************************************************************************************************
	 * Convenience method to get the specified member as a JsonObject.
	 *
	 * @param memberName name of the member being requested.
	 * @return the JsonObject corresponding to the specified member.
	 *************************************************************************************************/
	getAsJsonObject(memberName) {
		return this.getWrappedObject().getAsJsonObject(memberName);
	}


	/*************************************************************************************************
	 *
	 *************************************************************************************************/
	equals(o) {
	  return JavaUtils.equals(this.getWrappedObject(), o);
	}

	/*************************************************************************************************
	 *
	 *************************************************************************************************/
	hashCode() {
	  return JavaUtils.hashCode(this.getWrappedObject());
	}
}
