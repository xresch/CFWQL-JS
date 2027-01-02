/**************************************************************************************************************
 * Entry of the build for dist/cfwquery-bundle.js: the core, the manual, the styles and all external libraries in
 * one file. This is the only file that is allowed to import libraries.
 *
 * The libraries are only used by CFWQuery and are not available as global variables. So they do not replace the
 * ones of the website, which can have other versions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { _adapters, Chart, registerables } from "chart.js";
import "chartjs-adapter-moment";
import ChartAnnotation from "chartjs-plugin-annotation";
import ChartDataLabels from "chartjs-plugin-datalabels";
import ChartZoom from "chartjs-plugin-zoom";
import CodeMirror from "codemirror";
import "codemirror/addon/hint/show-hint.js";
import jQuery from "jquery";
import moment from "moment";
import CFWQuery from "./index.js";
import "./manual/index.js";

// Created by scripts/build.mjs: the styles of CodeMirror and dist/cfwquery.css
import styles from "virtual:bundle-styles";

//--------------------------------------------------
// Libraries. Chart.js does the same in its own file for websites
Chart.register(...registerables);
Chart._adapters = _adapters;
CFWQuery.setLibraries({ jQuery, moment, Chart, ChartAnnotation, ChartDataLabels, ChartZoom, CodeMirror });

//--------------------------------------------------
// Styles. First element, so that the css of the website can override it
const style = document.createElement("style");
style.id = "cfwquery-style";
style.textContent = styles;
document.head.prepend(style);

export default CFWQuery;
