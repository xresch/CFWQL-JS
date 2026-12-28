import { CFWLog } from "./CFWLog.js";

/**************************************************************************************************************
 * Text files that are part of the build, like the pages of the manual.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWFiles {

	static logger = CFWLog.getLogger("CFWFiles");

	/** package name >> file name >> content */
	static packages = new Map();

	static addAllowedPackage(packageName) {
		if(!CFWFiles.packages.has(packageName)) { CFWFiles.packages.set(packageName, new Map()); }
	}

	static addPackageResource(packageName, filename, content) {
		CFWFiles.addAllowedPackage(packageName);
		CFWFiles.packages.get(packageName).set(filename, content);
	}

	/** Returns an empty text if the file does not exist. */
	static readPackageResource(packageName, filename) {
		const content = CFWFiles.packages.get(packageName)?.get(filename);
		if(content === undefined) {
			new CFWLog(CFWFiles.logger).silent(true).warn("The resource does not exist: "+packageName+"/"+filename);
			return "";
		}
		return content;
	}
}
