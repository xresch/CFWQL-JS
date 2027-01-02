/**************************************************************************************************************
 * The function arrayLookup(): finds an object in a list of objects by the value of a field, and returns one of its values.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionArrayLookup extends CFWQueryFunction {


	static FUNCTION_NAME = "arrayLookup";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionArrayLookup.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionArrayLookup.FUNCTION_NAME+"(object, keyFieldname, keyValue, lookupFieldname)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the value associated with the key, or null if not found.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>array:&nbsp;</b>The array of objects to lookup the value in.</li>"
			  +"<li><b>keyFieldname:&nbsp;</b>The name of the field which should match the keyValue.</li>"
			  +"<li><b>keyValue:&nbsp;</b>The key to lookup.</li>"
			  +"<li><b>lookupFieldname:&nbsp;</b>The name of the field whose value should be returned.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionArrayLookup.FUNCTION_NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	supportsAggregation() {
		return false;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {
		// not supported
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(parameters.size() >= 4) {

			const arrayPart = parameters.get(0);
			const keyFieldname = parameters.get(1).getAsString();
			const keyValue = parameters.get(2).getAsString();
			const lookupFieldname = parameters.get(3).getAsString();

			if( ! arrayPart.isJsonArray()) { return QueryPartValue.newNull(); }

			const array = arrayPart.getAsJsonArray();

			for(const element of array) {

				if( ! element.isJsonObject() ) { continue; }

				const record = element.getAsJsonObject();

				if(record.has(keyFieldname)) {

					const value = QueryPartValue.newFromJsonElement( record.get(keyFieldname) ).getAsString();

					if( ( keyValue == null && value == null )
					||  ( keyValue != null && (keyValue === value) )
					){
						if(record.has(lookupFieldname)) {
							return QueryPartValue.newFromJsonElement( record.get(lookupFieldname) );
						} else {
							return QueryPartValue.newNull();
						}
					}
				}
			}

		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
