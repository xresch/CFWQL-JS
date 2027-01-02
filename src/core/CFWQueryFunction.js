/**************************************************************************************************************
 * Base class of all functions. A function defines its name and its tags as constants:
 *
 *   static FUNCTION_NAME = "abs";
 *   static TAGS = ["math"];
 *
 * Methods that are the same for most functions are implemented here, override them if a function differs.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { FeatureQuery } from "./FeatureQuery.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunction {

	context = null;
	parent = null;

	constructor(context) {
		this.context = context;
	}

	/***********************************************************************************************
	 * Return the unique name of the function.
	 * By default, this is the constant FUNCTION_NAME of the class.
	 ***********************************************************************************************/
	uniqueName() {
		return this.constructor.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 * Return the tags, the manual uses them to group the functions.
	 * By default, this is the constant TAGS of the class.
	 ***********************************************************************************************/
	getTags() {
		return new TreeSet(this.constructor.TAGS);
	}

	/***********************************************************************************************
	 * Return a short description that can be shown in content assist and will be used as intro text
	 * in the manual. Do not use newlines in this description.
	 ***********************************************************************************************/
	descriptionShort() { throw new Error("CFWQueryFunction.descriptionShort() has to be implemented."); }

	/***********************************************************************************************
	 * Return the syntax as a single line. This will be shown in the manual and in content assist.
	 * Will be added in the manual under the header " <h2>Syntax</h2>" as a "<pre><code>" element.
	 ***********************************************************************************************/
	descriptionSyntax() { throw new Error("CFWQueryFunction.descriptionSyntax() has to be implemented."); }

	/***********************************************************************************************
	 * Describe the parameters of this function.
	 * If you add headers to your description it is recommended to use <h3> or lower headers.
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() { throw new Error("CFWQueryFunction.descriptionSyntaxDetailsHTML() has to be implemented."); }

	/***********************************************************************************************
	 * Return the description for the manual page.
	 * This description will be shown on the manual under the header " <h2>Usage</h2>".
	 * If you add headers to your description it is recommended to use <h3> or lower headers.
	 * By default, this is the file "function_{name}.html" of the manual.
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+this.uniqueName()+".html");
	}

	/*************************************************************************
	 * Return true if this function supports aggregation. Override aggregate()
	 * as well in this case.
	 *************************************************************************/
	supportsAggregation() {
		return false;
	}

	/*************************************************************************
	 * Implement the aggregation.
	 * Return the result with the method execute().
	 *
	 *************************************************************************/
	aggregate(object, parameters) {
		// not supported by default
	}


	/*************************************************************************
	 * Override this method to validate if only QueryParts of a certain type
	 * are passed to this method.
	 * For example only allowing literal string values.
	 * This method is responsible to throw a ParseException in case something
	 * is not right.
	 *
	 * @param partsArray the queryParts passed to this function
	 * @param doCheckPermissions toggle if permissions should be checked if
	 * the user has the required permissions to execute the function with the
	 * given parameters.
	 *************************************************************************/
	validateQueryParts(partsArray, doCheckPermissions) {
		return true;
	}

	/*************************************************************************
	 * Override this method and return true to not replace strings matching
	 * field names with the values of the field.
	 * This is needed in case you want to not receive the field value, but
	 * the field names.
	 *************************************************************************/
	receiveStringParamsLiteral() {
		return false;
	}

	/*************************************************************************
	 * Override this method and return false to not pre-evaluate the Query
	 * parameters, but receive the parameters as QueryParts instead.
	 * This is needed in case of conditional executions like with the if()
	 * or case() function.
	 *************************************************************************/
	doPreEvaluate() {
		return true;
	}
	/***********************************************************************************************
	 * Execute the function and return the result as a QueryPartValue.
	 * If the implementation of this class stores any internal values(e.g. for aggregation), the call
	 * to this function has to reset all internally stored values. Else the resulting values might
	 * be incorrect.
	 *
	 * @param object every object that is passed through the pipeline
	 * @param parameters the already evaluated QueryParts as QueryPartValues. To receive strings that
	 *                   match fieldnames as literal fieldnames, override the method receiveStringParamsLiteral()
	 *                   and return true;
	 * @param unevalParams the unevaluated parameters as QueryParts
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) { throw new Error("CFWQueryFunction.execute() has to be implemented."); }


	/***********************************************************************************************
	 * Can be overridden to add additional information to the autocomplete result.
	 * Do nothing if not needed.
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// nothing to add by default
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getContext() {
		return this.context;
	}

	/***********************************************************************************************
	 * Returns the parent command of this function.
	 ***********************************************************************************************/
	getParentCommand() {
		return this.parent;
	}

	/***********************************************************************************************
	 * INTERNAL USE
	 * Set the command which is the parent of the function.
	 ***********************************************************************************************/
	setParentCommand(parent) {
		this.parent = parent;
	}


}
