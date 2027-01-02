/**************************************************************************************************************
 * The external libraries of dist/cfwquery-bundle.js. This is the only file that is allowed to import libraries.
 * The build minifies them, and leaves the code of CFWQuery readable.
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

// Chart.js does the same in its own file for websites
Chart.register(...registerables);
Chart._adapters = _adapters;

export const libraries = { jQuery, moment, Chart, ChartAnnotation, ChartDataLabels, ChartZoom, CodeMirror };
