/**************************************************************************************************************
 * Entry of the build for the core: everything that is imported here ends up in dist/cfwquery-core.js, which
 * defines one global variable: CFWQuery. The manual has its own entry, see manual/index.js.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import "./core/FeatureQueryComponents.js";
import { CFWQuery } from "./api/CFWQuery.js";
import { CFWQueryEditor } from "./editor/CFWQueryEditor.js";
import * as internals from "./internals.js";
import { CFWTimeframe } from "./runtime/ported/CFWTimeframe.js";

CFWQuery.internals = internals;

// can be used for the method timeframe()
CFWQuery.CFWTimeframe = CFWTimeframe;

// for websites that want to build their own editor
CFWQuery.CFWQueryEditor = CFWQueryEditor;

export default CFWQuery;
