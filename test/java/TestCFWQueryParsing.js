/**************************************************************************************************************
 * Tests for the parser, taken over from the class TestCFWQueryParsing of the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFW, CFWQueryContext, CFWQueryParser, CFWQueryTokenizer, EnhancedJsonObject, FeatureQuery, Instant, JsonObject, QueryPartArray, QueryPartBinaryExpression, QueryPartGroup, System } from "../support/cfwquery.js";
import { Assertions, CFWDB, DBTestMaster, registerTests } from "../support/JUnit.js";


export class TestCFWQueryParsing extends DBTestMaster {

	/****************************************************************
	 *
	 ****************************************************************/
	static queryContext = new CFWQueryContext();

	static jsonTestData = null;
	static sourceString = null;
	static PACKAGE = "com.xresch.cfw.tests.features.query.testdata";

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

		CFW.Files.addAllowedPackage(TestCFWQueryParsing.PACKAGE);
		TestCFWQueryParsing.jsonTestData =	CFW.Files.readPackageResource(TestCFWQueryParsing.PACKAGE, "SourceJsonTestdata.json");
		TestCFWQueryParsing.jsonTestData = TestCFWQueryParsing.jsonTestData.replaceAll("'", "\'");
		TestCFWQueryParsing.sourceString = "source json data='"+TestCFWQueryParsing.jsonTestData+"'";

		TestCFWQueryParsing.queryContext.setEarliest(new Instant().minus(1000*60*30).getMillis());
		TestCFWQueryParsing.queryContext.setLatest(new Instant().getMillis());
		TestCFWQueryParsing.queryContext.setTimezoneOffsetMinutes(0);
		TestCFWQueryParsing.queryContext.checkPermissions(false);
	}

	/****************************************************************
	 *
	 ****************************************************************/
	printResults(title, results) {
		System.out.println("\n======================= "+title+" =======================");
		for(const token of results) {
			System.out.println(CFW.JSON.toJSON(token));
		}
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testSimpleSourceQuery() {

		//String queryString = "source random records=100";

		const tokenizer = new CFWQueryTokenizer(TestCFWQueryParsing.sourceString, true, true)
				 .keywords("AND", "OR", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("testSimpleSourceQuery", results);

		const parser = new CFWQueryParser(TestCFWQueryParsing.sourceString, true, TestCFWQueryParsing.queryContext, true);

		const queryList = parser.parse();

		Assertions.assertEquals(1, queryList.size());

		//------------------------
		// Execute Query

		const query = queryList.get(0);
		query.setContext(TestCFWQueryParsing.queryContext);

		query.execute(-1, false);

		const queue = query.getLastQueue();
		let count = 0;
		while(!query.isFullyDrained()) {

			while(!queue.isEmpty()) {
				count++;
				System.out.println(
					CFW.JSON.toJSON(
						queue.poll().getWrappedObject()
					)
				);
			}
		}

		Assertions.assertEquals(100, count);

		System.out.println();

	}

	/****************************************************************
	 *
	 ****************************************************************/
	testPipedCommands() {

		const queryString = TestCFWQueryParsing.sourceString+" | distinct FIRSTNAME LIKES_TIRAMISU trim=true";

		const tokenizer = new CFWQueryTokenizer(queryString, true, true)
				 .keywords("AND", "OR", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("testPipedCommands", results);

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		const queryList = parser.parse();

		Assertions.assertEquals(1, queryList.size());

		//------------------------
		// Execute Query

		const query = queryList.get(0);
		query.setContext(TestCFWQueryParsing.queryContext);

		const commandList = query.getCopyOfCommandList();

		Assertions.assertEquals(2, commandList.size());

		query.execute(-1, false);

		const queue = query.getLastQueue();
		let count = 0;
		while(!query.isFullyDrained()) {

			while(!queue.isEmpty()) {
				count++;
				System.out.println(
					CFW.JSON.toJSON(
						queue.poll().getWrappedObject()
					)
				);
			}
		}

		Assertions.assertEquals(69, count);

		System.out.println();

	}

	/****************************************************************
	 *
	 ****************************************************************/
	testMultipleQueries() {

		const queryString = TestCFWQueryParsing.sourceString+" | distinct FIRSTNAME ;"
							+TestCFWQueryParsing.sourceString+" | distinct LIKES_TIRAMISU ";

		const tokenizer = new CFWQueryTokenizer(queryString, true, true)
				 .keywords("AND", "OR", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("testMultipleQueries", results);

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		const queryList = parser.parse();

		Assertions.assertEquals(2, queryList.size());

		//------------------------
		// Execute Queries

		let index = 1;
		for(const query of queryList) {

			query.setContext(TestCFWQueryParsing.queryContext);

			System.out.println("-------- Query "+index+" ----------");
			const commandList = query.getCopyOfCommandList();

			Assertions.assertEquals(2, commandList.size());

			query.execute(-1, false);

			const queue = query.getLastQueue();
			let count = 0;
			while(!query.isFullyDrained()) {

				while(!queue.isEmpty()) {
					count++;
					System.out.println(
						CFW.JSON.toJSON(
							queue.poll().getWrappedObject()
						)
					);
				}
			}
			if(index === 1) {
				Assertions.assertEquals(44, count);
			}else {
				Assertions.assertEquals(2, count);
			}

			index++;
		}


	}


	/****************************************************************
	 *
	 ****************************************************************/
	testArray() {

		const queryString = TestCFWQueryParsing.sourceString+" | dedup FIRSTNAME, LASTNAME, LIKES_TIRAMISU, TIME";

		const tokenizer = new CFWQueryTokenizer(queryString, true, true)
				 .keywords("AND", "OR", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("testArray", results);

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		const queryList = parser.parse();

		Assertions.assertEquals(1, queryList.size());

		//------------------------
		// Execute Query

		const query = queryList.get(0);
		query.setContext(TestCFWQueryParsing.queryContext);
		const commandList = query.getCopyOfCommandList();

		Assertions.assertEquals(2, commandList.size());

		query.execute(-1, false);

		const queue = query.getLastQueue();
		let count = 0;
		while(!query.isFullyDrained()) {

			while(!queue.isEmpty()) {
				count++;
				System.out.println(
					CFW.JSON.toJSON(
						queue.poll().getWrappedObject()
					)
				);
			}
		}

		Assertions.assertEquals(100, count);

		System.out.println();


	}

	/****************************************************************
	 *
	 ****************************************************************/
	testArraySquareBraces() {

		const queryString = TestCFWQueryParsing.sourceString+" | display as=table titlefields=[FIRSTNAME, LASTNAME, LIKES_TIRAMISU, TIME]";

		const tokenizer = new CFWQueryTokenizer(queryString, true, true)
				 .keywords("AND", "OR", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("testArray", results);

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		const queryList = parser.parse();

		Assertions.assertEquals(1, queryList.size());

		//------------------------
		// Execute Query

		const query = queryList.get(0);
		query.setContext(TestCFWQueryParsing.queryContext);
		const commandList = query.getCopyOfCommandList();

		Assertions.assertEquals(2, commandList.size());

		query.execute(-1, false);

		const queue = query.getLastQueue();
		let count = 0;
		while(!query.isFullyDrained()) {

			while(!queue.isEmpty()) {
				count++;
				System.out.println(
					CFW.JSON.toJSON(
						queue.poll().getWrappedObject()
					)
				);
			}
		}

		Assertions.assertEquals(100, count);

		System.out.println();


	}

	/****************************************************************
	 *
	 ****************************************************************/
	testArrayAccess() {

		const queryString = TestCFWQueryParsing.sourceString+" | set ARRAY_A=[1,2,3]  ARRAY_ACCESS=ARRAY_A[0]";

		const tokenizer = new CFWQueryTokenizer(queryString, true, true)
				 .keywords("AND", "OR", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("testArrayAccess", results);

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		const queryList = parser.parse();
		Assertions.assertEquals(1, queryList.size());

		//------------------------
		// Execute Query

		const query = queryList.get(0);
		query.setContext(TestCFWQueryParsing.queryContext);
		const commandList = query.getCopyOfCommandList();

		Assertions.assertEquals(2, commandList.size());

		query.execute(-1, false);

		const queue = query.getLastQueue();
		let count = 0;
		while(!query.isFullyDrained()) {

			while(!queue.isEmpty()) {
				count++;
				System.out.println(
					CFW.JSON.toJSON(
						queue.poll().getWrappedObject()
					)
				);
			}
		}

		Assertions.assertEquals(100, count);

		System.out.println();


	}


	/****************************************************************
	 *
	 ****************************************************************/
	testArrayWithBinaryExpression() {

		const object = new JsonObject();
		object.addProperty("myString", "testString");
		object.addProperty("myNumber", 33);

		const enhanced = new EnhancedJsonObject(object);

		let evaluationResult;
		let parsedParts;
		let parsedPart;
		//-------------------------------------------------
		// Test Parsing Expressions
		const queryString = "[ 42, myString == 'testString', myNumber < 999, 3 * myNumber  ] ";

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		parsedParts = parser.parseQueryParts();
		Assertions.assertEquals(1, parsedParts.size());

		parsedPart = parsedParts.get(0);
		Assertions.assertTrue(parsedPart instanceof QueryPartArray);

		System.out.println("===== testArrayWithBinaryExpression Debug  =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(parsedPart.createDebugObject(enhanced)) );

		//-------------------------------------------------
		// Test Evaluate == Expression
		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isJsonArray());

		const resultArray = evaluationResult.getAsJsonArray();
		System.out.println("===== testArrayWithBinaryExpression Array  =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(resultArray) );

		Assertions.assertEquals(42, resultArray.get(0).getAsInt());
		Assertions.assertEquals(true, resultArray.get(1).getAsBoolean());
		Assertions.assertEquals(true, resultArray.get(2).getAsBoolean());
		Assertions.assertEquals(99, resultArray.get(3).getAsInt());
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testArraysWithinArrays() {

		const object = new JsonObject();
		object.addProperty("myString", "testString");
		object.addProperty("myNumber", 33);

		const enhanced = new EnhancedJsonObject(object);

		let evaluationResult;
		let parsedParts;
		let parsedPart;
		//-------------------------------------------------
		// Test Parsing Expressions
		const queryString = "[[], [1] ,[1,2], 42 , [3,\"3\", '3']] ";

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		parsedParts = parser.parseQueryParts();
		Assertions.assertEquals(1, parsedParts.size());

		parsedPart = parsedParts.get(0);
		Assertions.assertTrue(parsedPart instanceof QueryPartArray);

		System.out.println("===== testArraysWithinArrays Debug  =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(parsedPart.createDebugObject(enhanced)) );

		//-------------------------------------------------
		// Test Evaluate == Expression
		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isJsonArray());

		const resultArray = evaluationResult.getAsJsonArray();
		System.out.println("===== testArraysWithinArrays Array  =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(resultArray) );

		Assertions.assertEquals(5, resultArray.size());
		Assertions.assertEquals(0, resultArray.get(0).getAsJsonArray().size());
		Assertions.assertEquals(1, resultArray.get(1).getAsJsonArray().size());
		Assertions.assertEquals(2, resultArray.get(2).getAsJsonArray().size());
		Assertions.assertEquals(42, resultArray.get(3).getAsInt());
		Assertions.assertEquals(3, resultArray.get(4).getAsJsonArray().size());


	}


	/****************************************************************
	 *
	 ****************************************************************/
	testBinaryExpression() {

		const object = new JsonObject();
		object.addProperty("myString", "testString");
		object.addProperty("myNumber", 33);

		const enhanced = new EnhancedJsonObject(object);

		let evaluationResult;
		let parsedParts;
		let parsedPart;
		//-------------------------------------------------
		// Test Parsing Expressions
		const queryString = "myString==testString   myString!='testString'  22>=myNumber   myNumber<='44'   3 * myNumber   10^5 ";

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		parsedParts = parser.parseQueryParts();
		//System.out.println("============= testBinaryExpression parsedPart ===============");
		//System.out.println( CFW.JSON.toJSON(parsedPart.createDebugObject(enhanced)) );

		Assertions.assertEquals(6, parsedParts.size());

		let i = 0;
		parsedPart = parsedParts.get(i++);
		Assertions.assertTrue(parsedPart instanceof QueryPartBinaryExpression);

		//-------------------------------------------------
		// Test Evaluate == Expression
		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());
		Assertions.assertTrue(evaluationResult.getAsBoolean());

		//-------------------------------------------------
		// Test Evaluate != Expression
		parsedPart = parsedParts.get(i++);
		Assertions.assertTrue(parsedPart instanceof QueryPartBinaryExpression);

		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());
		Assertions.assertFalse(evaluationResult.getAsBoolean());

		//-------------------------------------------------
		// Test Evaluate >= Expression
		parsedPart = parsedParts.get(i++);
		Assertions.assertTrue(parsedPart instanceof QueryPartBinaryExpression);

		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());
		Assertions.assertFalse(evaluationResult.getAsBoolean());

		//-------------------------------------------------
		// Test Evaluate <= Expression
		parsedPart = parsedParts.get(i++);
		Assertions.assertTrue(parsedPart instanceof QueryPartBinaryExpression);

		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());
		Assertions.assertTrue(evaluationResult.getAsBoolean());

		//-------------------------------------------------
		// Test Evaluate * Expression (multiply)
		parsedPart = parsedParts.get(i++);
		Assertions.assertTrue(parsedPart instanceof QueryPartBinaryExpression);

		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isInteger());
		Assertions.assertEquals(99, evaluationResult.getAsInteger());

		//-------------------------------------------------
		// Test Evaluate ^ Expression (power)
		parsedPart = parsedParts.get(i++);
		Assertions.assertTrue(parsedPart instanceof QueryPartBinaryExpression);

		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isInteger());
		Assertions.assertEquals(100000, evaluationResult.getAsInteger());
	}


	/****************************************************************
	 *
	 ****************************************************************/
	testBinaryExpressionKeywords() {

		const object = new JsonObject();
		object.addProperty("myString", "testString");
		object.addProperty("myNumber", 33);

		const enhanced = new EnhancedJsonObject(object);

		let evaluationResult;
		let parsedParts;
		let queryString;
		let binaryExpression;
		let parser;

		//-------------------------------------------------
		// Test Parsing OR Expressions
		queryString = "myString==notEqualString OR myNumber>22 ";

		parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true)
				.enableTracing(true);

		parsedParts = parser.parseQueryParts();

		System.out.println("===== parsedParts OR =====");
		System.out.println(CFW.JSON.toJSONPrettyDebugOnly(parser.getTraceResults()));

		Assertions.assertEquals(1, parsedParts.size());

		binaryExpression = parsedParts.get(0);
		System.out.println("===== binaryExpression Debug OR =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(binaryExpression.createDebugObject(enhanced)) );


		Assertions.assertTrue(binaryExpression instanceof QueryPartBinaryExpression);

		//-------------------------------------------------
		// Test Evaluate OR Expression
		evaluationResult = (binaryExpression).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());
		Assertions.assertTrue(evaluationResult.getAsBoolean());


		//-------------------------------------------------
		// Test Parsing AND Expressions
		queryString = "myString==notEqualString and myNumber>22 ";

		parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true)
				.enableTracing(true);

		parsedParts = parser.parseQueryParts();

		System.out.println("===== parsedParts AND =====");
		System.out.println(CFW.JSON.toJSONPrettyDebugOnly(parser.getTraceResults()));

		Assertions.assertEquals(1, parsedParts.size());

		binaryExpression = parsedParts.get(0);
		System.out.println("===== binaryExpression Debug AND =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(binaryExpression.createDebugObject(enhanced)) );


		Assertions.assertTrue(binaryExpression instanceof QueryPartBinaryExpression);

		//-------------------------------------------------
		// Test Evaluate AND Expression
		evaluationResult = (binaryExpression).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());
		Assertions.assertFalse(evaluationResult.getAsBoolean());

		//-------------------------------------------------
		// Test Parsing AND Expressions
		queryString = "not myNumber<22 ";

		parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true)
				.enableTracing(true);

		parsedParts = parser.parseQueryParts();

		System.out.println("===== parsedParts NOT =====");
		System.out.println(CFW.JSON.toJSONPrettyDebugOnly(parser.getTraceResults()));

		Assertions.assertEquals(1, parsedParts.size());

		binaryExpression = parsedParts.get(0);
		System.out.println("===== binaryExpression Debug NOT =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(binaryExpression.createDebugObject(enhanced)) );


		Assertions.assertTrue(binaryExpression instanceof QueryPartBinaryExpression);

		//-------------------------------------------------
		// Test Evaluate AND Expression
		evaluationResult = (binaryExpression).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());
		Assertions.assertTrue(evaluationResult.getAsBoolean());
	}


	/****************************************************************
	 *
	 ****************************************************************/
	testGroupWithBinaryExpression() {

		const object = new JsonObject();
		object.addProperty("myString", "testString");
		object.addProperty("myNumber", 33);

		const enhanced = new EnhancedJsonObject(object);

		let evaluationResult;
		let parsedPart;
		let parsedParts;
		//-------------------------------------------------
		// Test Parsing Expressions
		const queryString = " ( myString == 'testString' ( myNumber < 999 OR myString=='not my string') ) ";

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		parsedParts = parser.parseQueryParts();
		Assertions.assertEquals(1, parsedParts.size());
		parsedPart = parsedParts.get(0);
		Assertions.assertTrue(parsedPart instanceof QueryPartGroup);

		System.out.println("===== testGroupWithBinaryExpression Debug  =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(parsedPart.createDebugObject(enhanced)) );


		//-------------------------------------------------
		// Test Evaluate == Expression
		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());

		Assertions.assertEquals(true, evaluationResult.getAsBoolean());
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testGroupWithBinaryExpression2() {

		const object = new JsonObject();
		object.addProperty("myString", "testString");
		object.addProperty("myNumber", 33);

		const enhanced = new EnhancedJsonObject(object);

		let evaluationResult;
		let parsedPart;
		let parsedParts;
		//-------------------------------------------------
		// Test Parsing Expressions
		const queryString = " ( ( myNumber < 999 OR myString=='not my string') myString == 'testString' ) ";

		const parser = new CFWQueryParser(queryString, true, TestCFWQueryParsing.queryContext, true);

		parsedParts = parser.parseQueryParts();
		Assertions.assertEquals(1, parsedParts.size());
		parsedPart = parsedParts.get(0);
		Assertions.assertTrue(parsedPart instanceof QueryPartGroup);

		System.out.println("===== testGroupWithBinaryExpression Debug  =====");
		System.out.println( CFW.JSON.toJSONPrettyDebugOnly(parsedPart.createDebugObject(enhanced)) );

		//-------------------------------------------------
		// Test Evaluate == Expression
		evaluationResult = (parsedPart).determineValue(enhanced);

		Assertions.assertTrue(evaluationResult.isBoolean());

		Assertions.assertEquals(true, evaluationResult.getAsBoolean());
	}
}

registerTests(TestCFWQueryParsing, {
	beforeAll: ["beforeAll"]
	, afterAll: ["afterAll"]
	, tests: [
		"testSimpleSourceQuery"
		, "testPipedCommands"
		, "testMultipleQueries"
		, "testArray"
		, "testArraySquareBraces"
		, "testArrayAccess"
		, "testArrayWithBinaryExpression"
		, "testArraysWithinArrays"
		, "testBinaryExpression"
		, "testBinaryExpressionKeywords"
		, "testGroupWithBinaryExpression"
		, "testGroupWithBinaryExpression2"
	]
});
