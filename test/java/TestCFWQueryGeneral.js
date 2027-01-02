/**************************************************************************************************************
 * Tests for the substitution of parameters, taken over from the class TestCFWQueryGeneral of the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryContext, CFWQueryExecutor, FeatureQuery, Instant } from "../support/cfwquery.js";
import { Assertions, CFWDB, DBTestMaster, registerTests } from "../support/JUnit.js";


export class TestCFWQueryGeneral extends DBTestMaster {

	/****************************************************************
	 *
	 ****************************************************************/
	static context = new CFWQueryContext();

	static earliest = new Instant().minus(1000*60*30).getMillis();
	static latest = new Instant().getMillis();

	/**************************************************************************************
	 *
	 **************************************************************************************/
	static afterAll() {
		CFWDB.transactionRollback();
	}

	/**************************************************************************************
	 *
	 **************************************************************************************/
	static beforeAll() {
		CFWDB.transactionStart();

		const feature = new FeatureQuery();
		feature.register();

		TestCFWQueryGeneral.context.setEarliest(TestCFWQueryGeneral.earliest);
		TestCFWQueryGeneral.context.setLatest(TestCFWQueryGeneral.latest);
	}


	/****************************************************************
	 *
	 ****************************************************************/
	testParameterPlaceholderSubstitution() {

		//---------------------------------
		const queryString = `| source random records=1000
| defaultparams
	test = "| filter FIRSTNAME == Hera"
	tiramisu = '| filter LIKES_TIRAMISU == true'
| defaultparams
	number = \`| filter VALUE >= 20\`
	array = [1, 2, 3]
| formatrecord
	[(VALUE == null), "cfw-gray"]
	[(VALUE < 20), "cfw-red"]
	[(VALUE < 40), "cfw-orange"]
	[(VALUE < 60), "cfw-yellow"]
	[(VALUE < 80), "cfw-limegreen"]
	[true, "cfw-green"]
| filter
	length($array$) > 1
$test$
$tiramisu$
$number$
`;

		const resultArray = new CFWQueryExecutor()
				.parseAndExecuteAll(queryString, TestCFWQueryGeneral.earliest, TestCFWQueryGeneral.latest, 0);

		//  query results
		Assertions.assertEquals(1, resultArray.size());

		//------------------------------
		// Check First Result
		const queryResults = resultArray.get(0);

		// Check Aurora Records
		for(let i = 0; i < queryResults.getRecordCount(); i++) {
			const record = queryResults.getRecordAsObject(i);

			Assertions.assertEquals("Hera", record.get("FIRSTNAME").getAsString());
			Assertions.assertEquals(true, record.get("LIKES_TIRAMISU").getAsBoolean());
			Assertions.assertEquals(true, 20 <= record.get("VALUE").getAsInt());

		}

	}

}

registerTests(TestCFWQueryGeneral, {
	beforeAll: ["beforeAll"]
	, afterAll: ["afterAll"]
	, tests: [
		"testParameterPlaceholderSubstitution"
	]
});
