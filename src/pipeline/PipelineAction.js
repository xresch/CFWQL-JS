import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, LinkedBlockingQueue } from "../runtime/java/JavaCollections.js";
import { InterruptedException } from "../runtime/java/JavaExceptions.js";
import { Steps } from "./Steps.js";

// http://www.informit.com/articles/article.aspx?p=366887&seqNum=8

/**************************************************************************************************************
 * An action executed by a Pipeline.
 * In the Java original this is a Thread. In this port the pipeline calls the method run() when the previous
 * action is done.
 *
 * @author Reto Scheiwiller, (c) Copyright 2022
 * @license MIT-License
 **************************************************************************************************************/
export class PipelineAction {

	static logger = CFWLog.getLogger(PipelineAction.name);

	_isInitialized = false;

	_isInterrupted = false;
	parent = null;
	previousAction = null;
	nextAction = null;

	inQueue = new LinkedBlockingQueue();
	outQueue = null;

	context = null;

	listenerArray = new ArrayList();

	done = false;

	pollCounter = 0;

	// true if keepPolling() stopped before all records were read, to let the page do something else
	isPaused = false;

	/****************************************************************************
	 * This is the main method of the Pipeline Action.
	 * The code in this method will be called until the action is finished.
	 *
	 * IMPORTANT:
	 *   This method might be called multiple times if "while(keepPolling()){}" is used.
	 *   So it is important to not store any information in local(method) variables if the info should
	 *   persist over multiple calls.
	 *
	 * Can be a generator function to wait for something, see class Steps.
	 ****************************************************************************/
	execute(context) { throw new Error("PipelineAction.execute() has to be implemented."); }

	/****************************************************************************
	 * Override to initialize the action.
	 * This method is guaranteed to execute before any following action is
	 * started.
	 ****************************************************************************/
	initializeAction() {}

	/****************************************************************************
	 * Is called after all actions are initialized, and before the first action
	 * gets executed.
	 ****************************************************************************/
	prepareExecution() {}

	/****************************************************************************
	 *
	 ****************************************************************************/
	terminateAction() { }

	/****************************************************************************
	 * Handle exceptions that occured during pipeline execution
	 ****************************************************************************/
	handleException(e) {
		new CFWLog(PipelineAction.logger).severe(e.message, e);
	}

	/****************************************************************************
	 * Initializes this action. Is called by the pipeline for all actions in
	 * order, before the first action gets executed.
	 ****************************************************************************/
	runInitialize() {
		try {
			this.initializeAction();
			this._isInitialized = true;
		}catch(e) {
			this.handleExceptionAndCancel(e);
		}
	}

	/****************************************************************************
	 * Executes this action until it is done. Is called by the pipeline after the
	 * previous action is done.
	 ****************************************************************************/
	*run() {
		try {
			//------------------------------
			// RUUUUUUUUNNNN!!!!
			let standstillCounter = 0;
			while (!this.done && !this.isInterrupted()) {
				const sizesBefore = this.getQueueSizes();

				this.isPaused = false;
				yield* Steps.from(this.execute(this.context));
				this.parent.checkTimeLimit();

				if(this.isPaused) { yield; continue; }

				//------------------------------
				// Stop actions that do nothing anymore, but
				// never set themselves to done. This would
				// block the browser until the time limit.
				const isStandstill = this.isPreviousDone() && sizesBefore === this.getQueueSizes();
				standstillCounter = isStandstill ? standstillCounter + 1 : 0;
				if(!this.done && standstillCounter >= 5) {
					const name = (typeof this.getUniqueName === "function") ? this.getUniqueName() : this.constructor.name;
					new CFWLog(PipelineAction.logger).warn(name+": The command did not finish and has been stopped.");
					this.setDone();
				}
			}

			this.terminateAction();

		}catch(e) {
			this.handleExceptionAndCancel(e);
		}
	}

	/****************************************************************************
	 * Used to notice if the action did something.
	 ****************************************************************************/
	getQueueSizes() {
		return this.inQueue.size()+"/"+(this.outQueue == null ? 0 : this.outQueue.size());
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	handleExceptionAndCancel(e) {

		// InterruptedException: do nothing, expected exception caused by
		// commands like top or by reaching the time limit
		if( !(e instanceof InterruptedException) ) {
			this.handleException(e);
			this.parent.cancelExecution();
		}
	}

	/****************************************************************************
	 * Interrupts the execution of this action.
	 ****************************************************************************/
	interrupt() {
		this._isInterrupted = true;
	}

	/****************************************************************************
	 * Returns true if this action was interrupted.
	 ****************************************************************************/
	isInterrupted() {
		return this._isInterrupted;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	getPreviousAction() {
		return this.previousAction;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	setPreviousAction(previousAction) {
		this.previousAction = previousAction;
		if(previousAction != null) {
			previousAction.setOutQueue(this.getInQueue());
		}
		return this;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	getNextAction() {
		return this.nextAction;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	getLastAction() {
		return this.getParent().getLastAction();
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	setNextAction(nextAction) {
		this.nextAction = nextAction;
		if(nextAction != null) {
			this.setOutQueue(nextAction.getInQueue());
		}
		return this;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	getInQueue() {
		return this.inQueue;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	setInQueue(inValue) {
		this.inQueue = inValue;
		return this;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	getOutQueue() {
		return this.outQueue;
	}


	/****************************************************************************
	 *
	 ****************************************************************************/
	setOutQueue(out) {

		this.outQueue = out;
		return this;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	isInitialized() {
		return this._isInitialized;
	}

	/****************************************************************************
	 * Check if the current action should still read from the inQueue or if
	 * the action was interrupted.
	 ****************************************************************************/
	keepPolling() {

		// checking the time for every record would be a waste of time
		if(this.pollCounter++ % 512 === 0) { this.parent.checkTimeLimit(); }

		if(this.isInterrupted()) {
			throw new InterruptedException();
		}

		if(this.inQueue.isEmpty()) { return false; }

		// not for every record, so that there is always some progress
		this.isPaused = (this.pollCounter % 8 === 0 && Steps.isPauseNeeded());
		return !this.isPaused;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	isPreviousDone() {

		// there are more records to read
		if(this.isPaused) { return false; }

		if(this.previousAction == null
		|| this.previousAction.isDone()
		|| this.previousAction.isInterrupted()) {
			return true;
		}

		return false;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	isDone() {
		return this.done || this.isInterrupted();
	}

	/****************************************************************************
	 * Set this action to done
	 ****************************************************************************/
	setDone() {

		for(const listener of this.listenerArray) {
			listener.onDone();
		}

		this.done = true;

		return this;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	setDoneIfPreviousDone() {

		if(this.isPreviousDone()) {
			this.setDone();
		}
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	interruptAllPrevious() {

		if(this.previousAction != null) {
			this.previousAction.interrupt();

			this.previousAction.setDone();

			this.previousAction.interruptAllPrevious();

		}

	}


	/****************************************************************************
	 *
	 ****************************************************************************/
	addListener(listener) {
		this.listenerArray.add(listener);
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	removeListener(listener) {
		this.listenerArray.remove(listener);
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	getParent() {
		return this.parent;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	setParent(parent) {
		this.parent = parent;
		return this;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	getContext() {
		return this.context;
	}

	/****************************************************************************
	 *
	 ****************************************************************************/
	setContext(context) {
		this.context = context;
		return this;
	}


}
