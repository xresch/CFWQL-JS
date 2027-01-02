/**************************************************************************************************************
 * The command message: shows messages to the user, based on conditions.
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
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { ArrayList, HashMap, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandMessage extends CFWQueryCommand {

	static COMMAND_NAME = "message";

	messageMap = new HashMap();

	conditions = new ArrayList();
	assignmentParts = new ArrayList();

	separator = " / ";
	mode = "first";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandMessage.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Creates messages for the user based on conditions. Checks every record but will only add one message per type";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandMessage.COMMAND_NAME+"mode=<mode> separator=<separator> [<condition>, <type>, <message>] ...";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>mode:&nbsp;</b>The mode the messages should be generated, one of:"
					+"<ul>"
						+"<li><b>first:&nbsp;</b> (Default) Only take the first message for every message type, ignore any other message.</li>"
						+"<li><b>all:&nbsp;</b> Concatenate all messages of the same type..</li>"
					+"</ul>"
			  + "</li>"
			  +"<li><b>separator:&nbsp;</b>Separator put between contactenated messages.(default: ' / ')</li>"
			  +"<li><b>condition:&nbsp;</b>The condition to be true for the message to be thrown.</li>"
			  +"<li><b>type:&nbsp;</b>The type of the message, one of"
					  +"<ul>"
						+"<li><b>INFO:&nbsp;</b> Message will be displayed in blue.</li>"
						+"<li><b>SUCCESS:&nbsp;</b> Message will be displayed in green.</li>"
						+"<li><b>WARNING:&nbsp;</b> Message will be displayed in orange.</li>"
						+"<li><b>ERROR:&nbsp;</b> Message will be displayed in red.</li>"
					+"</ul>"
			  + "</li>"
			  +"<li><b>message:&nbsp;</b>The text of the message</li>"
			  +"</ul>"
			  ;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandMessage.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartArray) {
				const conditionDefinition = (currentPart).getAsParts();
				if(conditionDefinition.size() > 0) {
					this.conditions.add(conditionDefinition);
				}

			}else if(currentPart instanceof QueryPartAssignment) {
				this.assignmentParts.add(currentPart);
			} else {

				parser.throwParseException(CFWQueryCommandMessage.COMMAND_NAME+": Only array and assignment expressions allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {

		//--------------------------------
		// 5 Color Templates
		const list = new AutocompleteList();
		result.addList(list);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	mode='all'\r\n" +
				  "	separator=\" --- \"\r\n" +
				  "	[(VALUE > 98), \"ERROR\", \"Value is: \"+VALUE]\r\n" +
				  "	[(VALUE > 96), \"WARNING\", \"Value is: \"+VALUE]\r\n" +
				  "	[(VALUE > 94), \"INFO\", \"Value is: \"+VALUE]\r\n" +
				  "	[(VALUE > 80), \"SUCCESS\", \"Value is: \"+VALUE]"
				, "Message Template"
				, "A template to get you started."
				)
		);

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		for(const assignment of this.assignmentParts) {

			let propertyName = assignment.getLeftSideAsString(null);

			const valuePart = assignment.getRightSide().determineValue(null);

			propertyName = propertyName.trim().toLowerCase();
			if     ((propertyName === "mode") && valuePart.isString() ) { this.mode = valuePart.getAsString().trim().toLowerCase(); }
			else if((propertyName === "separator") && valuePart.isString() ) { this.separator = valuePart.getAsString(); }
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			if(this.conditions == null || this.conditions.size() === 0) {
				this.outQueue.add(record);
			}else {

				for(const conditionDefinition of this.conditions) {

					const condition = conditionDefinition.get(0);
					const evalResult = condition.determineValue(record);

					if(evalResult.isBoolOrBoolString()) {

						if(evalResult.getAsBoolean()) {

							//-------------------------------
							// Get Type
							let typeString = "";
							if(conditionDefinition.size() > 1) {
								typeString = conditionDefinition.get(1).determineValue(record).getAsString();
							}

							if(typeString == null) {
								continue;
							}

							typeString = typeString.trim().toUpperCase();
							let type = MessageType.INFO;
							if(MessageType.hasMessageType(typeString)) {
								type = MessageType.valueOf(typeString);
							}

							if((this.mode === "first") && this.messageMap.containsKey(type)) {
								// only send one message for each type
								continue;
							}

							//-------------------------------
							// Get Message
							let message = null;
							if(conditionDefinition.size() > 2) {
								message = conditionDefinition.get(2).determineValue(record).getAsString();
							}

							if(message != null) {
								const existingMessage = this.messageMap.get(type);

								message = (existingMessage == null) ? message : existingMessage+this.separator+message;
								this.messageMap.put(type, message);
							}

							break;
						}
					}
				}

				this.outQueue.add(record);
			}

		}

		if(this.isPreviousDone() && this.inQueue.isEmpty()) {

			for(const entry of this.messageMap.entrySet()) {
				CFW.Messages.addMessage(entry.getKey(), entry.getValue());
			}
			this.setDone();
		}


	}

}
