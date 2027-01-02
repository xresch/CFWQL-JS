/**************************************************************************************************************
 * Tests for the tokenizer, taken over from the class TestCFWQueryTokenizer of the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFW, CFWQueryContext, CFWQueryTokenType, CFWQueryTokenizer, FeatureQuery, Instant, System } from "../support/cfwquery.js";
import { Assertions, registerTests } from "../support/JUnit.js";


export class TestCFWQueryTokenizer {


	/****************************************************************
	 *
	 ****************************************************************/
	static context = new CFWQueryContext();

	static jsonTestData = null;
	static PACKAGE = "com.xresch.cfw.tests.features.query.testdata";

	static setup() {

		const feature = new FeatureQuery();
		feature.register();

		CFW.Files.addAllowedPackage(TestCFWQueryTokenizer.PACKAGE);
		TestCFWQueryTokenizer.jsonTestData =	CFW.Files.readPackageResource(TestCFWQueryTokenizer.PACKAGE, "SourceJsonTestdata.json");
		TestCFWQueryTokenizer.jsonTestData = TestCFWQueryTokenizer.jsonTestData.replaceAll("'", "\'");


		TestCFWQueryTokenizer.context.setEarliest(new Instant().minus(1000*60*30).getMillis());
		TestCFWQueryTokenizer.context.setLatest(new Instant().getMillis());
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
	testTokenizerSingleCharacter() {


		const tokenizer = new CFWQueryTokenizer(" c ", true, true);

		const results = tokenizer.getAllTokens();
		this.printResults("testTokenizerSingleCharacter", results);

		const i = 0;
		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(i).type());
		Assertions.assertEquals("c", 									results.get(i).value());
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testTokenizerBasics() {


		const tokenizer = new CFWQueryTokenizer(" c hello \"double quotes\" 'single quotes' 423 -33.431 true '42' false null ", true, true);

		const results = tokenizer.getAllTokens();
		this.printResults("Basic Test", results);

		let i = 0;
		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(i).type());
		Assertions.assertEquals("c", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(++i).type());
		Assertions.assertEquals("hello", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("double quotes", 						results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("single quotes",						results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(++i).type());
		Assertions.assertEquals("423", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_MINUS,		results.get(++i).type());
		Assertions.assertEquals("-", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER,		results.get(++i).type());
		Assertions.assertEquals("33.431", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_BOOLEAN, 		results.get(++i).type());
		Assertions.assertEquals("true", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("42", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_BOOLEAN, 		results.get(++i).type());
		Assertions.assertEquals("false", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.NULL, 				results.get(++i).type());
		Assertions.assertEquals("null", 								results.get(i).value());
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testTokenizerNumbers() {


		const tokenizer = new CFWQueryTokenizer(" -1 1234 \"5678\" 42.90 -71.55555551 321;", true, true);

		const results = tokenizer.getAllTokens();
		this.printResults("Basic Test", results);

		let i = 0;
		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_MINUS, 		results.get(i).type());
		Assertions.assertEquals("-", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(++i).type());
		Assertions.assertEquals("1", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(++i).type());
		Assertions.assertEquals("1234", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("5678", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(++i).type());
		Assertions.assertEquals("42.90", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_MINUS, 		results.get(++i).type());
		Assertions.assertEquals("-", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(++i).type());
		Assertions.assertEquals("71.55555551", 						results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(++i).type());
		Assertions.assertEquals("321", 									results.get(i).value());
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testTokenizerSplit() {

		const tokenizer = new CFWQueryTokenizer("001 | part ABC | \"double quotes\" ", true, true)
				 .splitBy("[\\|]");

		const results = tokenizer.getAllTokens();
		this.printResults("Split Test", results);

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(0).type());
		Assertions.assertEquals( "001", 								results.get(0).value());

		Assertions.assertEquals(CFWQueryTokenType.SPLIT, 				results.get(1).type());
		Assertions.assertEquals("|", 									results.get(1).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(2).type());
		Assertions.assertEquals("part", 								results.get(2).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(3).type());
		Assertions.assertEquals("ABC", 									results.get(3).value());

		Assertions.assertEquals(CFWQueryTokenType.SPLIT, 				results.get(4).type());
		Assertions.assertEquals("|", 									results.get(4).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(5).type());
		Assertions.assertEquals("double quotes", 						results.get(5).value());

	}

	/****************************************************************
	 *
	 ****************************************************************/
	testTokenizerQuotesAndBackticks() {

		const tokenizer = new CFWQueryTokenizer(
				  " 'single quotes'"
				+ " 'escaped single \\' quote' "
				+ " 'single quote with double \" quote'"
				+ " \"double quotes\""
				+ " \"escaped double \\\" quote\""
				+ " \"double quotes with single ' quote\""
				+ " `backticked text`"
				+ " `escaped back \\` tick`"
				+ " `backticks with single ' and double \" quote`"
				, true,
				true);

		const results = tokenizer.getAllTokens();
		this.printResults("Split Test", results);

		let i = 0;
		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 	results.get(i).type());
		Assertions.assertEquals("single quotes", 						results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("escaped single \' quote", 				results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("single quote with double \" quote", 	results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("double quotes", 						results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("escaped double \" quote", 				results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(++i).type());
		Assertions.assertEquals("double quotes with single ' quote", 	results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_BACKTICKS, 		results.get(++i).type());
		Assertions.assertEquals("backticked text", 						results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_BACKTICKS, 		results.get(++i).type());
		Assertions.assertEquals("escaped back ` tick", 						results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_BACKTICKS, 		results.get(++i).type());
		Assertions.assertEquals("backticks with single ' and double \" quote", 	results.get(i).value());
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testTokenizerKeywordsCaseSensitive() {

		const tokenizer = new CFWQueryTokenizer(" \"my string\" AND 'another string' OR identifier_A NOT 42 and functionName(param)", true, true)
				 .keywords("AND", "OR", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("Keywords Case Sensitive Test", results);

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(0).type());
		Assertions.assertEquals("my string", 							results.get(0).value());

		Assertions.assertEquals(CFWQueryTokenType.KEYWORD, 				results.get(1).type());
		Assertions.assertEquals("AND", 									results.get(1).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 	results.get(2).type());
		Assertions.assertEquals("another string", 						results.get(2).value());

		Assertions.assertEquals(CFWQueryTokenType.KEYWORD, 				results.get(3).type());
		Assertions.assertEquals("OR", 									results.get(3).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(4).type());
		Assertions.assertEquals("identifier_A", 						results.get(4).value());

		Assertions.assertEquals(CFWQueryTokenType.KEYWORD, 				results.get(5).type());
		Assertions.assertEquals("NOT", 									results.get(5).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(6).type());
		Assertions.assertEquals("42", 									results.get(6).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(7).type());
		Assertions.assertEquals("and", 									results.get(7).value());

		Assertions.assertEquals(CFWQueryTokenType.FUNCTION_NAME, 		results.get(8).type());
		Assertions.assertEquals("functionName", 						results.get(8).value());
	}

	/****************************************************************
	 *
	 ****************************************************************/
	testTokenizerKeywordsCaseInsensitive() {

		const tokenizer = new CFWQueryTokenizer(" \"my string\" and 'another string' OR identifier NOT 42 and", false, true)
				 .keywords("AND", "or", "NOT");

		const results = tokenizer.getAllTokens();
		this.printResults("Keywords Case Insensitive Test", results);

		Assertions.assertEquals(CFWQueryTokenType.TEXT_DOUBLE_QUOTES, 	results.get(0).type());
		Assertions.assertEquals("my string", 							results.get(0).value());

		Assertions.assertEquals(CFWQueryTokenType.KEYWORD, 				results.get(1).type());
		Assertions.assertEquals("and",									results.get(1).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 	results.get(2).type());
		Assertions.assertEquals("another string", 						results.get(2).value());

		Assertions.assertEquals(CFWQueryTokenType.KEYWORD,				results.get(3).type());
		Assertions.assertEquals("OR", 									results.get(3).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(4).type());
		Assertions.assertEquals("identifier", 							results.get(4).value());

		Assertions.assertEquals(CFWQueryTokenType.KEYWORD, 				results.get(5).type());
		Assertions.assertEquals("NOT", 									results.get(5).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_NUMBER, 		results.get(6).type());
		Assertions.assertEquals("42", 									results.get(6).value());

		Assertions.assertEquals(CFWQueryTokenType.KEYWORD, 				results.get(7).type());
		Assertions.assertEquals("and", 									results.get(7).value());

	}

	/****************************************************************
	 *
	 ****************************************************************/
	testTokenizerSignsAndOperators() {

		const tokenizer = new CFWQueryTokenizer(" , () [] +- */ ! &| <> = != <= >= . ; == ", false, true);

		const results = tokenizer.getAllTokens();
		this.printResults("Keywords Case Insensitive Test", results);

		let i = 0;

		Assertions.assertEquals(CFWQueryTokenType.SIGN_COMMA, 			results.get(i).type());
		Assertions.assertEquals(",", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.SIGN_BRACE_ROUND_OPEN, 		results.get(++i).type());
		Assertions.assertEquals("(",									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.SIGN_BRACE_ROUND_CLOSE, 	results.get(++i).type());
		Assertions.assertEquals(")", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.SIGN_BRACE_SQUARE_OPEN, 		results.get(++i).type());
		Assertions.assertEquals("[",									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.SIGN_BRACE_SQUARE_CLOSE, 	results.get(++i).type());
		Assertions.assertEquals("]", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_PLUS,		results.get(++i).type());
		Assertions.assertEquals("+", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_MINUS, 		results.get(++i).type());
		Assertions.assertEquals("-", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_MULTIPLY, 	results.get(++i).type());
		Assertions.assertEquals("*", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_DIVIDE, 		results.get(++i).type());
		Assertions.assertEquals("/", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_NOT, 		results.get(++i).type());
		Assertions.assertEquals("!", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_AND, 		results.get(++i).type());
		Assertions.assertEquals("&", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_OR, 			results.get(++i).type());
		Assertions.assertEquals("|", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_LOWERTHEN, 	results.get(++i).type());
		Assertions.assertEquals("<", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_GREATERTHEN, results.get(++i).type());
		Assertions.assertEquals(">", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_EQUAL, 		results.get(++i).type());
		Assertions.assertEquals("=", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_EQUAL_NOT, 	results.get(++i).type());
		Assertions.assertEquals("!=", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_EQUAL_OR_LOWER, results.get(++i).type());
		Assertions.assertEquals("<=", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_EQUAL_OR_GREATER, 	results.get(++i).type());
		Assertions.assertEquals(">=", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_DOT, 		results.get(++i).type());
		Assertions.assertEquals(".", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.SIGN_SEMICOLON, 		results.get(++i).type());
		Assertions.assertEquals(";", 									results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_EQUAL_EQUAL, results.get(++i).type());
		Assertions.assertEquals("==", 									results.get(i).value());
	}


	/****************************************************************
	 *
	 ****************************************************************/
	testSourceSyntax() {

		const tokenizer = new CFWQueryTokenizer("source json data=\'"+TestCFWQueryTokenizer.jsonTestData+"\' ", false, true);
		System.out.println("source json data=\""+TestCFWQueryTokenizer.jsonTestData+"\"");


		const results = tokenizer.getAllTokens();
		this.printResults("testSourceSyntax", results);

		let i = 0;

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(i).type());
		Assertions.assertEquals("source", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(++i).type());
		Assertions.assertEquals("json", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.LITERAL_STRING, 		results.get(++i).type());
		Assertions.assertEquals("data", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.OPERATOR_EQUAL, 		results.get(++i).type());
		Assertions.assertEquals("=", 								results.get(i).value());

		Assertions.assertEquals(CFWQueryTokenType.TEXT_SINGLE_QUOTES, 		results.get(++i).type());
		//Assertions.assertEquals("[1,2,3]", 								results.get(i).value());
	}

}

registerTests(TestCFWQueryTokenizer, {
	beforeAll: ["setup"]
	, afterAll: []
	, tests: [
		"testTokenizerSingleCharacter"
		, "testTokenizerBasics"
		, "testTokenizerNumbers"
		, "testTokenizerSplit"
		, "testTokenizerQuotesAndBackticks"
		, "testTokenizerKeywordsCaseSensitive"
		, "testTokenizerKeywordsCaseInsensitive"
		, "testTokenizerSignsAndOperators"
		, "testSourceSyntax"
	]
});
