import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, Arrays, LinkedBlockingQueue } from "../runtime/java/JavaCollections.js";
import { StringBuilder } from "../runtime/java/JavaUtils.js";
import { Steps } from "./Steps.js";

/**************************************************************************************************************
 * A Pipeline executes a list of actions, whereas every action reads the output of the previous action.
 *
 * The Java original starts every action in it's own thread. There are no threads in a browser, therefore this
 * port initializes all the actions in order, and then executes one action after the other. An action gets
 * executed after the previous action is done, what leads to the same order and content of the results.
 *
 * @author Reto Scheiwiller, (c) Copyright 2022
 * @license MIT-License
 **************************************************************************************************************/

export class Pipeline {
	static logger = CFWLog.getLogger(Pipeline.name);

	actionArray = new ArrayList();
	//protected ArrayList<LinkedBlockingQueue<?>> queues = new ArrayList<LinkedBlockingQueue<?>>();

	lastQueue = new LinkedBlockingQueue();

	// time in epoch milliseconds when the execution will be aborted, zero for no limit
	deadlineMillis = 0;

	_isCancelled = false;
	isTimeLimitReached = false;

	/*************************************************************************************
	 * Constructor
	 *************************************************************************************/
	constructor() {

	}


	/*************************************************************************************
	 * Initialize and execute all the actions in order. Returns after the execution is
	 * complete.
	 * @param maxExecTimeSec the maximum execution time in seconds, zero for no limit
	 * @return this pipeline, or null if there is nothing to execute
	 *************************************************************************************/
	execute(maxExecTimeSec) { return Steps.execute(this.executeSteps(maxExecTimeSec)); }

	/*************************************************************************************
	 * Same as execute(), for the class Steps.
	 *************************************************************************************/
	*executeSteps(maxExecTimeSec) {

		//-----------------------------------
		// Check has Actions
		if(this.actionArray.size() === 0) {
			new CFWLog(Pipeline.logger)
				.warn("No actions in pipeline.");

			return null;
		}

		//-----------------------------------
		// Initialize
		this.actionArray.get(this.actionArray.size()-1).setOutQueue(this.lastQueue);

		if(maxExecTimeSec > 0) {
			this.deadlineMillis = Date.now() + (maxExecTimeSec * 1000);
		}

		//-----------------------------------
		// Initialize Actions
		for(const action of this.actionArray) {
			if(this._isCancelled) { break; }
			action.runInitialize();
		}

		for(const action of this.actionArray) { action.prepareExecution(); }

		//-----------------------------------
		// Execute Actions
		for(const action of this.actionArray) {
			if(this._isCancelled) { break; }
			yield* action.run();
			if(Steps.isPauseNeeded()) { yield; }
		}

		//-----------------------------------
		// Handle Time Limit
		if(this.isTimeLimitReached) {
			new CFWLog(Pipeline.logger).warn("Pipeline execution reached time limit of "+maxExecTimeSec+" second(s), execution aborted.");
		}

		return this;

	}

	/*************************************************************************************
	 * Checks if the time limit is reached and cancels the execution if so.
	 * Is called by the actions while reading their input.
	 *************************************************************************************/
	checkTimeLimit() {
		if(this.deadlineMillis > 0 && Date.now() > this.deadlineMillis) {
			this.isTimeLimitReached = true;
			this.cancelExecution();
		}
	}

	/*************************************************************************************
	 * Cancel the execution of this pipeline and all associated actions.
	 *************************************************************************************/
	cancelExecution() {

		for(const action of this.actionArray) {
			action.setDone();
			if(action.inQueue != null) { action.inQueue.clear(); }
			if(action.outQueue != null) { action.outQueue.clear(); }
			action.interrupt();
		}

		this._isCancelled = true;

	}


	/*************************************************************************************
	 * Returns true if all actions have completed.
	 *
	 *************************************************************************************/
	isComplete() {
		for(const action of this.actionArray) {
			if(!action.isDone()) { return false; }
		}
		return true;
	}

	/*************************************************************************************
	 * Returns true if this action is cancelled.
	 *
	 *************************************************************************************/
	isCancelled() {
		return this._isCancelled;
	}

	/*************************************************************************************
	 * Returns true if all actions have completed and the last queue is empty.
	 * Useful to poll everything from the last queue manually.
	 *
	 *************************************************************************************/
	isFullyDrained() {

		return this.isComplete() && this.lastQueue.isEmpty();
	}

	/*************************************************************************************
	 * Add an action to the pipeline.
	 * @param args
	 * @return
	 *************************************************************************************/
	add(nextAction) {

		if(this.actionArray.size() > 0) {
			const previousAction = this.actionArray.get(this.actionArray.size()-1);
			nextAction.setPreviousAction(previousAction);
			previousAction.setNextAction(nextAction);

		}

		nextAction.setParent(this);
		this.actionArray.add(nextAction);
		//queues.add(nextAction.getInQueue());

	}

	/*************************************************************************************
	 * Removes an action from the pipeline.
	 * @param actionToRemove
	 * @return
	 *************************************************************************************/
	remove(actionToRemove) {

		//------------------------------
		// Do nothing if not in Array
		if(this.actionArray.isEmpty() || !this.actionArray.contains(actionToRemove)) {
			return;
		}

		//------------------------------
		// Remove Action
		const index = this.actionArray.indexOf(actionToRemove);

		if(index === 0) {
			//---------------------------------
			// Reset if first Action
			// Java throws an exception here if it was the only action
			this.actionArray.remove(actionToRemove);
			if(!this.actionArray.isEmpty()) {
				const nextAction = this.actionArray.get(0);
				nextAction.setPreviousAction(null);
			}
		}else {
			//---------------------------------
			// Stitch Actions together
			const previousAction = this.actionArray.get(index-1);
			if(this.actionArray.size() > index+1) {
				const nextAction = this.actionArray.get(index+1);
				nextAction.setPreviousAction(previousAction);
				previousAction.setNextAction(nextAction);
			}else {
				// in Java, the previous action keeps the
				// removed one as it's next action
				previousAction.setNextAction(null);
			}

			this.actionArray.remove(actionToRemove);

		}

		//queues.remove(actionToRemove.getInQueue());

	}


	/*************************************************************************************
	 *
	 *************************************************************************************/
	data(data) {
		if(!this.actionArray.isEmpty()) {
			this.actionArray.get(0).getInQueue().addAll(Arrays.asList(...data));
		}
		return this;
	}

	/*************************************************************************************
	 *
	 * @param args
	 * @return
	 *************************************************************************************/
	resultToString() {

		const builder = new StringBuilder();

		while(!this.lastQueue.isEmpty()) {
			builder.append(this.lastQueue.poll().toString()).append("\n");
		}

		return builder.toString();
	}

	/*************************************************************************************
	 * @param args
	 * @return
	 *************************************************************************************/
	getLastQueue() {

		return this.lastQueue;

	}

	/*************************************************************************************
	 * Returns the last action of the pipeline
	 * returns null if the action array is empty
	 *************************************************************************************/
	getLastAction() {

		if(this.actionArray.isEmpty()) return null;

		return this.actionArray.get(this.actionArray.size()-1);

	}

	/*************************************************************************************
	 *
	 *************************************************************************************/
	dumpActionStatus() {

		const builder = new StringBuilder();

		for(const action of this.actionArray) {
			builder
				.append(action.constructor.name)
				.append(" {isDone: ").append(action.isDone()).append(", ")
				.append("inQueueSize: ").append(action.inQueue.size()).append(", ")
				.append("outQueueSize: ").append(action.outQueue.size()).append("}\n");
		}
		return builder.toString();
	}
}
