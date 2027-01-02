/**************************************************************************************************************
 * QueryPart that will hold the function expressions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { QueryPart } from "./QueryPart.js";
import { QueryPartArray } from "./QueryPartArray.js";
import { QueryPartGroup } from "./QueryPartGroup.js";
import { QueryPartValue } from "./QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, LinkedHashMap } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";
import { StringBuilder } from "../runtime/java/JavaUtils.js";

export class QueryPartFunction extends QueryPart {

	static logger = CFWLog.getLogger(QueryPartFunction.name);

	context = null;
	functionParameters = new ArrayList();
	functionName = null;
	internalfunctionInstance = null;

	// instance id and instance
	managedInstances = new LinkedHashMap();


	/******************************************************************************************************
	 * Creates a clone of the QueryPart.
	 *
	 ******************************************************************************************************/
	clone() {

		const clonedFunctionParams = new ArrayList();
		for(const part of this.functionParameters) {
			clonedFunctionParams.add(part.clone());
		}


		let clone;
		try {
			clone = new QueryPartFunction(this.context, this.functionName, clonedFunctionParams);
			clone.parent = this.parent;
			return clone;
		}catch(e) {
			if(e instanceof ParseException) {
				// Let's assume this will never happen... ever!!!
				// Assumption based on the fact that function was already successfully parsed.
				new CFWLog(QueryPartFunction.logger).severe("Error cloning function: "+e.message, e);
			}else {
				throw e;
			}
		}

		return null;
	}


	/******************************************************************************************************
	 *
	 * @param functionParams a QueryPartGroup or an ArrayList of QueryParts
	 * @throws ParseException if function is unknown
	 ******************************************************************************************************/
	constructor(context, functionName, functionParams) {
		super();

		if(functionParams instanceof QueryPartGroup) {
			functionParams = functionParams.getQueryPartsArray();
		}

		this.context=context;
		this.functionName = functionName;
		this.internalfunctionInstance = this.getFunctionInstance();

		if(this.internalfunctionInstance.validateQueryParts(functionParams, context.checkPermissions())) {

			for(const part of functionParams) {
				if(part instanceof QueryPartArray) {
					const array = part;
					if(!array.isEmbracedArray()) {
						this.functionParameters.addAll( (part).getAsParts() );
					}else {
						this.functionParameters.add(array);
					}
				}else {
					this.add(part);
				}
			}
		}
	}


	/******************************************************************************************************
	 * Returns the number of elements in the group.
	 * @throws ParseException
	 *
	 ******************************************************************************************************/
	createManagedInstance() {

		const instance = CFW.Registry.Query.createFunctionInstance(this.context, this.functionName);
		if(instance == null) {
			this.context.addMessage(MessageType.ERROR, "There is no such method with the name '"+this.functionName+"'");
		}

		instance.setParentCommand(this.parent);

		const instanceID = CFW.Random.stringAlphaNum(32);
		this.managedInstances.put(instanceID, instance);
		return instanceID;
	}

	/******************************************************************************************************
	 * Returns the number of elements in the group.
	 * @throws ParseException
	 *
	 ******************************************************************************************************/
	getFunctionInstance() {

		const instance = CFW.Registry.Query.createFunctionInstance(this.context, this.functionName);
		if(instance == null) {
			throw new ParseException("There is no such method with the name '"+this.functionName+"'", -1);
		}

		return instance;
	}

	/******************************************************************************************************
	 * Returns the number of elements in the group.
	 *
	 ******************************************************************************************************/
	getDefaultLabel() {

		const builder = new StringBuilder(this.functionName);

		builder.append("(");
			for(let i=0; i < this.functionParameters.size(); i++) {
				builder.append(this.functionParameters.get(i).determineValue(null).getAsString());

				if(i < this.functionParameters.size()-1) {
					builder.append(",");
				}
			}
		builder.append(")");
		return builder.toString();
	}
	/******************************************************************************************************
	 * Returns the number of elements in the group.
	 *
	 ******************************************************************************************************/
	paramCount() {
		return this.functionParameters.size();
	}

	/******************************************************************************************************
	 * Adds a query part. If the query part is a QueryPartArray, the parts in that array are merged into
	 * this array.
	 *
	 ******************************************************************************************************/
	add(part) {

		this.functionParameters.add(part);

		return this;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	prepareParameters(object, receiveStringParamsLiteral) {
		const parameterValues = new ArrayList();

		//----------------------------
		// Iterate Function Parameters
		for(let param of this.functionParameters) {

			//----------------------------
			// Use Literal Values
			if(receiveStringParamsLiteral
			&& param instanceof QueryPartValue) {
				parameterValues.add(param.determineValue(object));
				continue;
			}

			//----------------------------
			// Substitute Fieldnames with Values
			if(param instanceof QueryPartValue) {
				param = (param).convertFieldnameToFieldvalue(object);
			}

			//----------------------------
			// All other
			parameterValues.add(param.determineValue(object));

		}

		return parameterValues;
	}

	/******************************************************************************************************
	 * Returns the function for the given instance id as created with createManagedInstance().
	 * If the parameter is already a function, it is returned as is.
	 *
	 ******************************************************************************************************/
	getManagedInstance(instance) {
		return (typeof instance === "string") ? this.managedInstances.get(instance) : instance;
	}

	/******************************************************************************************************
	 * Aggregates the values of the object with the given function.
	 *
	 * @param instance the instance id or the instance of the function
	 ******************************************************************************************************/
	aggregateFunctionInstance(instance, object) {
		const functionInstance = this.getManagedInstance(instance);

		//------------------------------------
		//Evaluate params to QueryPartValue
		const parameterValues = this.prepareParameters(object, functionInstance.receiveStringParamsLiteral());

		//------------------------------------
		//execute Function
		functionInstance.aggregate(object, parameterValues);
	}

	/******************************************************************************************************
	 * Executes the given function and returns the result.
	 *
	 * @param instance the instance id or the instance of the function
	 ******************************************************************************************************/
	executeFunctionInstance(instance, object) {
		const functionInstance = this.getManagedInstance(instance);

		let parameterValues = new ArrayList();

		if(functionInstance.doPreEvaluate()) {
			parameterValues = this.prepareParameters(object, functionInstance.receiveStringParamsLiteral() );
		}

		//------------------------------------
		//execute Function
		return functionInstance.execute(object, parameterValues, this.functionParameters);
	}

	/******************************************************************************************************
	 * Returns the values as QueryPartValue of type JSON containing a JsonArray
	 *
	 ******************************************************************************************************/
	determineValue(object) {

		this.internalfunctionInstance.setParentCommand(this.parent);

		return this.executeFunctionInstance(this.internalfunctionInstance, object);

	}


	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getParameters() {
		return this.functionParameters;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getFunctionName() {
		return this.functionName;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createDebugObject(object) {

		const debugObject = new JsonObject();

		debugObject.addProperty(QueryPart.FIELD_PARTTYPE, "Function");

		let i = 0;
		for(const part of this.functionParameters) {
			if(part != null) {
				debugObject.add("Parameter["+i+"]", part.createDebugObject(object));
			}else {
				debugObject.add("Parameter["+i+"]", null);
			}
			i++;
		}

		return debugObject;
	}


	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setParentCommand(parent) {

		this.parent = parent;

		for(const part of this.functionParameters) {
			if(part != null) { part.setParentCommand(parent); }
		}

	}


}
