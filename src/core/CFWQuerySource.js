/**************************************************************************************************************
 * Base class of all sources. A source creates the records for the command source.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { StringBuilder } from "../runtime/java/JavaUtils.js";

export class CFWQuerySource {

	static MESSAGE_LIMIT_REACHED = "One or more sources have reached their fetch limit.";

	parent = null;

	constructor(parent) {
		this.parent = parent;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() { throw new Error("CFWQuerySource.uniqueName() has to be implemented."); }

	/***********************************************************************************************
	 * Return a short description that can be shown in content assist and will be used as intro text
	 * in the manual. Do not use newlines in this description.
	 * By default, this is the constant SUMMARY of the class.
	 ***********************************************************************************************/
	summary() {
		return this.constructor.SUMMARY;
	}

	/***********************************************************************************************
	 * Return a short description How time is applied for this source. This will be shown in content
	 * assist and will be used as text in the manual. Do not use newlines in this description.
	 ***********************************************************************************************/
	descriptionTime() { throw new Error("CFWQuerySource.descriptionTime() has to be implemented."); }

	/***********************************************************************************************
	 * Return a CFWObject with the parameters you will support.
	 * The source command will map the parameters to the object and execute the validation. If
	 * all parameter values are valid, it will be passed to the execute() method.
	 * Make sure to add a description for every parameter and a default value.
	 ***********************************************************************************************/
	getParameters() { throw new Error("CFWQuerySource.getParameters() has to be implemented."); }


	/***********************************************************************************************
	 * This method gets executed when the query is parsed and permission checks are enabled.
	 * Implement this method to check the users permissions before the query is executed.
	 * Throw a ParseException in case the user does not have permissions to use the given parameters.
	 ***********************************************************************************************/
	parametersPermissionCheck(parameters) { throw new Error("CFWQuerySource.parametersPermissionCheck() has to be implemented."); }

	/***********************************************************************************************
	 * Return the list of parameters as a HTML string.
	 ***********************************************************************************************/
	getParameterListHTML() {

		const parameters = this.getParameters();

		const builder = new StringBuilder();
		builder.append("<ul>");

			if(parameters.getFields().size() === 0) {
				builder.append("<li>This source does not have any additional parameters.</li>");
			}else {
				for(const entry of parameters.getFields().values()) {
					builder.append("<li><b>"+entry.getName()+":&nbsp;</b>")
						   .append(entry.getDescription())
						   .append("</li>")
						   ;
				}
			}

		builder.append("</ul>");

		return builder.toString();
	}

	/***********************************************************************************************
	 * Return the description for the manual page.
	 * This description will be shown on the manual under the header " <h2>Usage</h2>".
	 * If you add headers to your description it is recommended to use <h3> or lower headers.
	 ***********************************************************************************************/
	descriptionHTML() { throw new Error("CFWQuerySource.descriptionHTML() has to be implemented."); }

	/*************************************************************************
	 * Return the required permissions as a String.
	 *************************************************************************/
	descriptionRequiredPermission() { throw new Error("CFWQuerySource.descriptionRequiredPermission() has to be implemented."); }

	/*************************************************************************
	 * Return if the user is able to fetch from this source.
	 * The Permission FeatureQuery.PERMISSION_QUERY_ADMIN is checked implicitly
	 * by the method calling this function.
	 *************************************************************************/
	hasPermission(user) { throw new Error("CFWQuerySource.hasPermission() has to be implemented."); }

	/***********************************************************************************************
	 * Adds additional information to the autocomplete result.
	 * Do nothing if not needed.
	 ***********************************************************************************************/
	autocomplete(result, helper) { throw new Error("CFWQuerySource.autocomplete() has to be implemented."); }

	/***********************************************************************************************
	 * Implement the fetching of the data from your source.
	 * Create EnhancedJsonObjects containing your data and add them to the outQueue.
	 * This method is responsible for filter by the given time range if the processed data
	 * is time based. (see also {@link com.xresch.cfw.utils.json.JsonTimerangeChecker#isInTimeRange() JsonTimerangeChecker} )
	 * If applicable, it is recommended to add a field "_epoch" that contains the
	 * time in milliseconds in case it was parsed from a date string.
	 * For performance reasons it is recommended to interrupt the processing of data when the limit
	 * of records is reached. However, this limit is also enforced by the source command itself.
	 * Use the isLimitReached()-method of this class, this will also add an info message in case
	 * the limit was reached, example code:
	 * <pre><code>if( this.isLimitReached(recordCounter, limit)) { break; }</code></pre>
	 *
	 ***********************************************************************************************/
	execute(parameters, outQueue, earliestMillis, latestMillis, limit) { throw new Error("CFWQuerySource.execute() has to be implemented."); }


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getParent() {
		return this.parent;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	isLimitReached(limit, recordCount) {

		if(recordCount > limit) {
			this.parent.getContext().addMessage(MessageType.INFO, CFWQuerySource.MESSAGE_LIMIT_REACHED);
			return true;
		}

		return false;
	}
}
