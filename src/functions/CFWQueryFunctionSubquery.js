/**************************************************************************************************************
 * The function subquery(): executes another query and returns its result.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryExecutor } from "../core/CFWQueryExecutor.js";
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonArray } from "../runtime/gson/Gson.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionSubquery extends CFWQueryFunction {

	static FUNCTION_NAME = "subquery";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionSubquery.FUNCTION_NAME;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		return tags;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionSubquery.FUNCTION_NAME+"(queryString, doUnpack, doSimplify)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Executes a query and returns it's result.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
				"<ul>"
					+"<li><b>queryString:&nbsp;</b>The query to execute.</li>"
					+"<li><b>doUnpack:&nbsp;</b>(Optional)If true and only one result is returned, unpack the result out of the array.(Default:true)</li>"
					+"<li><b>doSimplify:&nbsp;</b>(Optional)If true and only one result is returned, and the result only contains a single value, return only the value.(Default:true)</li>"
				+ "</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionSubquery.FUNCTION_NAME+".html");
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
		// Check has Parameter
		if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}

		//----------------------------------
		// Get Query String
		const queryStringValue = parameters.get(0);
		if(!queryStringValue.isString()) {
			return QueryPartValue.newNull();
		}

		//----------------------------------
		// Get doUnpack
		let doUnpack = true;
		if(parameters.size() >= 2) {
			const simplifyValue = parameters.get(1);
			if(simplifyValue.isBoolOrBoolString()) {
				doUnpack = simplifyValue.getAsBoolean();
			}
		}

		//----------------------------------
		// Get simplify
		let doSimplify = true;
		if(parameters.size() >= 3) {
			const simplifyValue = parameters.get(2);
			if(simplifyValue.isBoolOrBoolString()) {
				doSimplify = simplifyValue.getAsBoolean();
			}
		}

		//----------------------------------
		// Execute Subquery
		const queryString = queryStringValue.getAsString();
		const executor = new CFWQueryExecutor();

		const subqueryContext = this.getContext().createClone(false);

		const resultList = executor.parseAndExecuteAll(subqueryContext, queryString, null, null);

		//----------------------------------
		// Convert Results
		const allResults = new JsonArray();
		for(let i = 0; i < resultList.size(); i++) {
			allResults.addAll(resultList.get(i).getRecordsAsJsonArray());
		}

		if(allResults.size() === 0) {
			return QueryPartValue.newNull();
		}

		if(allResults.size() === 1 && (doUnpack | doSimplify) ) {
			const element = allResults.get(0);
			if(element.isJsonObject()) {
				const singleObject = element.getAsJsonObject();
				if(doSimplify && singleObject.size() === 1) {
					const value = singleObject.entrySet().iterator().next().getValue();
					return QueryPartValue.newFromJsonElement(value);
				}else if (doUnpack) {
					return QueryPartValue.newFromJsonElement(singleObject);
				}
			}

		}


		return QueryPartValue.newFromJsonElement(allResults);

	}

}
