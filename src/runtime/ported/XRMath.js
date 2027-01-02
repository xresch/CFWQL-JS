/**************************************************************************************************************
 * A math Utility class that helps with bigDecimal calculations.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { BigDecimal, MathContext, RoundingMode } from "../java/BigDecimal.js";
import { ArrayList } from "../java/JavaCollections.js";

/***********************************************************************************************
 * A class to do calculations based on periods.
 * This class was introduced to make the calculations more efficient by storing values and reuse them
 * .
 * @author retos
 *
 ***********************************************************************************************/
export class XRMathPeriodic {


	period = -1;
	bigPeriod = null;
	bigPeriodMinusOne = null;
	precision = 3;

	nonNullFound = false;
	inputValues = new ArrayList();

	rsiValues = new ArrayList();


	/***********************************************************************************************
	 *
	 * @param period amount of datapoints used in the calculation
	 * @param precision decimal precision, number of digits after the decimal point
	 *
	 ***********************************************************************************************/
	constructor(period, precision) {
		this.period = period;
		this.bigPeriod = new BigDecimal(period).setScale(precision);
		this.bigPeriodMinusOne = this.bigPeriod.subtract(XRMath.ONE);
		this.precision = precision;
	}


	/***********************************************************************************************
	 * Returns a moving average value for the values subsequently passed to this method.
	 * Will return null if there are not enough datapoints.
	 *
	 * @param values the list of values
	 * @param acceleration number of points that should be used for calculating the moving average
	 * @param precision the precision of digits for the resulting values.
	 * @return moving average value, null if list size is smaller than datapoints, or for every
	 * null value at the beginning of the data.
	 ***********************************************************************************************/
	calcMovAvg(value) {

		//-------------------------------
		// Handle Nulls
		if(value == null) {
			if(this.nonNullFound) {value = XRMath.ZERO;}
			else{ return null; }
		}else {
			this.nonNullFound = true;
		}

		//-------------------------------
		// Add Value
		this.inputValues.add(value);

		if(this.inputValues.size() < this.period ) {
			return null;
		}

		const partialValues = this.inputValues.subList(this.inputValues.size() - this.period, this.inputValues.size());
		let sum = XRMath.bigSum(partialValues, this.precision, true);
		sum = sum.setScale(this.precision, XRMath.ROUND_UP); // won't calculate decimals if not set
		if(sum == null) { return null; }

		const count = new BigDecimal(partialValues.size());

		return sum.divide(count, XRMath.ROUND_UP);

	}

	/***********************************************************************************************
	 * Returns a moving difference value for the values subsequently passed to this method.
	 * Will return null if there are not enough data points.
	 *
	 * @param values the list of values
	 * @param acceleration number of points that should be used for calculating the moving average
	 * @param precision the precision of digits for the resulting values.
	 * @return moving average value, null if list size is smaller than data points or for every
	 * null value at the beginning of the data.
	 ***********************************************************************************************/
	calcMovDiff(value) {

		//-------------------------------
		// Handle Nulls
		const isMissing = (value == null);
		if(value == null) {
			if(this.nonNullFound) {value = XRMath.ZERO;}
			else{ return null; }
		}else {
			this.nonNullFound = true;
		}

		//-------------------------------
		// Add Value
		this.inputValues.add(value);

		if(this.inputValues.size() < this.period ) {
			return null;
		}

		const youngerValue = this.inputValues.get(this.inputValues.size()-1);
		const olderValue = this.inputValues.get(this.inputValues.size() - this.period);

		//---------------------------------
		// Handle Zeros
		if(olderValue.compareTo(XRMath.ZERO) === 0) {
			return (youngerValue.compareTo(XRMath.ZERO) === 0) ? XRMath.ZERO : null;
		}

		// a missing value is not a drop to zero
		if(isMissing) { return null; }

		//---------------------------------
		// Calculate, positive if the value is rising, also for negative numbers
		const diffPercent = youngerValue
									.subtract(olderValue)
									.multiply(XRMath.BIG_100)
									.divide(olderValue.abs(), this.precision, XRMath.ROUND_UP);

		return diffPercent;

	}
	/***********************************************************************************************
	 * Returns a moving standard deviation value for the last N values in the given list.
	 * Will return null if there are not enough datapoints.
	 *
	 * @param values the list of values
	 * @param acceleration number of points that should be used for calculating the moving average
	 * @param precision TODO
	 * @return moving average value , null if list size is smaller than datapoints
	 ***********************************************************************************************/
	calcMovStdev(value, usePopulation) {

		//-------------------------------
		// Handle Nulls
		if(value == null) {
			if(this.nonNullFound) {value = XRMath.ZERO;}
			else{ return null; }
		}else {
			this.nonNullFound = true;
		}

		//-------------------------------
		// Add Value
		this.inputValues.add(value);

		if(this.inputValues.size() < this.period ) {
			return null;
		}

		const partialValues = this.inputValues.subList(this.inputValues.size() - this.period, this.inputValues.size());

		return XRMath.bigStdev(partialValues, usePopulation, this.precision);

	}


	/***********************************************************************************************
	 * Returns the Relative Strength Index(RSI) for the values subsequently passed to this method.
	 * Will return null if there are not enough values.
	 *
	 * It is recommended to use CFW.Math.nullToZero() before using this method if the method can contain
	 * null values. Null values will be removed from the list before calculations take place.
	 *
	 * This method uses the calculation formulas as described here:
	 * https://www.zaner.com/3.0/education/technicalstudies/RSI.asp#top
	 *
	 * @param rsiValues the list of values
	 * @param bigAcceleration number of points that should be used for calculating the moving average
	 * @param precision the precision of digits for the resulting values.
	 *
	 * @return RSI value, null if there are not enough values. The period is the number of changes, so one
	 * value more is needed.
	 ***********************************************************************************************/
	calcRSI(value) {

		//-------------------------------
		// Handle Nulls
		if(value == null) {
			if(this.nonNullFound) {value = XRMath.ZERO;}
			else{ return null; }
		}else {
			this.nonNullFound = true;
		}

		//-------------------------------
		// Add Value
		this.rsiValues.add(value);

		if(this.rsiValues.size() <= this.period ) {
			return null;
		}

		// this has very low performance
		// probably because of calculating BigDecimals and also JIT compiler
		// looping the array in STEP 1 below every time is much more efficient.
		// The difference is as high as 4 seconds and 0.2 seconds

//			if( rsiAvgGains != null) {
//
//				//======================================================
//				// Calculate subsequent RSI
//
//				//------------------------------------
//				// STEP 2.5: Update Averages of Ups & Downs
//				// rsiAvgGains = ( (rsiAvgGains * (period-1) ) + currentUp) / period
//				// rsiAvgLosses = ( (rsiAvgLosses * (period-1) ) + currentDown) / period
//				BigDecimal diff = value.subtract(rsiPreviousValue);
//
//				if(diff.compareTo(ZERO) >= 0) {
//					rsiAvgGains = rsiAvgGains.multiply(bigPeriodMinusOne).add(diff).divide(bigPeriod, ROUND_UP);
//					rsiAvgLosses = rsiAvgLosses.multiply(bigPeriodMinusOne).divide(bigPeriod, ROUND_UP); // basically add "zero"
//				}else{
//					rsiAvgGains = rsiAvgGains.multiply(bigPeriodMinusOne).divide(bigPeriod, ROUND_UP); // basically add "zero"
//					rsiAvgLosses = rsiAvgLosses.multiply(bigPeriodMinusOne).add(diff.abs()).divide(bigPeriod, ROUND_UP);
//				}
//
//				rsiPreviousValue = value;
//
//			} else {

		//======================================================
		// Calculate first RSI

		//------------------------------------
		// STEP 1: Sums of Ups & Downs
		let i = this.rsiValues.size() - this.period - 1;
		let rsiPreviousValue = this.rsiValues.get(i);
		let sumGains = XRMath.ZERO.setScale(this.precision);
		let sumLosses = XRMath.ZERO.setScale(this.precision);

		for(i++ ; i < this.rsiValues.size(); i++) {

			const currentValue = this.rsiValues.get(i);
			const diff = currentValue.subtract(rsiPreviousValue);

			if(diff.compareTo(XRMath.ZERO) > 0) {
				sumGains = sumGains.add(diff);
			}else{
				sumLosses = sumLosses.add(diff.abs());
			};

			rsiPreviousValue = currentValue;

		}
		//------------------------------------
		// STEP 2: Calculate RSI
		// RSI = ( avgUps / (avgUps + avgDowns) ) * 100
		// The sums give the same result as the averages, and only the result has to be rounded.
		const sumChanges = sumGains.add(sumLosses);

		// neither strong nor weak if there are no changes at all
		if(sumChanges.signum() === 0) { return new BigDecimal(50); }

		return sumGains.multiply(XRMath.BIG_100).divide(sumChanges, this.precision, XRMath.ROUND_UP);

	}

}

/***********************************************************************************************
 * A class to do calculations based on periods.
 * This class was introduced to make the calculations more efficient by storing values and reuse them
 * .
 * @author retos
 *
 ***********************************************************************************************/
export class XRMathParabolicSAR {

	acceleration = -1;
	accelerationMax = -1;
	precision = 3;
	nonNullFound = false;

	bigAcceleration = null;
	bigAccelerationMax = null;
	accelerationFactor = BigDecimal.ZERO;

	extremePoint = null;

	//-------------------------------------------
	// Parabolic SAR
	parabolicSars = new ArrayList();
	trends = new ArrayList();
	trendFlip = new ArrayList();
	psarHighs = new ArrayList();
	psarLows = new ArrayList();

	/***********************************************************************************************
	 *
	 * @param acceleration amount of datapoints used in the calculation
	 * @param precision decimal precision, number of digits after the decimal point
	 *
	 ***********************************************************************************************/
	constructor(acceleration, accelerationMax, precision) {
		this.acceleration = acceleration;
		this.accelerationMax = accelerationMax;

		// not rounded: the precision is for the prices, and 0.02 would be 0 with a precision of 1
		this.bigAcceleration = BigDecimal.valueOf(acceleration);
		this.bigAccelerationMax = BigDecimal.valueOf(accelerationMax);
		this.accelerationFactor = this.bigAcceleration;

		this.precision = precision;
	}

	/***********************************************************************************************
	 * Calculate PSAR
	 *
	 * Uptrend Formula:  	PSAR(i) =  PSAR(i-1) + ( AF * (HIGH(i-1) - PSAR(i-1)) )
	 * Downtrend Formula: 	PSAR(i) =  PSAR(i-1) + ( AF * (LOW(i-1)  - PSAR(i-1)) )
	 * AF Formula: 			АF = 0,02 + (ix * K)
	 *
	 * PSAR is the Parabolic value. With index (i) it’s the current value, and with (i – 1) it’s the value preceding the calculated one.
	 *
	 * Definitions:
	 * - HIGH:	is the price high.
	 * - LOW:		is the price low.
	 * - AF:		is the acceleration factor. Its value grows with a step set for each period when new extreme price values ​​are reached. Wilder recommends using an initial factor of 0.02, which increases by 0.02 with each new bar until it reaches a maximum value of 0.2.
	 * - ix: 		is the number of periods accumulated since the beginning of counting;
         * - K:		is the step of price change, which by default is 0.02.
     *
	 * @param high values
	 * @param low values
	 *
	 * @return null for the first value pair, afterwards PSAR for every successive call
	 *
	 ***********************************************************************************************/
	calcPSAR(high, low) {
		//-------------------------------
		// Handle Nulls
		if(high == null && low == null) {
			if(this.nonNullFound) {high = XRMath.ZERO; low = XRMath.ZERO;}
			else{ return null; }
		}else {
			this.nonNullFound = true;
		}

		//-----------------------------------
		// Sanitize
		if(high == null) { high = XRMath.ZERO; }
		if(low == null) { low = XRMath.ZERO; }

		//-----------------------------------
		// Is first call
		this.psarHighs.add(high);
		this.psarLows.add(low);

		if(this.psarHighs.size() === 1) {
			this.trends.add(0);
			this.trendFlip.add(false);
			return null;
		}

		//-----------------------------------
		// On Second Call: Initialize
		if(this.psarHighs.size() === 2) {
			const firstHigh = this.psarHighs.get(0);
			const secondHigh = this.psarHighs.get(1);
			const firstLow = this.psarLows.get(0);
			const secondLow = this.psarLows.get(1);

			//int trend = (high[1] >= high[0] || low[0] <= low[1]) ? +1 : -1;
			const trend = (secondHigh.compareTo(firstHigh) >= 0
					  || firstLow.compareTo(secondLow) <= 0) ? +1 : -1;

			const parabolicSar = (trend > 0) ? firstLow : firstHigh;
			this.extremePoint = (trend > 0) ? firstHigh : firstLow;

			this.parabolicSars.add(parabolicSar);
			this.trends.add(trend);
			this.trendFlip.add(false);
			return null;
		}


		//-----------------------------------
		// Init first Parabolic Sar and Trend values
		// SAR Results

		let nextSar;
		const lastPSAR = this.parabolicSars.get(this.parabolicSars.size()-1);

		const tomorrowsHigh = this.psarHighs.get( this.psarHighs.size()-1 );
		const currentHigh = this.psarHighs.get( this.psarHighs.size()-2 );
		const lastHigh = this.psarHighs.get( this.psarHighs.size()-3 );

		const tomorrowsLow = this.psarLows.get( this.psarLows.size()-1 );
		const currentLow = this.psarLows.get( this.psarLows.size()-2 );
		const lastLow = this.psarLows.get( this.psarLows.size()-3 );

		let currentTrend = this.trends.get(this.trends.size()-1);

		//-----------------------------------
		// Up Trend if trend is bigger then 0 else it's a down trend
		if (currentTrend > 0) {

			//-----------------------------------
			// Higher highs, accelerate
			if (currentHigh.compareTo(this.extremePoint) > 0) {
				this.extremePoint = currentHigh;
				this.accelerationFactor = this.bigAccelerationMax.min( this.accelerationFactor.add(this.bigAcceleration) );
			}

			//-----------------------------------
			// Next Parabolic SAR based on today's close/price value
			// nextSar = parabolicSar + (accelerationFactor * (extremePoint - parabolicSar) );

			const diffEPtoSAR = this.extremePoint.subtract(lastPSAR).setScale(this.precision, XRMath.ROUND_UP);
			const accelarated = diffEPtoSAR.multiply(this.accelerationFactor);
			nextSar = lastPSAR.add(accelarated);

			//-----------------------------------
			// Rule: Parabolic SAR can not be above prior period's low or
			// the current low.
			nextSar = currentLow.min(lastLow).min(nextSar);

			//-----------------------------------
			// Rule: If Parabolic SAR crosses tomorrow's price range, the
			// trend switches.
			if (nextSar.compareTo(tomorrowsLow) > 0) {
				currentTrend = -1;
				nextSar = this.extremePoint;
				this.extremePoint = tomorrowsLow;
				this.accelerationFactor = this.bigAcceleration;
			}

		} else {
			//-----------------------------------
			// Making lower lows: accelerate
			if (currentLow.compareTo(this.extremePoint) < 0) {
				this.extremePoint = currentLow;
				this.accelerationFactor = this.bigAccelerationMax.min( this.accelerationFactor.add(this.bigAcceleration) );
			}

			//-----------------------------------
			// Next Parabolic SAR based on today's close/price value
			// nextSar = lastPSAR + ( accelerationFactor * (extremePoint - lastPSAR));
			const diffEPtoSAR = this.extremePoint.subtract(lastPSAR).setScale(this.precision, XRMath.ROUND_UP);
			const accelarated = diffEPtoSAR.multiply(this.accelerationFactor);
			nextSar = lastPSAR.add(accelarated);

			//-----------------------------------
			// Rule: Parabolic SAR can not be below prior period's high or
			// the current high.
			//nextSar = (i > 0) ? Math.max(Math.max(high[i], high[i - 1]), nextSar) : Math.max(high[i], nextSar);
			nextSar = currentHigh.max(lastHigh).max(nextSar);

			//-----------------------------------
			// Rule: If Parabolic SAR crosses tomorrow's price range, the
			// trend switches.
			if (nextSar.compareTo(tomorrowsHigh) < 0) {
				currentTrend = +1;
				nextSar = this.extremePoint;
				this.extremePoint = tomorrowsHigh;
				this.accelerationFactor = this.bigAcceleration;
			}
		}


		//-----------------------------------
		// Handle Trend
		this.trends.add(currentTrend);

		const isTrendFlip = (this.trends.get(this.trends.size()-2) !== currentTrend) ? true : false;
		this.trendFlip.add(isTrendFlip);

		//-----------------------------------
		// Return Value
		this.parabolicSars.add(nextSar);
		return nextSar;


		/* Original

		//-----------------------------------
		// Variables

		int trend = (high[1] >= high[0] || low[0] <= low[1]) ? +1 : -1;

		double parabolicSar = (trend > 0) ? low[0] : high[0];

		double extremePoint = (trend > 0) ? high[0] : low[0];

		double accelerationFactor = 0;

		//-----------------------------------
		// Init first Parabolic Sar and Trend values
		this.parabolicSars[1] = parabolicSar; // SAR Results
		this.trends[1] = trend; // Trend Directions

		int ct = this.parabolicSars.length - 1;

		for (int i = 1; i < ct; i++) {

			double nextSar;

			//-----------------------------------
			// Up Trend if trend is bigger then 0 else it's a down trend
			if (trend > 0) {

				//-----------------------------------
				// Higher highs, accelerate
				if (high[i] > extremePoint) {
					extremePoint = high[i];
					accelerationFactor = Math.min(accelerationMax, accelerationFactor + acceleration);
				}

				//-----------------------------------
				// Next Parabolic SAR based on today's close/price value
				nextSar = parabolicSar + accelerationFactor * (extremePoint - parabolicSar);

				//-----------------------------------
				// Rule: Parabolic SAR can not be above prior period's low or
				// the current low.
				nextSar = (i > 0) ? Math.min(Math.min(low[i], low[i - 1]), nextSar) : Math.min(low[i], nextSar);

				//-----------------------------------
				// Rule: If Parabolic SAR crosses tomorrow's price range, the
				// trend switches.
				if (nextSar > low[i + 1]) {
					trend = -1;
					nextSar = extremePoint;
					extremePoint = low[i + 1];
					accelerationFactor = acceleration;
				}

			} else {
				//-----------------------------------
				// Making lower lows: accelerate
				if (low[i] < extremePoint) {
					extremePoint = low[i];
					accelerationFactor = Math.min(accelerationMax, accelerationFactor + acceleration);
				}

				//-----------------------------------
				// Next Parabolic SAR based on today's close/price value
				nextSar = parabolicSar + accelerationFactor * (extremePoint - parabolicSar);

				//-----------------------------------
				// Rule: Parabolic SAR can not be below prior period's high or
				// the current high.
				nextSar = (i > 0) ? Math.max(Math.max(high[i], high[i - 1]), nextSar) : Math.max(high[i], nextSar);

				//-----------------------------------
				// Rule: If Parabolic SAR crosses tomorrow's price range, the
				// trend switches.
				if (nextSar < high[i + 1]) {
					trend = +1;
					nextSar = extremePoint;
					extremePoint = high[i + 1];
					accelerationFactor = acceleration;
				}
			}

			//-----------------------------------
			// System.out.println(extremePoint + " " + accelerationFactor);

			this.parabolicSars[i + 1] = Math.round(nextSar); // TODO round BigDecimal precision 2
			this.trends[i + 1] = trend;

			if(this.trends[i] != this.trends[i+1]) {
				this.trendFlip[i+1] = true;
			} else {
				this.trendFlip[i+1] = false;
			}

			parabolicSar = nextSar;
		}
		 */
	}

}

export class XRMath {


	static GLOBAL_SCALE = 6;

	static ZERO = BigDecimal.ZERO;
	static ONE = BigDecimal.ONE;
	static ONE_POINT_FIVE = new BigDecimal(1.5);
	static TWO = new BigDecimal(2);
	static BIG_NEG_ONE = new BigDecimal(-1);
	static BIG_100 = new BigDecimal(100);

	static ROUND_UP = RoundingMode.HALF_UP;

	/** Math Context with precision of CFW.Math.GLOBAL_SCALE and rounding mode HALF_UP*/
	static MATHCONTEXT_HALF_UP = new MathContext(XRMath.GLOBAL_SCALE, XRMath.ROUND_UP);


	/***********************************************************************************************
	 * Replaces all null values with zeros and returns a clone of the list.
	 ***********************************************************************************************/
	static nullToZero(values) {

		const clone = new ArrayList();
		clone.addAll(values);

		clone.replaceAll((t) => {
				if(t != null) { return t; }
				return XRMath.ZERO;
			});

		return clone;
	}

	/***********************************************************************************************
	 * Does a forwardFill on the list of values.
	 *
	 ***********************************************************************************************/
	static forwardFill(values) {

		let lastValue = null;
		for(let i = 0; i < values.size(); i++) {
			if(values.get(i) == null) {
				values.set(i, lastValue);
			}

			lastValue = values.get(i);
		}

	}
	/***********************************************************************************************
	 *
	 * @return minimum value in the list, null if list is empty
	 ***********************************************************************************************/
	static bigMin(values) {

		if(values.isEmpty()) { return null; }

		let min = null;

		for(const current of values) {

			if(min == null) { min = current; continue; }

			if(current != null && current.compareTo(min) < 0) {
				min = current;
			}
		}

		return min;

	}

	/***********************************************************************************************
	 *
	 * @return maximum value in the list, null if list is empty
	 ***********************************************************************************************/
	static bigMax(values) {

		if(values.isEmpty()) { return null; }

		let max = null;

		for(const current of values) {

			if(max == null) { max = current; continue; }

			if(current != null && current.compareTo(max) > 0) {
				max = current;
			}
		}

		return max;

	}

	/***********************************************************************************************
	 * Returns the Average
	 * @param precision TODO
	 * @param removeNulls set to false if you don't want to remove nulls from the original array.
	 * @return average value in the list, null if list is empty or all values are null
	 ***********************************************************************************************/
	static bigAvg(values, precision, removeNulls) {

		let data = values;
		if(!removeNulls) {
			data = new ArrayList(values);
		}

		while( data.remove(null) ); // remove all null values
		if(data.isEmpty()) { return null; }

		let sum = XRMath.bigSum(data, precision, true);
		sum = sum.setScale(precision, XRMath.ROUND_UP); // won't calculate decimals if not set
		if(sum == null) { return null; }

		const count = new BigDecimal(data.size());

		return sum.divide(count, XRMath.ROUND_UP);

	}

	/***********************************************************************************************
	 *
	 * @param precision TODO
	 * @param removeNulls TODO
	 * @return sum value in the list, null if list is empty or all values are null
	 ***********************************************************************************************/
	static bigSum(values, precision, removeNulls) {

		let data = values;
		if(!removeNulls) {
			data = new ArrayList(values);
		}

		while( data.remove(null) ); // remove all null values
		if(data.isEmpty()) { return null; }

		let sum = XRMath.ZERO.setScale(precision);

		for(const current of data) {
			if(sum == null) { sum = current; continue; }

			sum = sum.add(current);

		}

		return sum;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	static bigMedian(values, isSorted = false) {

		const count = values.size();

		if(count === 0) {
			return null;
		}

		const percentile = 50;
		const percentilePosition = Math.ceil( Math.fround(count * Math.fround(percentile / 100)) );

		//---------------------------
		// Retrieve number
		const isEvenCount = (count % 2 === 0);

		if(!isSorted) {
			// use a clone to keep the order of the original list
			values = new ArrayList(values);
			values.sort(null);
		}

		if(percentilePosition > 0) {
			const resultValue = values.get(percentilePosition-1);
			if(isEvenCount) {
				// exact, half of a number never needs more than one additional decimal
				return resultValue.add(values.get(percentilePosition)).divide(XRMath.TWO);
			}else {
				return resultValue;
			}
		}else {
			return values.get(0);
		}

	}

	/***********************************************************************************************
	 *
	 * @percentile a value between 0 and 100, a number or a BigDecimal. Can have decimals, like 99.9
	 ***********************************************************************************************/
	static bigPercentile(percentile, values) {

		while( values.remove(null) ); // remove all null values

		const count = values.size();

		if(count === 0) {
			return null;
		}

		// calculated exactly, with rounding errors the next higher position could be used
		const percentilePosition = new BigDecimal(count)
										.multiply(BigDecimal.valueOf(percentile))
										.divide(XRMath.BIG_100, 0, RoundingMode.CEILING)
										.intValue();

		//---------------------------
		// Retrieve number
		values.sort(null);

		if(percentilePosition > 0) {
			// one-based position, minus 1 to get index
			return values.get(percentilePosition-1);
		}else {
			return values.get(0);
		}

	}


	/***********************************************************************************************
	 * Returns a moving average value for the last N values in the given list.
	 * Will return null if there are not enough datapoints.
	 *
	 * @param values the list of values
	 * @param period number of points that should be used for calculating the moving average
	 * @param precision the precision of digits for the resulting values.
	 * @return moving average value , null if list size is smaller than datapoints
	 ***********************************************************************************************/
	static bigMovAvg(values, period, precision) {

		while( values.remove(null) ); // remove all null values
		if(values.size() < period ) { return null; }

		const partialValues = values.subList(values.size() - period, values.size());
		let sum = XRMath.bigSum(partialValues, precision, true);
		sum = sum.setScale(precision, XRMath.ROUND_UP); // won't calculate decimals if not set
		if(sum == null) { return null; }

		const count = new BigDecimal(partialValues.size());

		return sum.divide(count, XRMath.ROUND_UP);

	}

	/***********************************************************************************************
	 * Returns an array of moving average values.
	 *
	 * @param values the list of values
	 * @param period number of points that should be used for calculating the moving average
	 * @param precision the precision of digits for the resulting values.
	 * @param nullValue the value used if there is not enough data, Zero or null
	 *
	 * @return array of moving averages
	 ***********************************************************************************************/
    // Compute moving average (trend estimation)
    static bigMovAvgArray(timeseries, period, precision, nullValue) {

    	const trend = new ArrayList();

    	for (let i = 0; i < timeseries.size(); i++) {

        	if (i < period - 1) {
                trend.add(nullValue); // Not enough data for moving average
            } else {
                let sum = BigDecimal.ZERO;
                for (let j = 0; j < period; j++) {
                    sum = sum.add(timeseries.get(i - j));
                }
                const avg = sum.divide(BigDecimal.valueOf(period), precision, RoundingMode.HALF_UP);

                trend.add(avg);
            }
        }
        return trend;
    }

	/***********************************************************************************************
	 * Returns an array of booleans an outlier based on Inter-Quantile-Range(IQR).
	 *
	 * @param values the list of values
	 * @param sensitivity the multiplier for the IQR, higher values mean less sensitive to outliers (default 1.5)
	 * @return array of booleans, may contain null if input number was null.
	 ***********************************************************************************************/
    static bigOutlier(values, sensitivity) {

    	const result = new ArrayList();

    	if(values.isEmpty()) {
    		return result;
    	}

    	if(sensitivity == null) { sensitivity = XRMath.ONE_POINT_FIVE; }

    	const valuesToSort = new ArrayList();

    	//bigPercentile sorts the values, we don't want that on the original array
    	valuesToSort.addAll(values);
        const perc25 = XRMath.bigPercentile(25, valuesToSort);
        const perc75 =  XRMath.bigPercentile(75, valuesToSort);

        // there are only null values
        if(perc25 == null) { return new ArrayList(values); }

        const iqr = perc75.subtract(perc25);

        const lowerBound = perc25.subtract(iqr.multiply(sensitivity));
        const upperBound = perc75.add(iqr.multiply(sensitivity));


        for(const value of values) {

        	if(value == null) {
        		result.add(null);
        	}else if (value.compareTo(lowerBound) < 0
        		   || value.compareTo(upperBound) > 0 ){
        		result.add(true);

	        }else {
	        	result.add(false);
	        }

        }

        return result;

    }

	/***********************************************************************************************
	 * Returns true if the value is an outlier based on Modified Z-Score.
	 * Will return false if there are not enough datapoints.
	 *
	 * @param values the list of values
	 * @param period number of points that should be used for calculating the moving average
	 * @param precision TODO
	 * @param sensitivity
	 * @return boolean , null if list size is smaller than datapoints
	 ***********************************************************************************************/
	static bigIsOutlierModifiedZScore(values, value, precision, sensitivity) {

		if(value == null ) { return null; }
		while( values.remove(null) );
		if(values.isEmpty() ) { return null; }

		if(sensitivity == null) {
			sensitivity = new BigDecimal("3.5");
		}


		const median = XRMath.bigMedian(values);
		let deviation = XRMath.bigMedianAbsoluteDeviation(values, median);
		let factor = new BigDecimal("0.6745");

		// The median of the deviations is zero if more than half of the values are equal. In this case, the
		// Modified Z-score is defined with the average of the deviations: distance / (1.253314 * average)
		if (deviation.signum() === 0) {
			deviation = XRMath.bigMeanAbsoluteDeviation(values, median);
			factor = new BigDecimal("0.797885");
		}

		if (deviation.signum() === 0) {
			return false; // all values are equal
		}

		// Compute the Modified Z-score
		const modifiedZ =
				value.subtract(median)
					 .multiply(factor)
					 .divide(deviation, precision, RoundingMode.HALF_UP);

		 return modifiedZ.abs().compareTo(sensitivity) > 0; // Threshold for outlier detection

	}

	/***********************************************************************************************
	 * Returns a moving standard deviation value for the last N values in the given list.
	 * Will return null if there are not enough datapoints.
	 *
	 * @param values the list of values
	 * @param period number of points that should be used for calculating the moving average
	 * @param precision TODO
	 * @return moving average value , null if list size is smaller than datapoints
	 ***********************************************************************************************/
	static bigMovStdev(values, period, usePopulation, precision) {

		while( values.remove(null) ); // remove all null values
		if(values.size() < period ) { return null; }

		const partialValues = values.subList(values.size() - period, values.size());

		return XRMath.bigStdev(partialValues, usePopulation, precision);

	}

	/***********************************************************************************************
	 * Returns the standard deviation.
	 *
	 * @param values the list of values, must not contain null
	 * @param usePopulation true to divide by the number of values, false to divide by one less
	 * @param precision decimal precision, number of digits after the decimal point
	 ***********************************************************************************************/
	static bigStdev(values, usePopulation, precision) {

		// zero or one number will have standard deviation 0
		if(values.size() <= 1) {
			return XRMath.ZERO;
		}

//		How to calculate standard deviation:
//		Step 1: Sum the values, and sum the squares of the values.
//		Step 2: Calculate the sum of the squared distances to the average. Multiplied by the number of
//		        values no division is needed: count * sumOfSquares - sum * sum
//		Step 3: Divide by the number of data points, and by the count from Step 2.
//		Step 4: Take the square root.
//		Only the result is rounded.

		//-----------------------------------------
		// STEP 1: Calculate Sums
		const count = new BigDecimal(values.size());
		let sum = XRMath.ZERO;
		let sumOfSquares = XRMath.ZERO;

		for(const value of values) {
			sum = sum.add(value);
			sumOfSquares = sumOfSquares.add(value.multiply(value));
		}

		//-----------------------------------------
		// STEP 2: Squared distances
		const sumDistanceSquared = count.multiply(sumOfSquares).subtract(sum.multiply(sum));

		//-----------------------------------------
		// STEP 3 & 4: Divide and take square root
		const divisor = (usePopulation) ? count : count.subtract(BigDecimal.ONE);

		const divided = sumDistanceSquared.divide(count.multiply(divisor), MathContext.DECIMAL128);

		return divided.sqrt(MathContext.DECIMAL128).setScale(precision, XRMath.ROUND_UP);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	static bigMedianAbsoluteDeviation(values, median) {

		while( values.remove(null) );

		// zero or one number will have MAD of 0
		if(values.size() <= 1) {
			return XRMath.ZERO;
		}

		const deviations = new ArrayList();
        for(const num of values) {
            deviations.add(num.subtract(median).abs());
        }

        return XRMath.bigMedian(deviations);

	}

	/***********************************************************************************************
	 * Returns the average distance of the values to the median.
	 *
	 * @param values the list of values, must not be empty or contain null
	 ***********************************************************************************************/
	static bigMeanAbsoluteDeviation(values, median) {

		let sum = XRMath.ZERO;
		for(const value of values) {
			sum = sum.add(value.subtract(median).abs());
		}

		return sum.divide(new BigDecimal(values.size()), MathContext.DECIMAL64);
	}


	/***********************************************************************************************
	 * Extract Seasonality plus Residual from time series.
	 *
	 * @param timeseries the list of numbers in the time series
	 * @param trend the underlying trend in the times series, null if there is no trend for a number.
	 *
	 * @return list of numbers, null if there is no trend, or if the number can't be divided by it
	 ***********************************************************************************************/
    static decomposeSeasonalityResidual(timeseries, trend, useMultiplicative) {
    	const seasonalityResidual = new ArrayList();

        for (let i = 0; i < timeseries.size(); i++) {
            if (!XRMath.decomposeIsTrendUsable(trend.get(i), useMultiplicative)) {
                seasonalityResidual.add(null);
            } else if (useMultiplicative) {
                seasonalityResidual.add(timeseries.get(i).divide(trend.get(i), XRMath.GLOBAL_SCALE, RoundingMode.HALF_UP));
            } else {
                seasonalityResidual.add(timeseries.get(i).subtract(trend.get(i)));
            }
        }

        return seasonalityResidual;
    }

	/***********************************************************************************************
	 * Returns false if there is no trend. A trend of zero is a normal value for the additive model, but
	 * the multiplicative model can't divide by it.
	 ***********************************************************************************************/
    static decomposeIsTrendUsable(trendValue, useMultiplicative) {
    	return trendValue != null && !(useMultiplicative && trendValue.compareTo(XRMath.ZERO) === 0);
    }

	/***********************************************************************************************
	 * Extract Residual component from (seasonality + residual).
	 *
	 * @param timeseries the list of numbers in the time series
	 * @param trend the underlying trend in the times series, null if there is no trend for a number.
	 *
	 * @return BigDecimal the autocorrelation value
	 ***********************************************************************************************/
    static decomposeResidual(timeseries, trend, seasonality, useMultiplicative) {
    	const residual = new ArrayList();

        for (let i = 0; i < timeseries.size(); i++) {
            if (!XRMath.decomposeIsTrendUsable(trend.get(i), useMultiplicative)) {
                residual.add(useMultiplicative ? BigDecimal.ONE : BigDecimal.ZERO);
            } else {
                if (useMultiplicative) {
                    const denominator = trend.get(i).multiply(seasonality.get(i));
                    residual.add(denominator.compareTo(BigDecimal.ZERO) === 0
                        ? BigDecimal.ONE
                        : timeseries.get(i).divide(denominator, 4, RoundingMode.HALF_UP));
                } else {
                    residual.add(timeseries.get(i).subtract(trend.get(i)).subtract(seasonality.get(i)));
                }
            }
        }
        return residual;
    }

	/***********************************************************************************************
	 * Estimate Seasonality by Averaging Over Cycles.
	 * @param minLag TODO
	 * @param seasonalityResidual time series without trend, nulls are not part of the averages
	 * @param minLag the minimum lag for the calculations
	 *
	 * @return BigDecimal the autocorrelation value
	 ***********************************************************************************************/
    static decomposeSeasonality(series, seasonalityResidual, minLag, maxLag, useMultiplicative) {
        const seasonLength = XRMath.decomposeEstimateSeasonalityLag(seasonalityResidual, minLag, maxLag);

        //-------------------------------------------------
        // Step 1: Compute Averaged Seasonal Components
        const noSeasonality = useMultiplicative ? XRMath.ONE : XRMath.ZERO;
        const seasonAverages = new ArrayList();
        for (let i = 0; i < seasonLength; i++) {
            let sum = XRMath.ZERO;
            let count = 0;

            for (let j = i; j < seasonalityResidual.size(); j += seasonLength) {
                const current = seasonalityResidual.get(j);
                if (current == null) { continue; }
                sum = sum.add(current);
                count++;
            }

            seasonAverages.add(count > 0 ? sum.divide(BigDecimal.valueOf(count), XRMath.GLOBAL_SCALE, RoundingMode.HALF_UP) : noSeasonality);
        }

        // Step 2: Apply Averaged Seasonality to Full Time Series
        const seasonality = new ArrayList(seasonalityResidual);
        for (let i = 0; i < seasonalityResidual.size(); i++) {
            seasonality.set(i, seasonAverages.get(i % seasonLength));
        }

        return seasonality;
    }

	/***********************************************************************************************
	 * Function to detect seasonality using binary search.
	 *
	 * @param data either raw timeseries or (seasonality + residual)
	 * @param minLag the minimum Lag to check.
	 *
	 * @return BigDecimal the autocorrelation value
	 ***********************************************************************************************/
    static decomposeEstimateSeasonalityLag(data, minLag, maxLag) {

    	const finalMaxLag = Math.min(Math.trunc(data.size() / 2), maxLag);  // Seasonality cannot be longer than half the dataset
        let bestLag = minLag;
        let maxCorrelation = XRMath.ZERO;

        //--------------------------------------------------
        // Step 1: Exponentially search lag
        for (let lag = minLag; lag <= finalMaxLag; lag++) {

            const correlation = XRMath.computeAutocorrelation(data, lag);
            if (correlation.compareTo(maxCorrelation) > 0) {
                maxCorrelation = correlation;
                bestLag = lag;
            }
        }

        //--------------------------------------------------
        // Step 2: Fine-tune by searching near bestLag
        const start = Math.max(minLag, Math.trunc(bestLag / 2));
        const end = Math.min(finalMaxLag, bestLag * 2);

        for (let lag = start; lag <= end; lag++) {
            const correlation = XRMath.computeAutocorrelation(data, lag);
            if (correlation.compareTo(maxCorrelation) > 0) {
                maxCorrelation = correlation;
                bestLag = lag;
            }
        }

        return bestLag;
    }

	/***********************************************************************************************
	 * Compute autocorrelation for a given lag.
	 *
	 * @param series the list of numbers in the time series, nulls are ignored
	 * @param precision the precision of digits for the resulting values.
	 *
	 * @return BigDecimal the autocorrelation value
	 ***********************************************************************************************/
    static computeAutocorrelation(series, lag) {
        if (series.size() < lag) return BigDecimal.ZERO;

        const numbers = new ArrayList();
        for(const value of series) {
        	if(value != null) { numbers.add(value); }
        }

        const mean = XRMath.bigAvg(numbers, XRMath.GLOBAL_SCALE, false);
        if(mean == null) { return XRMath.ZERO; }

        let numerator = XRMath.ZERO;
        let denominator = XRMath.ZERO;

        for (let i = 0; i < (series.size() - lag) ; i++) {

        	const value = series.get(i);
        	const valueLag = series.get(i+lag);
        	if(value == null || valueLag == null) { continue; }

            const diff1 = value.subtract(mean);
            const diff2 = valueLag.subtract(mean);
            numerator = numerator.add(diff1.multiply(diff2));
        }

        for(const value of numbers) {
            const diff = value.subtract(mean);
            denominator = denominator.add(diff.multiply(diff));
        }

        return denominator.compareTo(BigDecimal.ZERO) === 0
            ? XRMath.ZERO
            : numerator.divide(denominator, XRMath.GLOBAL_SCALE, RoundingMode.HALF_UP);
    }


	/***********************************************************************************************
	 * Returns a new instance of periodic math.
	 *
	 * @param period number of points that should be used for calculating the moving average
	 * @param precision the precision of digits for the resulting values.
	 *
	 * @return CFWMathPeriodic
	 ***********************************************************************************************/
	static createPeriodic(period, precision) {
		return new XRMathPeriodic(period, precision);
	}

	/***********************************************************************************************
	 * Returns a new instance of the parabolic SAR math object.
	 *
	 * @param acceleration the acceleration, e.g. 0.02
	 * @param acceleration the maximum acceleration, e.g. 0.2
	 *
	 * @return CFWMathParabolicSAR
	 ***********************************************************************************************/
	static createParabolicSAR(acceleration, accelerationMax, precision) {
		return new XRMathParabolicSAR(acceleration, accelerationMax, precision);
	}


}
