import { JsonArray } from "../runtime/gson/Gson.js";
import { ArrayList, LinkedHashSet } from "../runtime/java/JavaCollections.js";
import { JavaEnum } from "../runtime/java/JavaEnum.js";
import { JavaUtils } from "../runtime/java/JavaUtils.js";

/**************************************************************************************************************
 * This class is used to manage fieldnames during query execution.
 *
 * Here is how the fieldnames are managed during the query execution:
 * <br><br>
 * 1. CFWQueryCommandSource has a local instance of this class, adding all the fieldnames it detects. <br>
 * 2. Commands modifying fields(rename, keep, remove ...) are modifying the local list of the query.
 *    These changes will also be propagated by CFWQueryCommandSource to this class. <br>
 * 3. CFWQueryCommandSource will wait until the next source or last command is finished and pushes the
 *    local fields to this class. <br>
 * @author Reto Scheiwiller, (c) Copyright 2022
 * @license MIT-License
 *
 **************************************************************************************************************/

/***********************************************************************************************
 *
 ***********************************************************************************************/
export class ModificationType extends JavaEnum {
	static ADD = new ModificationType("ADD", 0);
	static ADDALL = new ModificationType("ADDALL", 1);
	static RENAME = new ModificationType("RENAME", 2);
	static REMOVE = new ModificationType("REMOVE", 3);
	static CLEAR = new ModificationType("CLEAR", 4);
}

/***********************************************************************************************
 *
 ***********************************************************************************************/
export class FieldModification {

	type = null;
	fieldname = null;
	fieldnames = null;
	newName = null;

	constructor(modification, fieldname, newName, fieldnames = null) {
		this.type 			= modification;
		this.fieldname		= fieldname;
		this.newName 		= newName;
		this.fieldnames		= fieldnames;
	}

}

export class CFWQueryFieldnameManager {

	// fieldnames as detected by the query
	sourceFieldnames = new LinkedHashSet();

	modifications = new ArrayList();


	/***********************************************************************************************
	 * Apply all modifications and return resulting list
	 ***********************************************************************************************/
	getFinalFieldList() {

		const finalNames = new LinkedHashSet();

		finalNames.addAll(this.sourceFieldnames);

		for(const currentMod of this.modifications) {

			switch(currentMod.type) {

				case ModificationType.ADD:		finalNames.add(currentMod.fieldname);
								break;

				case ModificationType.ADDALL:	for(const name of currentMod.fieldnames) {
									finalNames.add(name);
								}
								break;

				case ModificationType.CLEAR: 	finalNames.clear();
								break;

				case ModificationType.RENAME:	finalNames.remove(currentMod.fieldname);
								finalNames.add(currentMod.newName);
								break;

				case ModificationType.REMOVE:	finalNames.remove(currentMod.fieldname);

								break;
				default:
								break;

			}
		}

		return finalNames;
	}

	/***********************************************************************************************
	 * Gets the final List as a Json Array
	 ***********************************************************************************************/
	getFinalFieldListAsJsonArray() {
		const jsonArray = new JsonArray();

		for(const fieldname of this.getFinalFieldList()) {
			jsonArray.add(fieldname);
		}

		return jsonArray;
	}
	/***********************************************************************************************
	 * INTERNAL USE ONLY!
	 * Method is called by CFWQueryCommandSource to add names.
	 *
	 ***********************************************************************************************/
	addSourceFieldnames(names) {
		for(const name of names) {
			this.sourceFieldnames.add(name);
		}
		return this;
	}

	/***********************************************************************************************
	 * Removes all fields and adds the selected ones
	 ***********************************************************************************************/
	keep(...fieldnames) {

		this.clear();

		for(const current of fieldnames) {
			this.add(current);
		}

		return this;
	}

	/***********************************************************************************************
	 * add the fieldname
	 ***********************************************************************************************/
	add(fieldname) {

		this.modifications.add(new FieldModification(ModificationType.ADD, fieldname, null) );
		return this;
	}

	/***********************************************************************************************
	 * Add all fieldnames, except for fieldnames that start with an underscore.
	 ***********************************************************************************************/
	addall(names) {

		if(this.modifications.size() > 0) {
			const previous = this.modifications.get(this.modifications.size()-1);

			if(previous.type === ModificationType.ADDALL && JavaUtils.equals(previous.fieldnames, names)) {
				// save memory by doing nothing
				return this;
			}

		}

		this.modifications.add(new FieldModification(ModificationType.ADDALL, null, null, names) );

		return this;
	}

	/***********************************************************************************************
	 * remove the fieldname
	 ***********************************************************************************************/
	remove(fieldname) {

		this.modifications.add( new FieldModification(ModificationType.REMOVE, fieldname, null) );
		return this;
	}

	/***********************************************************************************************
	 * Rename the field
	 ***********************************************************************************************/
	rename(fieldname, newName) {

		this.modifications.add( new FieldModification(ModificationType.RENAME, fieldname, newName) );
		return this;
	}

	/***********************************************************************************************
	 * Remove all fieldnames
	 ***********************************************************************************************/
	clear() {

		this.modifications.add( new FieldModification(ModificationType.CLEAR, null, null) );
		return this;
	}

	/***********************************************************************************************
	 * Adds modifications that have been made earlier or by another manager
	 ***********************************************************************************************/
	addModifications(modifications) {
		this.modifications.addAll(modifications);
		return this;
	}

	/***********************************************************************************************
	 * Undo the given modifications
	 ***********************************************************************************************/
	removeModifications(modifications) {
		if(modifications.length > 0) {
			this.modifications = new ArrayList([...this.modifications].filter(current => !modifications.includes(current)));
		}
		return this;
	}

}
