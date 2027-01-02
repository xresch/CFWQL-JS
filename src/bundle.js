/**************************************************************************************************************
 * Entry of the build for dist/cfwquery-bundle.js: the core, the manual, the styles and all external libraries in
 * one file.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import CFWQuery from "./index.js";
import { libraries } from "./libraries.js";
import "./manual/index.js";

// Created by scripts/build.mjs: the styles of CodeMirror and dist/cfwquery.css
import styles from "virtual:bundle-styles";

CFWQuery.setLibraries(libraries);

//--------------------------------------------------
// Styles. First element, so that the css of the website can override it
const style = document.createElement("style");
style.id = "cfwquery-style";
style.textContent = styles;
document.head.prepend(style);

export default CFWQuery;
