/**************************************************************************************************************
 * Makes the pages of the folder docs available for the methods descriptionHTML() of the components.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { FeatureQuery } from "../core/FeatureQuery.js";
import { FeatureWebExtensions } from "../core/FeatureWebExtensions.js";
import { CFWFiles } from "../runtime/cfw/CFWFiles.js";

// Created by scripts/build.mjs out of the folder docs: { "commands/command_sort.html": "<p>...", ... }
import pages from "virtual:manual-pages";

export function registerManualPages() {

	for(const [path, content] of Object.entries(pages)) {

		const [folder, filename] = path.includes("/") ? path.split("/") : ["", path];
		CFWFiles.addPackageResource(FeatureQuery.PACKAGE_MANUAL + (folder === "" ? "" : "."+folder), filename, content);

		// in the Java project the source web has its own package
		if(/^(source_web|function_sourceWebResponse)\.html$/.test(filename)) {
			CFWFiles.addPackageResource(FeatureWebExtensions.PACKAGE_RESOURCES, filename, content);
		}
	}
}
