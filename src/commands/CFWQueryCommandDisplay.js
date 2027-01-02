/**************************************************************************************************************
 * The command display: defines how the result is displayed, for example as a table or as tiles.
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
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandDisplay extends CFWQueryCommand {


	static DESCIRPTION_SYNTAX = "  [param=<paramValue>]";

	static DESCRIPTION_SYNTAX_DETAILS = "<ul>"
			+"<!-- placeholder -->"
			+"<li><b>as:&nbsp;</b>Defines how the data should be displayed. One of the following options:"
				+"<ul>"
					+"<li>table</li>"
					+"<li>panels</li>"
					+"<li>properties</li>"
					+"<li>cards</li>"
					+"<li>tiles</li>"
					+"<li>tileandbar</li>"
					+"<li>statustiles</li>"
					+"<li>statuslist</li>"
					+"<li>statusbar</li>"
					+"<li>statusbarreverse</li>"

					+"<li>statusmap</li>"

					+"<li>title</li>"
					+"<li>csv</li>"
					+"<li>json</li>"
					+"<li>xml</li>"
					+"<li>texttable</li>"
				+"</ul>"
			+"</li>"
			+"<li><b>menu:&nbsp;</b>(Optional) Defines how the menu should be displayed. One of the following options:"
				+"<ul>"
					+"<li>default (or true)</li>"
					+"<li>button</li>"
					+"<li>none (or false)</li>"
				+"</ul>"
			+"</li>"
			+"<li><b>pagination:&nbsp;</b>(Optional) Defines how the pagination should be displayed. One of the following options:"
				+"<ul>"
				+"<li>both (or true)</li>"
				+"<li>top</li>"
				+"<li>bottom</li>"
				+"<li>none (or false)</li>"
				+"</ul>"
			+"</li>"
			+"<li><b>titlefields:&nbsp;</b>(Optional) Array of the fieldnames used for title.</li>"
			+"<li><b>titleformat:&nbsp;</b>(Optional) Format of the title. Use '{0}', '{1}'... as placeholders for field values.</li>"
			+"<li><b>visiblefields:&nbsp;</b>(Optional) Array of the fieldnames that should be visible.</li>"
			+"<li><b>zoom:&nbsp;</b>(Optional) Integer value, zoom in percent to resize the displayed data.</li>"
			+"<li><b>sortoptions:&nbsp;</b>(Optional) Allows you to enable sorting by defining the fields to sort by.</li>"

			+"<li><b>sizes:&nbsp;</b>(Optional) An array of page sizes.</li>"
			+"<li><b>defaultsize:&nbsp;</b>(Optional) The default selected page size.</li>"
			+"<li><b>sticky:&nbsp;</b>(Optional) Makes the headers of tables stick when scrolling and keep them visible.</li>"
			+"<li><b>download:&nbsp;</b>(Optional) Toggle the data download button in the menu. This button does not work with 'menu=button' (Default:true).</li>"
			+"<li><b>store:&nbsp;</b>(Optional) Toggle the data store button in the menu. This button does not work with 'menu=button' (Default:false).</li>"
			+"<li><b>print:&nbsp;</b>(Optional) Toggle the print button in the menu. This button does not work with 'menu=button' (Default:false).</li>"
			+"<li><b>settings:&nbsp;</b>(Optional) Json Object containing more options for the selected display type.</li>";

	static COMMAND_NAME = "display";

	static logger = CFWLog.getLogger(CFWQueryCommandDisplay.name);

	assignmentParts = new ArrayList();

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
		return [CFWQueryCommandDisplay.COMMAND_NAME];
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
		return "Defines how to display the results.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandDisplay.COMMAND_NAME+CFWQueryCommandDisplay.DESCIRPTION_SYNTAX;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return  CFWQueryCommandDisplay.DESCRIPTION_SYNTAX_DETAILS
				;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandDisplay.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandDisplay.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		//--------------------------------
		// All Paramneters
		const list = new AutocompleteList();
		result.addList(list);

		list.addItem(
			helper.createAutocompleteItem("",
				  "\n\t"+
`as 				= table
	menu			= true # false, button
	pagination		= true # false, top, bottom
	download 		= true
	#titlefields 	= [FIELDNAME, FIELDNAME]
	#titleformat   	= "{0}: {2} {1} ({3})"
	#visiblefields 	= [FIELDNAME, FIELDNAME]
	#zoom			= 100 # percentage
	#sizes			= [10, 25, 50, 100, 500, 1000] # page sizes
	#defaultsize		= 50 # default page size
	#settings 		= {} # experimental option
`
					, "All Parameters"
					, "Template that contains all parameters"
				)
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		//--------------------------------------
		// Do this here to make the command removable for command 'mimic'
		const displaySettings = this.getParent().getContext().getDisplaySettings();

		for(const assignment of this.assignmentParts) {

			const propertyName = assignment.getLeftSideAsString(null);

			const valuePart = assignment.getRightSide().determineValue(null);
			if(valuePart.isString()) {
				let value = valuePart.getAsString();
				value = CFW.Security.sanitizeHTML(value);
				displaySettings.addProperty(propertyName, value);
			}else {
				valuePart.addToJsonObject(propertyName, displaySettings);
			}
		}

	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		// Do nothing, inQueue is the same as outQueue
		this.setDoneIfPreviousDone();

	}

}
