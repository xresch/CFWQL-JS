/**************************************************************************************************************
 * Entry of the build for the manual: everything in this folder and the pages of the folder docs end up in
 * dist/cfwquery-manual.js. Everything that is imported from other folders is taken from cfwquery-core.js, and has
 * to be exported in internals.js.
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQuery } from "../api/CFWQuery.js";
import { ManualAccess } from "../render/ManualAccess.js";
import { CFWQueryManual } from "./CFWQueryManual.js";
import { ManualLink } from "./ManualLink.js";
import { registerManualPages } from "./ManualPages.js";

registerManualPages();
ManualAccess.manual = CFWQueryManual;
ManualLink.openRequestedPage();

// for websites that want to show single pages of the manual
CFWQuery.CFWQueryManual = CFWQueryManual;
