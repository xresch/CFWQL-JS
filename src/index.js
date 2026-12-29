/**************************************************************************************************************
 * Entry of the build: everything that is imported here ends up in dist/cfwquery.js, which defines one global
 * variable: CFWQuery.
 *
 * @license MIT-License
 **************************************************************************************************************/
import "./core/FeatureQueryComponents.js";
import { CFWQuery } from "./api/CFWQuery.js";
import { CFWQueryEditor } from "./editor/CFWQueryEditor.js";
import * as internals from "./internals.js";
import { CFWQueryManual } from "./manual/CFWQueryManual.js";
import { registerManualPages } from "./manual/ManualPages.js";
import { CFWTimeframe } from "./runtime/ported/CFWTimeframe.js";

registerManualPages();

CFWQuery.internals = internals;

// can be used for the method timeframe()
CFWQuery.CFWTimeframe = CFWTimeframe;

// for websites that want to build their own editor or show single pages of the manual
CFWQuery.CFWQueryEditor = CFWQueryEditor;
CFWQuery.CFWQueryManual = CFWQueryManual;

export default CFWQuery;
