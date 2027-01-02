/**************************************************************************************************************
 * Tests for the old tokenizer, taken over from the class TestTokenizerOld of the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { ArrayList, ParseException, QuoteSensitiveTokenizer, System } from "../support/cfwquery.js";
import { Assertions, registerTests } from "../support/JUnit.js";


export class TestTokenizerOld {

	testTokenizeIgnoreDoubleQuotedText() {

		const delimiter = new ArrayList();
		delimiter.add('|');

		const tokenizer = new QuoteSensitiveTokenizer(" find User where text=\"this is | a piped text\" "
			+ "||||grep \"2\""
			+ "| table test, bla, blub "
			+ "| singlebackslash \" dont split this  \\\" | \\\" dont split this \" "
			+ "| multibackslash \"split this \\\\\" | \"split this\" "
			);

		try {

			const tokensArray = tokenizer.getTokensbyDelimiters(delimiter);

			System.out.println("============= testTokenizeIgnoreDoubleQuotedText =============");

			for(const token of tokensArray) {
				System.out.println(token.getText());
			}

			Assertions.assertEquals("find User where text=\"this is | a piped text\"", tokensArray.get(0).getText());
			Assertions.assertEquals("grep \"2\"", tokensArray.get(1).getText());
			Assertions.assertEquals("table test, bla, blub", tokensArray.get(2).getText());
			Assertions.assertEquals("singlebackslash \" dont split this  \\\" | \\\" dont split this \"", tokensArray.get(3).getText());
			Assertions.assertEquals("multibackslash \"split this \\\\\"", tokensArray.get(4).getText());
			Assertions.assertEquals("\"split this\"", tokensArray.get(5).getText());

		}catch(e) {
if(e instanceof ParseException) {
			// TODO Auto-generated catch block
			e.printStackTrace();
		}else { throw e; }
}

	}

	testTokenizeIgnoreSingleQuotedText() {

		const delimiters = new ArrayList();
		delimiters.add('|');

		const tokenizer = new QuoteSensitiveTokenizer(" find User where text='this is | a piped text' "
		+ "||||grep '2'"
		+ "| table test, bla, blub "
		+ "| singlebackslash ' dont split this  \\' | \\' dont split this ' "
		+ "| multibackslash 'split this \\\\' | 'split this'"
		+ "|'Check no space between delimiter and quote' "
		);

		try {
			const tokensArray = tokenizer.getTokenStringsbyDelimiters(delimiters);

			System.out.println("============= testTokenizeIgnoreSingleQuotedText =============");

			for(const token of tokensArray) {
				System.out.println(token);
			}

			Assertions.assertEquals("find User where text='this is | a piped text'", tokensArray.get(0));
			Assertions.assertEquals("grep '2'", tokensArray.get(1));
			Assertions.assertEquals("table test, bla, blub", tokensArray.get(2));
			Assertions.assertEquals("singlebackslash ' dont split this  \\' | \\' dont split this '", tokensArray.get(3));
			Assertions.assertEquals("multibackslash 'split this \\\\'", tokensArray.get(4));
			Assertions.assertEquals("'split this'", tokensArray.get(5));

		}catch(e) {
if(e instanceof ParseException) {
			// TODO Auto-generated catch block
			e.printStackTrace();
		}else { throw e; }
}

	}

	testTokenizeNoSpaceBeforeAndAfterDelimiter() {

		const delimiters = new ArrayList();
		delimiters.add('|');

		const tokenizer = new QuoteSensitiveTokenizer("find User"
		+ "|grep '2'"
		+ "|'Check no space between delimiter and quote'"
		);

		try {
			const tokensArray = tokenizer.getTokenStringsbyDelimiters(delimiters);

			System.out.println("============= testTokenizeNoSpaceBeforeAndAfterDelimiter =============");

			for(const token of tokensArray) {
				System.out.println(token);
			}

			Assertions.assertEquals("find User", tokensArray.get(0));
			Assertions.assertEquals("grep '2'", tokensArray.get(1));
			Assertions.assertEquals("'Check no space between delimiter and quote'", tokensArray.get(2));

		}catch(e) {
if(e instanceof ParseException) {
			// TODO Auto-generated catch block
			e.printStackTrace();
		}else { throw e; }
}

	}

}

registerTests(TestTokenizerOld, {
	beforeAll: []
	, afterAll: []
	, tests: [
		"testTokenizeIgnoreDoubleQuotedText"
		, "testTokenizeIgnoreSingleQuotedText"
		, "testTokenizeNoSpaceBeforeAndAfterDelimiter"
	]
});
