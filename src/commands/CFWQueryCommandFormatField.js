/**************************************************************************************************************
 * The command formatfield: sets the formats of fields, for example separators, units or thresholds.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { AutocompleteList } from "../core/autocomplete/AutocompleteList.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonArray, JsonNull } from "../runtime/gson/Gson.js";
import { ArrayList, TreeMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaEnum } from "../runtime/java/JavaEnum.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";
import { JavaUtils, StringBuilder } from "../runtime/java/JavaUtils.js";

export class FieldFormatterName extends JavaEnum {
	  static ALIGN = new FieldFormatterName("ALIGN", 0);
	 static BOOLEAN = new FieldFormatterName("BOOLEAN", 1);
	 static CSS = new FieldFormatterName("CSS", 2);
	 static CASE = new FieldFormatterName("CASE", 3);
	 static DATE = new FieldFormatterName("DATE", 4);
	 static DECIMALS = new FieldFormatterName("DECIMALS", 5);
	 static DURATION = new FieldFormatterName("DURATION", 6);
	 static INDICATOR = new FieldFormatterName("INDICATOR", 7);
	 static LINK = new FieldFormatterName("LINK", 8);
	 static LIST = new FieldFormatterName("LIST", 9);
	 static LOWERCASE = new FieldFormatterName("LOWERCASE", 10);
	 static NONE = new FieldFormatterName("NONE", 11);
	 static NUMBER = new FieldFormatterName("NUMBER", 12);
	 static PERCENT = new FieldFormatterName("PERCENT", 13);
	 static POSTFIX = new FieldFormatterName("POSTFIX", 14);
	 static PREFIX = new FieldFormatterName("PREFIX", 15);
	 static SEPARATORS = new FieldFormatterName("SEPARATORS", 16);
	 static SHOWNULLS = new FieldFormatterName("SHOWNULLS", 17);
	 static SPECIAL = new FieldFormatterName("SPECIAL", 18);
	 static THOUSANDS = new FieldFormatterName("THOUSANDS", 19);
	 static THRESHOLD = new FieldFormatterName("THRESHOLD", 20);
	 static TIMESTAMP = new FieldFormatterName("TIMESTAMP", 21);
	 static UPPERCASE = new FieldFormatterName("UPPERCASE", 22);
	 static WHITESPACE = new FieldFormatterName("WHITESPACE", 23);

}

/***********************************************************************************************
 *
 ***********************************************************************************************/
export class FormatterDefinition {

	formatName = null;
	description = null;
	_example = null;

	// Array of formatter parameters, each param definition must have 3 entries in the array
	// [
	//		[<paramName>, <defaultValue>, <description>]
	// ]
	formatterParameters = null;

	/****************************************
	 *
	 ****************************************/
	constructor(formatName, description, formatterParameters) {
		this.formatName = formatName.toLowerCase();
		this.description = description;
		this.formatterParameters = formatterParameters;
	}

	/****************************************
	 *
	 ****************************************/
	example(example) {
		this._example = example;
		return this;
	}

	/****************************************
	 *
	 ****************************************/
	getSyntax() {
		const builder = new StringBuilder();
		builder.append("['"+this.formatName+"'");
		for(const paramDefinition of this.formatterParameters) {
			builder.append(", "+paramDefinition[0]);
		}
		builder.append("]");

		return builder.toString();
	}

	/****************************************
	 *
	 ****************************************/
	getAutocompleteDefaultValues() {
		const builder = new StringBuilder();
		builder.append("['"+this.formatName+"'");
		for(const paramDefinition of this.formatterParameters) {
			const defaultValue = paramDefinition[1];
			if((typeof defaultValue === "boolean") || JavaUtils.isNumber(defaultValue) ) {
				builder.append(", "+paramDefinition[1]);
			}else {
				builder.append(", \""+paramDefinition[1]+"\"");
			}
		}
		builder.append("]");

		return builder.toString();
	}

	/****************************************
	 *
	 ****************************************/
	getHTMLDocumentation() {

		const builder = new StringBuilder();

		builder.append("<h3 class=\"toc-hidden\">"+this.formatName+"</h3>");

		//---------------------------
		// Add Syntax
		builder.append("<p><b>Syntax:&nbsp;</b>"+this.getSyntax() );

		//---------------------------
		// Add Description
		builder.append("<p><b>Description:&nbsp;</b>"+this.description+"</p>");

		//---------------------------
		// Add Description
		builder.append("<p><b>Parameters:&nbsp;</b></p>")
			   .append("<ul>");

		for(const paramDefinition of this.formatterParameters) {
			builder.append("<li><b>"+paramDefinition[0]+":&nbsp;</b>"+paramDefinition[2]+" (Default: '"+paramDefinition[1]+"')</li>");
		}

		builder.append("</ul>");

		if(this._example != null) {
			builder.append("<p><b>Example:&nbsp;</b></p>");
			builder.append("<pre><code class=\"language-cfwquery\">"+CFW.Security.escapeHTMLEntities(this._example)+"</code></pre>");
		}

		return builder.toString();
	}

	/****************************************
	 *
	 ****************************************/
	manifestTheMightyFormatterArray(fieldFormats, fieldname, formatterArray = null) {

		//-----------------------------------------
		// Prepare Array of Arrays
		let formatterElement = fieldFormats.get(fieldname);

		if(formatterElement == null) {
			formatterElement = new JsonArray();
			fieldFormats.add(fieldname, formatterElement);
		}

		const arrayOfFormatterDefinitions = formatterElement.getAsJsonArray();

		//-----------------------------------------
		// Prepare Array
		if(formatterArray == null) {  	formatterArray = new JsonArray(); }

		if(formatterArray.isEmpty()) {	formatterArray.add(this.formatName); }

		const firstElement = formatterArray.get(0);

		if(!firstElement.isJsonPrimitive()
		|| !firstElement.getAsJsonPrimitive().isString()
		|| !(firstElement.getAsString().toLowerCase() === this.formatName)
		) {
			throw new ParseException("Unknown value for formatter: "+firstElement.getAsString(), -1);
		}
		//-----------------------------------------
		//Add default values for missing parameters
		for(let i = formatterArray.size(); i <= this.formatterParameters.length;i++) {
			const defaultValue = this.formatterParameters[i-1][1];

			if(defaultValue == null) {
				formatterArray.add(JsonNull.INSTANCE);
			}else if((typeof defaultValue === "string")) {
				formatterArray.add(defaultValue);
			}else if(JavaUtils.isNumber(defaultValue)) {
				formatterArray.add(defaultValue);
			}else if((typeof defaultValue === "boolean")) {
				formatterArray.add(defaultValue);
			}else {
				throw new ParseException("Dear Developer, the type is not supported for formatter parameters default value.", -1);
			}
		}

		arrayOfFormatterDefinitions.add(formatterArray);

	}

}

export class CFWQueryCommandFormatField extends CFWQueryCommand {

	static COMMAND_NAME = "formatfield";

	static FORMATTER_NAME_EA_STERE_GGS = "EA"+"STERE"+"GGS";

	assignmentParts = new ArrayList();


	// Key: FormatterName Value: FormatterDefinition
	static formatterDefinitionArray = new TreeMap();

	/***********************************************************************************************
	 * Static initialize of Formatters
	 ***********************************************************************************************/
	static {
		const instance = new CFWQueryCommandFormatField(null);

		//------------------------------------------------
		// Ea-ster E-ggs
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(CFWQueryCommandFormatField.FORMATTER_NAME_EA_STERE_GGS,
			new FormatterDefinition(
				CFWQueryCommandFormatField.FORMATTER_NAME_EA_STERE_GGS,
				"Adds ea-ster e-ggs to the values.",
				[]
			).example(
				 "#add those ea-ster e-ggs."
				+"\r\n| source random | formatfield FIRSTNAME=ea"+"stere"+"ggs"
			)
		);

		//------------------------------------------------
		// Align
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.ALIGN.toString(),
			new FormatterDefinition(
				FieldFormatterName.ALIGN.toString(),
				"Choose how the text is aligned in table cells.",
				[
					 ["position", "center", "The alignment of the text, either left, right or center."]
				]
			).example(
				 "#Aligns the INDEX values to the right."
				+"\r\n| source random | formatfield INDEX=[align,right]"
			)
		);

		//------------------------------------------------
		// Boolean
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.BOOLEAN.toString(),
			new FormatterDefinition(
				FieldFormatterName.BOOLEAN.toString(),
				"Formats the value as a badge and adds two different colors for true/false.",
				[
					 ["trueColor", "cfw-green", "The background color used for values that are true."]
					,["falseColor", "cfw-red", "The background color used for values that are false."]
					,["trueTextColor", "white", "The text color used for values that are true."]
					 ,["falseTextColor", "white", "The text color used for values that are false."]
				]
			).example(
				 "#Use default colors green and red."
				+"\r\n| source random | formatfield LIKES_TIRAMISU=boolean"
				+"\r\n;\r\n# Use custom CSS colors for background."
				+"\r\n| source random | formatfield LIKES_TIRAMISU=[\"boolean\", \"steelblue\", \"orange\"]"
				+"\r\n;\r\n# Use custom CSS colors for background and text."
				+"\r\n| source random | formatfield LIKES_TIRAMISU=[\"boolean\", \"yellow\", \"purple\", \"black\", \"#fff\"]"
			)
		);

		//------------------------------------------------
		// css
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.CSS.toString(),
			new FormatterDefinition(
				FieldFormatterName.CSS.toString(),
				"Adds a custom CSS property to the formatting of the value. Adds font-weight bold by default.",
				[
					 ["propertyName", "font-weight", "The name of the css property."]
					,["propertyValue", "bold", "The value of the css property."]
				]
			).example(
				 "#Adds three css properties to LASTNAME"
				+"\r\n| source random | formatfield"
				+ "\r\n    LASTNAME=[css,\"border\",\"3px dashed white\"]"
				+ "\r\n    LASTNAME=[css,\"width\",\"100%\"]"
				+ "\r\n    LASTNAME=[css,\"display\",\"block\"]"
			)
		);

		//------------------------------------------------
		// Case
		//------------------------------------------------

		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.CASE.toString(),
			new FormatterDefinition(
				FieldFormatterName.CASE.toString(),
				"Formats based on one or multiple cases. See manual of formatfield command for detailed instructions.",
				[
					 ["conditions", "<100", "Either a single condition or an array of conditions."]
				   , ["format", "green", "Either a color or an array of formatter definitions."]
				]
			).example(
				 "#Make values lower than 1000 green, everything else red."
				+"\r\n| source random type=numbers | formatfield THOUSANDS=['case', \"<1000\", \"green\", [\">=1000\"],  \"darkred\" ]"
			)
		);

		//------------------------------------------------
		// Date
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.DATE.toString(),
			new FormatterDefinition(
				FieldFormatterName.DATE.toString(),
				"Formats epoch milliseconds as date.",
				[
					 ["format", "yyyy-MM-DD", "The format of the date, google moment.js for details."]
				]
			).example(
				 "#Formats the LAST_LOGIN epoch milliseconds as a date."
				+"\r\n| source random | formatfield LAST_LOGIN=date"
			)
		);

		//------------------------------------------------
		// Decimals
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.DECIMALS.toString(),
			new FormatterDefinition(
				FieldFormatterName.DECIMALS.toString(),
				"Sets the decimal precision to a fixed number",
				[
					 ["precision", 2, "The number of decimal places."]
				]
			).example(
				 "#Reduces decimal precision to 2 and adds separators, order matters."
				+"\r\n| source random type=numbers | formatfield BIG_DECIMAL=['decimals', 2] BIG_DECIMAL=['separators'] "
			)
		);

		//------------------------------------------------
		// Duration
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.DURATION.toString(),
			new FormatterDefinition(
				FieldFormatterName.DURATION.toString(),
				"Formats a duration as seconds, minutes, hours and days.",
				[
					 ["durationUnit", "ms", "The unit of the duration, either of 'ns', 'us', 'ms', 's', 'm', 'h'."]
				]
			).example(
				 "#Formats the LAST_LOGIN epoch milliseconds as a date."
				+"\r\n| source random | formatfield LAST_LOGIN=duration"
			)
		);

		//------------------------------------------------
		// Indicator
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.INDICATOR.toString(),
			new FormatterDefinition(
				FieldFormatterName.INDICATOR.toString(),
				"Adds an indicator to the value based on a threshold.",
				[
					 ["green", 0, "The threshold for status green."]
					 ,["lime-green", 20, "The threshold for status lime-green."]
					 ,["yellow", 40, "The threshold for status yellow."]
					 ,["orange", 60, "The threshold for status orange."]
					 ,["red", 80, "The threshold for status red."]
					 ,["position", "right", "Either 'left' or 'right'."]
					 ,["colortext", false, "Define if the text should be colored."]
				]
			).example(
				`# example adds indicators to float values for -100 to 100 and formats them as percentages
| source random records=100
| set VALUE = randomFloat(-100, 100)
| formatfield
	VALUE = [
			  ['decimals', 1]
			, ['postfix', " %"]
			, ['indicator', 100, 50, 0, -50, -100, "right"]
		]
`
			)
		);

		//------------------------------------------------
		// Link
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.LINK.toString(),
			new FormatterDefinition(
				FieldFormatterName.LINK.toString(),
				"Used to format URLs as links, either as text or as button.",
				[
					 ["linkText", "Open Link", "The text for displaying the link."]
					,["displayAs", "button", "Either 'link' or 'button'."]
					 ,["target", "blank", "How to open the link."]
				]
			).example(
				 "#Displays the link with the text 'Open' and as a button."
				+"\r\n| source random | formatfield URL=link,\"Open\",button"
			)
		);

		//------------------------------------------------
		// List
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.LIST.toString(),
				new FormatterDefinition(
						FieldFormatterName.LIST.toString(),
						"Used to format an object as a list.",
						[
							["type", "bullets", "Type of the bullet points either: bullets|numbers|none."]
							,["paddingLeft", "10px", "The indendation of the list."]
							,["doLabelize", false, "Define if the keys should be made into labels."]
						]
						).example(
								"#Displays the list without bullets."
										+"\r\n| source random | formatfield OBJECTS=[list,\"none\"]"
								)
				);

		//------------------------------------------------
		// Lowercase
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.LOWERCASE.toString(),
			new FormatterDefinition(
				FieldFormatterName.LOWERCASE.toString(),
				"Displays the value as lowercase.",
				[]
			).example(
				 "#Makes the firstname lowercase."
				+"\r\n| source random | formatfield FIRSTNAME=lowercase"
			)
		);

		//------------------------------------------------
		// None
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.NONE.toString(),
			new FormatterDefinition(
				FieldFormatterName.NONE.toString(),
				"Disables any formatting and displays the plain value.",
				[]
			).example(
				 "#Disable the default boolean formatter."
				+"\r\n| source random | formatfield LIKES_TIRAMISU=none"
			)
		);

		//------------------------------------------------
		// Percent
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.NUMBER.toString(),
				new FormatterDefinition(
						FieldFormatterName.NUMBER.toString(),
						"Formats values as a number, aligned right with separators and optional coloring.",
						[
							  ["color", false, "Toggle if the values should be colored red/green. (Options, false,true or 'reverse')"]
						]
						).example(
								"#Formats value as number and not colored."
										+"\r\n| source random | formatfield VALUE=[number, false]"
								)
				);

		//------------------------------------------------
		// Percent
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.PERCENT.toString(),
				new FormatterDefinition(
						FieldFormatterName.PERCENT.toString(),
						"Formats values as percent and formats it green/blue/red depending on thresholds.",
						[
							  ["greenThreshold", "0", "Values reaching the threshold will be marked green."]
							, ["redThreshold", "0", "Values reaching the threashold will be marked red."]
							, ["type", "bg", "Either 'bg' or 'text'."]
							, ["neutralColor", "", "Values between the thresholds will be marked with the specified color."]
						]
						).example(
								"#Formats value as percent, all values above 10 / below -10 are colored."
										+"\r\n| source random | formatfield VALUE=[percent, -10, 10]"
								)
				);

		//------------------------------------------------
		// Postfix
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.POSTFIX.toString(),
			new FormatterDefinition(
				FieldFormatterName.POSTFIX.toString(),
				"Appends a postfix to the value.",
				[
					 ["postfix", "", "The postfix that should be added to the value."]
				]
			).example(
				 "#Add Swiss Francs(CHF) to the value."
				+"\r\n| source random | formatfield VALUE=[postfix,\" CHF\"]"
			)
		);

		//------------------------------------------------
		// Prefix
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.PREFIX.toString(),
			new FormatterDefinition(
				FieldFormatterName.PREFIX.toString(),
				"Prepends a prefix to the value.",
				[
					 ["prefix", "", "The prefix that should be added to the value."]
				]
			).example(
				 "#Add a dollar sign to the value."
				+"\r\n| source random | formatfield VALUE=[prefix,\"$ \"]"
			)
		);

		//------------------------------------------------
		// Separators
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.SEPARATORS.toString(),
			new FormatterDefinition(
				FieldFormatterName.SEPARATORS.toString(),
				"Adds thousand separators to numbers.",
				[
					   ["separator", "'", "The separator to add to the number."]
					 , ["eachDigit", "3", "Number of digits between the separators."]
				]
			).example(
				 "#Add separators to the fields FLOAT and THOUSANDS."
				+"\r\n| source random type=numbers"
				+ "\r\n| formatfield FLOAT=separators THOUSANDS=separators"
			)
		);


		//------------------------------------------------
		// Shownulls
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.SHOWNULLS.toString(),
			new FormatterDefinition(
				FieldFormatterName.SHOWNULLS.toString(),
				"Show or hide null values.",
				[
					 ["isVisible", true, "If true, shows nulls, if false make them blank."]
				]
			).example(
				 "#Adds formatting for null values after default null handling got overridden"
				+"\r\n| source random | formatfield LIKES_TIRAMISU=boolean LIKES_TIRAMISU=['shownulls']"
				+"\r\n;\r\n#Adds formatting for null values after default null handling got overridden"
				+"\r\n| source random | formatfield LIKES_TIRAMISU=['shownulls', false]"
			)
		);

		//------------------------------------------------
		// Special
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.SPECIAL.toString(),
			new FormatterDefinition(
				FieldFormatterName.SPECIAL.toString(),
				"Used for special formats based on objects.",
				[]
			).example(
				 "#no examples available yet, as only used internally"

			)
		);

		//------------------------------------------------
		// Thousands
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.THOUSANDS.toString(),
			new FormatterDefinition(
				FieldFormatterName.THOUSANDS.toString(),
				"Displays numbers in kilos, megas, gigas and terras.",
				[
					  ["isBytes", false, "If true, appends a 'B' to the formatted string."]
					 , ["decimals", 1, "Number of decimal places to display."]
					 , ["addBlank", true, "If true, adds a blank between number and the K/M/G/T."]
				]
			).example(
				 "#Displays the values of field FLOAT as kilos, megas..."
				+"\r\n| source random type=numbers | formatfield FLOAT=thousands"
				+"\r\n;\r\n#Displays the values of field THOUSANDS as bytes, kilobytes..."
				+"\r\n| source random type=numbers | formatfield THOUSANDS=thousands,true"
			)
		);

		//------------------------------------------------
		// Threshold
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.THRESHOLD.toString(),
			new FormatterDefinition(
				FieldFormatterName.THRESHOLD.toString(),
				"Colors the value based on a threshold.",
				[
					 ["green", 0, "The threshold for status green."]
					 ,["lime-green", 20, "The threshold for status lime-green."]
					 ,["yellow", 40, "The threshold for status yellow."]
					 ,["orange", 60, "The threshold for status orange."]
					 ,["red", 80, "The threshold for status red."]
					 ,["type", "bg", "Either 'bg' or 'text'."]
				]
			).example(
				 "#Add default threshold(0,20,40,60,80) to the VALUE field."
				+"\r\n| source random | formatfield VALUE=threshold"
				+"\r\n;\r\n#Custom threshold and colorize text instead of adding a background"
				+"\r\n| source random | formatfield VALUE=threshold,0,10,20,30,40,text"
				+"\r\n;\r\n#Reverse threshold and use border"
				+"\r\n| source random | formatfield VALUE=threshold,80,60,40,20,0,border"
				+"\r\n;\r\n#Use null to skip a color"
				+"\r\n| source random | formatfield VALUE=threshold,80,null,40,null,0"
			)
		);

		//------------------------------------------------
		// Timestamp
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.TIMESTAMP.toString(),
			new FormatterDefinition(
				FieldFormatterName.TIMESTAMP.toString(),
				"Formats epoch milliseconds as a timestamp.",
				[
					 ["format", "yyyy-MM-DD HH:mm:ss", "The format of the timestamp, google moment.js for details."]
				]
			).example(
				 "#Formats the LAST_LOGIN epoch milliseconds as a timestamp."
				+"\r\n| source random | formatfield LAST_LOGIN=timestamp"
			)
		);

		//------------------------------------------------
		// Uppercase
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.UPPERCASE.toString(),
			new FormatterDefinition(
				FieldFormatterName.UPPERCASE.toString(),
				"Displays the value as uppercase.",
				[]
			).example(
				 "#makes the lastname uppercase."
				+"\r\n| source random | formatfield LASTNAME=uppercase"
			)
		);

		//------------------------------------------------
		// Whitespace
		//------------------------------------------------
		CFWQueryCommandFormatField.formatterDefinitionArray.put(FieldFormatterName.WHITESPACE.toString(),
			new FormatterDefinition(
				FieldFormatterName.WHITESPACE.toString(),
				"Displays newlines and tabs of values if they contain any.",
				[]
			).example(
				 "#makes the lastname uppercase."
				+"\r\n| source random | formatfield LASTNAME=whitespace"
			)
		);


	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
		this.isManipulativeCommand(false);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandFormatField.COMMAND_NAME, "fieldformat"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_FORMAT);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Used to set the format of a field.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandFormatField.COMMAND_NAME+" <fieldname>=<stringOrArray> [<fieldname>=<stringOrArray> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return 	"<p><b>fieldname:&nbsp;</b>Name of the field to apply the format.</p>"
				+"<p><b>stringOrArray:&nbsp;</b>Either a name of a format or an array with the name and parameters.</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		const builder = new StringBuilder();
		builder.append(CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandFormatField.COMMAND_NAME+".html"));
		builder.append("<h2 class=\"toc-hidden\">Available Formatters</h3>");

		for(const definition of CFWQueryCommandFormatField.formatterDefinitionArray.values()) {

			if(!(definition.formatName === CFWQueryCommandFormatField.FORMATTER_NAME_EA_STERE_GGS)) {
				builder.append(definition.getHTMLDocumentation());
			}
		}
		return builder.toString();
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				this.assignmentParts.add(currentPart);

			}else {
				parser.throwParseException(CFWQueryCommandFormatField.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
			}
		}
	}
	/***********************************************************************************************
	 * Add a formatter for one or multiple fields.
	 * @param fieldnames a string, or a list of strings
	 * @param valuePart name of the formatter, or an array with name and parameters
	 ***********************************************************************************************/
	static addFormatter(context, fieldnames, valuePart) {

		if(typeof fieldnames === "string") {
			fieldnames = ArrayList.of(fieldnames);
		}

		if(valuePart.isString()) {
			CFWQueryCommandFormatField.addFormatterByName(context, fieldnames, valuePart.getAsString().toUpperCase());
		}else if(valuePart.isJsonArray()) {
			//--------------------------------------
			// Add Formatter By Array
			const formatterArray = valuePart.getAsJsonArray();
			if(formatterArray.isEmpty()) {
				throw new ParseException(CFWQueryCommandFormatField.COMMAND_NAME+": The array was empty, please provide at least a name for the formatter.", -1);
			}

			//--------------------------------------
			// Convert Single Formatter Array to Array
			let arrayOfFormatterArrays = formatterArray;
			if(formatterArray.get(0).isJsonPrimitive()) {
				arrayOfFormatterArrays = new JsonArray();
				arrayOfFormatterArrays.add(formatterArray);
			}


			//--------------------------------------
			// iterate arrayOfFormatterArrays

			for(const currentElement of arrayOfFormatterArrays) {

				// Add by Name if not JsonArray
				if(!currentElement.isJsonArray()) {
					CFWQueryCommandFormatField.addFormatterByName(context, fieldnames, currentElement.getAsString());
					continue;
				}

				// Add As JsonArray
				const currentFormatterArray = currentElement.getAsJsonArray();
				const formatterName = currentFormatterArray.get(0).getAsString().toUpperCase();
				const definition = CFWQueryCommandFormatField.formatterDefinitionArray.get(formatterName);
				if(definition != null) {
					for(const fieldname of fieldnames) {
						definition.manifestTheMightyFormatterArray(context.getFieldFormats(), fieldname, currentFormatterArray);
					}
				}else {
					throw new ParseException(CFWQueryCommandFormatField.COMMAND_NAME+": Unknown formatter '"+currentFormatterArray.get(0).getAsString()+"'.", -1);
				}
			}
		}
	}


	/***********************************************************************************************
	 * Add formatter by name for one or multiple fields.
	 * @param fieldnames a string, or a collection of strings
	 ***********************************************************************************************/
	static addFormatterByName(context, fieldnames, formatterName) {

		if(typeof fieldnames === "string") {
			fieldnames = ArrayList.of(fieldnames);
		}

		//--------------------------------------
		// Add Formatter By Name
		formatterName = formatterName.trim();

		const definition = CFWQueryCommandFormatField.formatterDefinitionArray.get(formatterName.toUpperCase());
		if(definition != null) {
			for(const fieldname of fieldnames) {
				definition.manifestTheMightyFormatterArray(context.getFieldFormats(), fieldname);
			}
		}else {
			throw new ParseException(CFWQueryCommandFormatField.COMMAND_NAME+": Unknown formatter '"+formatterName+"'.", -1);
		}
	}

	/***********************************************************************************************
	 * Adds the formatter "special" to the field, after all the formatters it already has. Is needed if
	 * a previous command has added a formatter that would replace the content, for example the
	 * formatter "list" of the command statsmatrix.
	 ***********************************************************************************************/
	static addSpecialFormatterAsLast(context, fieldname) {

		const fieldFormats = context.getFieldFormats();
		const others = new JsonArray();
		for(const formatter of fieldFormats.get(fieldname) ?? []) {
			if(formatter.get(0).getAsString() !== "special") { others.add(formatter); }
		}
		fieldFormats.add(fieldname, others);

		CFWQueryCommandFormatField.addFormatterByName(context, fieldname, "special");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {

		let list = new AutocompleteList();
		result.addList(list);
		let i = 0;
		for(const currentName of CFWQueryCommandFormatField.formatterDefinitionArray.keySet()) {

			if((currentName === CFWQueryCommandFormatField.FORMATTER_NAME_EA_STERE_GGS)) { continue; };

			const formatter = CFWQueryCommandFormatField.formatterDefinitionArray.get(currentName);

			list.addItem(
				helper.createAutocompleteItem(
					""
				  , formatter.getAutocompleteDefaultValues()
				  , currentName.toLowerCase()
				  , formatter.description+"<br><n>Syntax:&nbsp;</b>"+formatter.getSyntax()
				)
			);

			i++;

			if((i % 5) === 0) {
				list = new AutocompleteList();
				result.addList(list);
			}
			if(i === 25) { break; }
		}


	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {
		//do nothing
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//--------------------------------------
		// Do this here to allow the functions
		// like fields() being used in the command
		if(!this.isPreviousDone()) {
			return;
		}

		//--------------------------------------
		// Do this here to allow the functions
		// like fields() being used in the command
		for(const assignment of this.assignmentParts) {

			const fieldnames = new ArrayList();
			const leftside = assignment.getLeftSide();
			const leftValue = leftside.determineValue(null);

			fieldnames.addAll(leftValue.getAsStringArray());

			const valuePart = assignment.getRightSide().determineValue(null);
			CFWQueryCommandFormatField.addFormatter(this.parent.getContext(), fieldnames, valuePart);

		}

		// Do nothing, inQueue is the same as outQueue
		this.setDoneIfPreviousDone();

	}


}
