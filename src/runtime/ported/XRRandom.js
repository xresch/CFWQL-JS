/**************************************************************************************************************
 * Utility Class copied and adjusted from the CoreFramework project (Class: com.xresch.cfw.utils.CFWRandom).
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { CFW } from "../cfw/CFW.js";
import { JsonArray, JsonNull, JsonObject } from "../gson/Gson.js";
import { BigDecimal, RoundingMode } from "../java/BigDecimal.js";
import { ArrayList, HashMap, LinkedHashSet } from "../java/JavaCollections.js";
import { JavaDouble, JavaFloat } from "../java/JavaDouble.js";
import { JavaEnum } from "../java/JavaEnum.js";
import { ChronoUnit, Instant, JavaDate } from "../java/JavaTime.js";
import { Random, StringBuilder, ThreadLocalRandom, UUID } from "../java/JavaUtils.js";
import { XRMath } from "./XRMath.js";
import { XRRandomRPGClass } from "./random/XRRandomRPGClass.js";
import { XRRandomRPGName } from "./random/XRRandomRPGName.js";
import { XRRandomRPGRarity } from "./random/XRRandomRPGRarity.js";
import { XRRandomRPGStat } from "./random/XRRandomRPGStat.js";

/******************************************************************************
 * Enum of data types used in the next method.
 *
 ******************************************************************************/
export class RandomDataType extends JavaEnum {
	  static DEFAULT = new RandomDataType("DEFAULT", 0, "Random person data including, ID, strings, url, boolean, number, index and time.");
	 static NUMBERS = new RandomDataType("NUMBERS", 1, "Various numbers useful to test different number formats.");
	 static ARRAYS = new RandomDataType("ARRAYS", 2, "Arrays of numbers, characters, strings and mixed value types.");
	 static SERIES = new RandomDataType("SERIES", 3, "Time series that can be used to test charts.");
	 static STATS = new RandomDataType("STATS", 4, "Time series for statistical values like count, min, avg, max, stdev, p90 etc... useful to test charts.");
	 static TRADING = new RandomDataType("TRADING", 5, "Time series random trading data including open, high, low and close(OHLC) useful to test financial calculations and OHLC based charts.");
	 static TICKETS = new RandomDataType("TICKETS", 6, "Random support ticket data that can be useful to simulate a ticketing system.");
	 static COUNTRIES = new RandomDataType("COUNTRIES", 7, "Actual country data and useful as test data. The main random thing of this is that it made it somehow into this list of random types.");
	 static BATCHJOBS = new RandomDataType("BATCHJOBS", 8, "Data that simulates batch job runs that can be useful to test gantt and boxplot charts.");
	 static RPGNAMES = new RandomDataType("RPGNAMES", 9, "Random names for RPG characters. Ended up here because the developer needed a way to generate fantasy names.");
	 static RPGCHARACTERS = new RandomDataType("RPGCHARACTERS", 10, "Random RPG characters. Large table with tons of columns.");
	 static RPGSTATS = new RandomDataType("RPGSTATS", 11, "Static List of RPG stats. Descriptions of stats listed for RPG characters.");
	 static VARIOUS = new RandomDataType("VARIOUS", 12, "Data of various types for testing including boolean as string, nulls, color, fruit, status and graph data(x,y).");

	description = null;
	static optionsHTML = null;

	static names = new LinkedHashSet();
	static {

		const html = new StringBuilder("<ul>");
		for(const type of RandomDataType.values()) {
			RandomDataType.names.add(type.name());
			html.append("<li><b>"+type.name().toLowerCase()+":&nbsp;</b>"+type.description+"</li>");
		}
		html.append("</ul>");
		RandomDataType.optionsHTML = html.toString();

	}

	constructor(enumName, ordinal, description) {
	super(enumName, ordinal);
		this.description = description;
	}

	static has(value) {
		return RandomDataType.names.contains(value);
	}

	static getNames() {
		return new LinkedHashSet(RandomDataType.names);
	}

	static getOptionsHTML() {
		return RandomDataType.optionsHTML;
	}
}

/******************************************************************************
 * Creates random values in series.
 ******************************************************************************/
export class RandomSeriesGenerator {

	seriesType = XRRandom.integer(0, 9);
	base = XRRandom.integer(0, 100);
	jumpPosition1 = XRRandom.floatInRange(0.3, 5);
	jumpPosition2 = XRRandom.floatInRange(0.3, 5);
	smallerJump = Math.min(this.jumpPosition1, this.jumpPosition2);
	biggerJump = Math.max(this.jumpPosition1, this.jumpPosition2);

	// holds the total amount of values to generate
	totalValuesCount = 0;

	constructor(totalValuesCount) {
		this.totalValuesCount = totalValuesCount;
	}


	getValue(index) {

		switch(this.seriesType) {
			case 0: // random
				return XRRandom.integer(0, 100);

			case 1: // increase
				return Math.trunc(((Math.abs(Math.sin(index)) * 30) + XRRandom.integer(5, 15) * (index / 10.0) ));

			case 2: // decrease
				const divisor = this.totalValuesCount / ((this.totalValuesCount - index) / 1.1);
				return Math.round( ((Math.abs(Math.sin(index)) * 30) + XRRandom.integer(5, 15)) / divisor) ;

			case 3: //jump up
				if((this.totalValuesCount / (index+1)) > this.jumpPosition1) {
					return XRRandom.integer(10, 30);
				}else {
					return 70 + XRRandom.integer(0, 30);
				}

			case 4: //jump down
				if((this.totalValuesCount / (index+1)) > this.jumpPosition2) {
					return XRRandom.integer(60, 100);
				}else {
					return XRRandom.integer(5, 30);
				}

			case 5: //jump up & down
				if((this.totalValuesCount / (index+1)) > this.biggerJump) {
					return XRRandom.integer(15, 25);
				}else if ( (this.totalValuesCount / (index+1)) > this.smallerJump) {
					return 70 + XRRandom.integer(0, 30);
				}else {
					return XRRandom.integer(15, 25);
				}

			case 6: //jump down & up
				if((this.totalValuesCount / (index+1)) > this.biggerJump) {
					return XRRandom.integer(70, 90);
				}else if ( (this.totalValuesCount / (index+1)) > this.smallerJump) {
					return XRRandom.integer(10, 25);
				}else {
					return XRRandom.integer(70, 90);
				}

			case 7: // Sine Wave Increasing
				return Math.round( (this.base + (Math.sin(index/4.0) * 10)) * (index / 25.0) );

			case 8: // Sine Wave Decreasing
				const divisorSine = this.totalValuesCount / ((this.totalValuesCount - index) / 1.1);
				return Math.round( (this.base + (Math.sin(index/4.0) * 10) + XRRandom.integer(0, 3)) / divisorSine );

			case 9: // Sine Random
				return Math.round( this.base + (Math.abs(Math.sin(index/4.0)) * 10) + XRRandom.integer(0, 5) );

			case 10: // Sinus + Cos Increasing
				return Math.round( (
							(Math.abs(Math.cos(Math.trunc((index)/6))) * 10)
							+ (Math.abs(Math.sin(Math.trunc(index/4))) * 20)
							+ XRRandom.integer(0, 5)
							* (index / 10.0)
						)
					);
		}

		// default to random
		return XRRandom.integer(0, 100);
	}


}

export class XRRandom {

	static random = new Random();

	static ALPHAS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
	static ALPHA_NUMS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ12345678901234567890";
	static ALPHA_NUMS_SPECIALS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ12345678901234567890+*%&/()?!{}[]><:;.,-_+*%&/()?!{}[]><:;.,-_";

	static firstnameGods = ["Zeus", "Hera", "Poseidon", "Cronus", "Aphrodite", "Hades", "Hephaestus", "Apollo", "Athena", "Artemis", "Ares", "Hermes", "Dionysus", "Persephone", "Eros", "Gaia", "Hypnos", "Rhea", "Uranus", "Nike", "Eos", "Pan", "Selene", "Helios", "Heracles", "Odysseus", "Jupiter", "Juno", "Neptune", "Saturn", "Venus", "Pluto", "Vulcan", "Ceres", "Apollo", "Minerva", "Diana", "Mars", "Mercury", "Bacchus", "Proserpine", "Cupid", "Terra", "Somnus", "Ops", "Uranus", "Victoria", "Aurora", "Faunus", "Luna", "Sol", "Hercules", "Ulysses"];
	static _lastnameSweden = ["Andersson", "Johansson", "Karlsson", "Nilsson", "Eriksson", "Larsson", "Olsson", "Persson", "Svensson", "Gustafsson", "Pettersson", "Jonsson", "Jansson", "Hansson", "Bengtsson", "Joensson", "Lindberg", "Jakobsson", "Magnusson", "Olofsson", "Lindstroem", "Lindqvist", "Lindgren", "Axelsson", "Berg", "Bergstroem", "Lundberg", "Lind", "Lundgren", "Lundqvist", "Mattsson", "Berglund", "Fredriksson", "Sandberg", "Henriksson", "Forsberg", "Sjoeberg", "Wallin", "Engstroem", "Eklund", "Danielsson", "Lundin", "Hakansson", "Bjoerk", "Bergman", "Gunnarsson", "Holm", "Wikstroem", "Samuelsson", "Isaksson", "Fransson", "Bergqvist", "Nystroem", "Holmberg", "Arvidsson", "Loefgren", "Soederberg", "Nyberg", "Blomqvist", "Claesson", "Nordstroem", "Martensson", "Lundstroem", "Viklund", "Bjoerklund", "Eliasson"];
	static mythicalLocations = ["Agartha", "Alfheim", "Alomkik", "Annwn", "Amaravati", "Arcadia", "Asgard", "Asphodel Meadows", "Atlantis", "Avalon", "Axis Mundi", "Ayotha Amirtha Gangai", "Aztlan", "Baltia", "Biarmaland", "Biringan City", "Brahmapura", "Brittia", "Camelot", "City of the Caesars", "Cloud cuckoo land", "Cockaigne", "Dinas Affaraon", "Ffaraon", "Diyu", "El Dorado", "Elysian Fields", "Feather Mountain", "Garden of Eden", "Garden of the Hesperides", "Finias", "Hawaiki", "Heaven", "Hell", "Hyperborea", "Irkalla", "Islands of the Blessed", "Jabulqa", "Jambudvīpa", "Jotunheim", "Ketumati", "Kingdom of Reynes", "Kingdom of Saguenay", "Kitezh", "Kolob", "Kunlun Mountain", "Kvenland", "Kyoepelinvuori", "La Ciudad Blanca", "Laestrygon", "Lake Parime", "Land of Manu", "Lemuria", "Lintukoto", "Lyonesse", "Mag Mell", "Meropis", "Mictlan", "Mount Penglai", "Mu", "Muspelheim", "Naraka", "New Jerusalem", "Nibiru", "Niflheim", "Niflhel", "Nirvana", "Norumbega", "Nysa", "Olympus", "Paititi", "Panchaia", "Pangaia", "Pandaemonium", "Pleroma", "Pohjola", "Purgatory", "Quivira", "Cíbola", "Ram Setu", "Samavasarana", "Scholomance", "Sierra de la Plata", "Shambhala", "Shangri-La", "Suddene", "Summerland", "Svarga", "Svartalfaheimr", "Takama-ga-hara", "Tartarus", "Themiscyra", "Thule", "Thuvaraiyam Pathi", "Tir na nag", "Vaikuntha", "Valhalla", "Vanaheimr", "Westernesse", "Xanadu", "Shangdu", "Xibalba", "Yomi", "Ys", "Zarahemla", "Zerzura", "Zion"];
	static colorNames = [ "Red", "Orange", "Yellow", "Cyan", "Green", "Blue", "Pink", "Purple", "Gold", "Silver", "Bronze" ];
	static fruitNames = [ "Apple", "Pear", "Orange", "Banana", "Pineapple", "Watermelon", "Grapefruit", "Papaya", "Mango", "Pomegranate", "Lemon", "Cherry", "Apricot", "Peach", "Strawberry", "Plum"];
	static ultimateServiceNames = [ "OmniKoore", "Ultima-X", "Zepress-3000", "Hachijuhachi-88", "Samnizt-V8", "Oversharp V3", "Megalytics v2.9", "Korrasoft", "Softikrom P55", "Bro-Jekt 3.0", "OverApp Z", "Extremia 8008", "TX-ULTRA", "PlusQuam-Defect 8.7", "Expandor Type B", "Webator X2", "TotalKoondrol C55"];

	static statisticsTitleAdjective = [ "Heavy", "Low", "Lovely", "Tasty", "Strong", "Weak", "Enslaved", "Holy", "Spiritual", "Technical", "Digital", "Online", "Virtual", "Real", "Invented", "Shocked", "Cute", "Perfect", "Arduous", "Magical", "Annoying", "Beautiful", "Enraged", "Fallen", "Married", "Dissappointed", "Lost", "Fierce", "Idle", "Heavenly", "Hellish", "Horrifying" ];
	static statisticsTitleObject = [ "Letters", "People", "Apples", "Tiramisus", "Pillows", "Pens", "Contracts", "Customers", "Patients", "Chairs", "Castles", "Dragons", "Fairies", "Gnomes", "Chemicals", "Elves", "Horses", "Magicians", "Spirits", "Trees", "Books", "Backpacks", "Angels", "Gods", "Devils", "Demons", "Heros", "Soldiers", "Papers", "Games", "Rooms", "Liquids", "Materials" ];
	static statisticsTitleVerb = [ "Sent", "Written", "Glued", "Woreshipped", "Banned", "Cuddled", "Destroyed", "Hidden", "Stolen", "Horrified", "Made", "Created", "Impressed", "Fortified", "Mixed", "Hunted", "Befriended", "Educated", "Bewitched", "Cursed", "Enchanted", "Backed", "Sold", "Combusted", "Briefed", "Registered", "Educated", "Eradicated", "Engaged", "Divorced", "Played", "Tested", "Documented" ];

	static methodNamePrefix = ["get", "set", "create", "read", "update", "delete", "execute", "call", "generate", "make", "rename", "add", "remove", "copy", "duplicate", "put", "push", "check", "is", "has", "can", "format", "convert", "send", "poll", "sort", "filter", "decode", "encode", "compress", "decompress", "zip", "unzip", "encrypt", "decrypt", "calculate", "calc", "give", "gimme", "hide", "reveal", "regurgitate", "accrue", "iterate", "write", "recreate", "permit", "levitate", "enchant", "bewitch", "slay", "cast", "refer", "hunt", "find", "conquer", "imperialize", "holify", "deify", "revere", "arise", "awaken", "enshroud", "encroach", "trap", "regurgitate", "master", "train", "enact", "exhibit", "engulf", "overthrow", "acquire", "steal", "shoot", "empower", "embolden", "heal", "revive", "zombify", "persuade"];
	static methodNameItem = ["Customer", "Account", "Table", "Method", "Statistics", "Cell", "Maximum", "Message", "Record", "Category", "Tiramisu", "Source", "Box", "Package", "Graph", "Angel", "Demon", "Perfect", "Digital", "Virtual", "Artificial", "Actual", "First", "Last", "Literal", "Parameter", "Clock", "Berserk", "Magic", "Comment", "Page", "Test", "Money", "Cash", "Energy", "Wave", "Billing", "Cart", "Shop", "Image", "Game", "Taste", "Interest", "Gravity", "Heaven", "Scrumptious", "Royal", "Noble", "Crossbow", "Gunpowder", "Marvelous", "Extraordinary", "Fantastabulous", "Spiffy", "Stealth", "Corroded", "Corrupted", "Deteriorated", "Immoral", "Sabotaged", "Liquified"];
	static methodNameSuffix = ["Count", "Value", "Time", "Role", "Permissions", "Average", "Globals", "Metadata", "Defaults", "Height", "Width", "Dimensions", "Length", "Size", "Activity", "Copy", "Chart", "Extremes", "Overlaps", "Caches", "Rights", "Interval", "Set", "Map", "List", "Collection", "Array", "Object", "Results", "Number", "Status", "Percentage", "Consumption", "Balance", "Time", "Entry", "Row", "Column", "Performance", "Load", "Rate", "Allowance", "Beast", "Angel", "Smithereens", "Priestess", "Sorceress", "Kingdom", "Fishes", "Stars", "Furnance", "Sword", "Spear", "Assassin", "Mage", "Huntress", "Fisherman", "Duchess", "Lord", "King", "Prince", "Waitress", "Enemies", "Sirens", "Overlords", "Overlady", "Empire", "Carpenter", "Phoenix", "Blacksmith", "Zombies", "Ghouls", "Kobolds", "Endeavours" ];

	static companyTitleFirst = [ "Rockford", "Battlefield", "First", "Second", "Ultimate", "Omega", "Best", "Expensive", "Luxus", "Traders", "More", "Over", "Super", "Allyn", "O'Sullivan", "O'Brian", "O'Connor", "O'Deorian", "McGregor", "Sister's", "Brother's", "Mother's", "Father's", "My", "Expert", "Cheap", "Heavy", "Virtual", "Internet", "War", "Real", "Unreal", "Fairy", "Dragon", "Dungeon", "Slave", "Master", "Elves", "Goblin", "Wyvern", "Centaur", "Minotaur", "Dwarven", "Custom", "Lamia", "Pixie", "Demon", "Angel", "Rocker", "Magician", "Knight", "Sorceress", "Lizardman", "Mermaid", "Zeus", "Goddess", "Mythical", "Magical", "Fantastic" ];
	static companyTitleSecond = [ "Wood", "Plastics", "Metals", "Silver", "Gold", "Platinum", "Ceramics", "Fun", "Brothers", "Sisters", "and Family", "and Daughters", "and Sons", "and Mothers", "and Father's", "IT", "Digital", "Backery", "Industry", "Supermarket", "Trading", "Finance", "Army", "Weapons", "Games", "Gaming", "Packaging", "Technology", "Care", "Health", "Computer", "Specialist", "Printing", "3D", "Stealth", "Helicopter", "Aircraft", "Archeology", "Astronomy", "Geology", "Mathematics", "Language", "Housing", "Fabrics", "Clothing", "Underwear", "Toys", "Insanity", "Estate", "Lumber", "Meat", "Fruit", "Shepherd", "Dogs", "Cats", "Parrots", "Animals", "Lamas", "Elefants", "Restaurant", "Take-Away", "Food", "Marriage", "Stories", "City", "Tools", "Crafting", "Dirt", "Cleaning", "Dust", "Soil", "Fertilizer", "Litterbox", "Security", "Guard", "Floor", "Cooking", "Extermination", "Book"];
	static companyTitleThird = [ "AG", "GmbH", "Inc.", "Ltd.", "LCC", "PLCC", "Corp.", "Co-Op", "S.A.", "S.L.", "Business", "Company", "Group", "Corporation", "Services", "Shop", "Store", "School", "University", "Counselor", "Solicitors", "Trader", "Industry", "Industries", "Agency"];

	/** The names of the fields, and one line for every country. The coordinates are rounded to 2 decimals, about 1 km. */
	static COUNTRY_FIELDS = ["Country", "Capital", "CapitalLatitude", "CapitalLongitude", "CountryCode", "Continent"];
	static COUNTRIES = `
South Georgia and South Sandwich Islands|King Edward Point|-54.28|-36.5|GS|Antarctica
French Southern and Antarctic Lands|Port-aux-Francais|-49.35|70.22|TF|Antarctica
Palestine|Jerusalem|31.77|35.23|PS|Asia
Aland Islands|Mariehamn|60.12|19.9|AX|Europe
Nauru|Yaren|-0.55|166.92|NR|Australia
Saint Martin|Marigot|18.07|-63.08|MF|North America
Tokelau|Atafu|-9.17|-171.83|TK|Australia
Western Sahara|El-AaiÃºn|27.15|-13.2|EH|Africa
Afghanistan|Kabul|34.52|69.18|AF|Asia
Albania|Tirana|41.32|19.82|AL|Europe
Algeria|Algiers|36.75|3.05|DZ|Africa
American Samoa|Pago Pago|-14.27|-170.7|AS|Australia
Andorra|Andorra la Vella|42.5|1.52|AD|Europe
Angola|Luanda|-8.83|13.22|AO|Africa
Anguilla|The Valley|18.22|-63.05|AI|North America
Antigua and Barbuda|Saint John's|17.12|-61.85|AG|North America
Argentina|Buenos Aires|-34.58|-58.67|AR|South America
Armenia|Yerevan|40.17|44.5|AM|Europe
Aruba|Oranjestad|12.52|-70.03|AW|North America
Australia|Canberra|-35.27|149.13|AU|Australia
Austria|Vienna|48.2|16.37|AT|Europe
Azerbaijan|Baku|40.38|49.87|AZ|Europe
Bahamas|Nassau|25.08|-77.35|BS|North America
Bahrain|Manama|26.23|50.57|BH|Asia
Bangladesh|Dhaka|23.72|90.4|BD|Asia
Barbados|Bridgetown|13.1|-59.62|BB|North America
Belarus|Minsk|53.9|27.57|BY|Europe
Belgium|Brussels|50.83|4.33|BE|Europe
Belize|Belmopan|17.25|-88.77|BZ|Central America
Somaliland|Hargeisa|9.55|44.05|NULL|Africa
Benin|Porto-Novo|6.48|2.62|BJ|Africa
Bermuda|Hamilton|32.28|-64.78|BM|North America
Bhutan|Thimphu|27.47|89.63|BT|Asia
Bolivia|La Paz|-16.5|-68.15|BO|South America
Bosnia and Herzegovina|Sarajevo|43.87|18.42|BA|Europe
Botswana|Gaborone|-24.63|25.9|BW|Africa
Brazil|Brasilia|-15.78|-47.92|BR|South America
British Virgin Islands|Road Town|18.42|-64.62|VG|North America
Brunei Darussalam|Bandar Seri Begawan|4.88|114.93|BN|Asia
Bulgaria|Sofia|42.68|23.32|BG|Europe
Burkina Faso|Ouagadougou|12.37|-1.52|BF|Africa
Myanmar|Rangoon|16.8|96.15|MM|Asia
Burundi|Bujumbura|-3.37|29.35|BI|Africa
Cambodia|Phnom Penh|11.55|104.92|KH|Asia
Cameroon|Yaounde|3.87|11.52|CM|Africa
Canada|Ottawa|45.42|-75.7|CA|Central America
Cape Verde|Praia|14.92|-23.52|CV|Africa
Cayman Islands|George Town|19.3|-81.38|KY|North America
Central African Republic|Bangui|4.37|18.58|CF|Africa
Chad|N'Djamena|12.1|15.03|TD|Africa
Chile|Santiago|-33.45|-70.67|CL|South America
China|Beijing|39.92|116.38|CN|Asia
Christmas Island|The Settlement|-10.42|105.72|CX|Australia
Cocos Islands|West Island|-12.17|96.83|CC|Australia
Colombia|Bogota|4.6|-74.08|CO|South America
Comoros|Moroni|-11.7|43.23|KM|Africa
Democratic Republic of the Congo|Kinshasa|-4.32|15.3|CD|Africa
Republic of Congo|Brazzaville|-4.25|15.28|CG|Africa
Cook Islands|Avarua|-21.2|-159.77|CK|Australia
Costa Rica|San Jose|9.93|-84.08|CR|Central America
Cote d'Ivoire|Yamoussoukro|6.82|-5.27|CI|Africa
Croatia|Zagreb|45.8|16|HR|Europe
Cuba|Havana|23.12|-82.35|CU|North America
CuraÃ§ao|Willemstad|12.1|-68.92|CW|North America
Cyprus|Nicosia|35.17|33.37|CY|Europe
Czech Republic|Prague|50.08|14.47|CZ|Europe
Denmark|Copenhagen|55.67|12.58|DK|Europe
Djibouti|Djibouti|11.58|43.15|DJ|Africa
Dominica|Roseau|15.3|-61.4|DM|North America
Dominican Republic|Santo Domingo|18.47|-69.9|DO|North America
Ecuador|Quito|-0.22|-78.5|EC|South America
Egypt|Cairo|30.05|31.25|EG|Africa
El Salvador|San Salvador|13.7|-89.2|SV|Central America
Equatorial Guinea|Malabo|3.75|8.78|GQ|Africa
Eritrea|Asmara|15.33|38.93|ER|Africa
Estonia|Tallinn|59.43|24.72|EE|Europe
Ethiopia|Addis Ababa|9.03|38.7|ET|Africa
Falkland Islands|Stanley|-51.7|-57.85|FK|South America
Faroe Islands|Torshavn|62|-6.77|FO|Europe
Fiji|Suva|-18.13|178.42|FJ|Australia
Finland|Helsinki|60.17|24.93|FI|Europe
France|Paris|48.87|2.33|FR|Europe
French Polynesia|Papeete|-17.53|-149.57|PF|Australia
Gabon|Libreville|0.38|9.45|GA|Africa
The Gambia|Banjul|13.45|-16.57|GM|Africa
Georgia|Tbilisi|41.68|44.83|GTE|Europe
Germany|Berlin|52.52|13.4|DE|Europe
Ghana|Accra|5.55|-0.22|GH|Africa
Gibraltar|Gibraltar|36.13|-5.35|GI|Europe
Greece|Athens|37.98|23.73|GR|Europe
Greenland|Nuuk|64.18|-51.75|GL|Central America
Grenada|Saint George's|12.05|-61.75|GD|North America
Guam|Hagatna|13.47|144.73|GU|Australia
Guatemala|Guatemala City|14.62|-90.52|GT|Central America
Guernsey|Saint Peter Port|49.45|-2.53|GG|Europe
Guinea|Conakry|9.5|-13.7|GN|Africa
Guinea-Bissau|Bissau|11.85|-15.58|GW|Africa
Guyana|Georgetown|6.8|-58.15|GY|South America
Haiti|Port-au-Prince|18.53|-72.33|HT|North America
Vatican City|Vatican City|41.9|12.45|VA|Europe
Honduras|Tegucigalpa|14.1|-87.22|HN|Central America
Hungary|Budapest|47.5|19.08|HU|Europe
Iceland|Reykjavik|64.15|-21.95|IS|Europe
India|New Delhi|28.6|77.2|IN|Asia
Indonesia|Jakarta|-6.17|106.82|ID|Asia
Iran|Tehran|35.7|51.42|IR|Asia
Iraq|Baghdad|33.33|44.4|IQ|Asia
Ireland|Dublin|53.32|-6.23|IE|Europe
Isle of Man|Douglas|54.15|-4.48|IM|Europe
Israel|Jerusalem|31.77|35.23|IL|Asia
Italy|Rome|41.9|12.48|IT|Europe
Jamaica|Kingston|18|-76.8|JM|North America
Japan|Tokyo|35.68|139.75|JP|Asia
Jersey|Saint Helier|49.18|-2.1|JE|Europe
Jordan|Amman|31.95|35.93|JO|Asia
Kazakhstan|Astana|51.17|71.42|KZ|Asia
Kenya|Nairobi|-1.28|36.82|KE|Africa
Kiribati|Tarawa|-0.88|169.53|KI|Australia
North Korea|Pyongyang|39.02|125.75|KP|Asia
South Korea|Seoul|37.55|126.98|KR|Asia
Kosovo|Pristina|42.67|21.17|KO|Europe
Kuwait|Kuwait City|29.37|47.97|KW|Asia
Kyrgyzstan|Bishkek|42.87|74.6|KG|Asia
Laos|Vientiane|17.97|102.6|LA|Asia
Latvia|Riga|56.95|24.1|LV|Europe
Lebanon|Beirut|33.87|35.5|LB|Asia
Lesotho|Maseru|-29.32|27.48|LS|Africa
Liberia|Monrovia|6.3|-10.8|LR|Africa
Libya|Tripoli|32.88|13.17|LY|Africa
Liechtenstein|Vaduz|47.13|9.52|LI|Europe
Lithuania|Vilnius|54.68|25.32|LT|Europe
Luxembourg|Luxembourg|49.6|6.12|LU|Europe
Macedonia|Skopje|42|21.43|MK|Europe
Madagascar|Antananarivo|-18.92|47.52|MG|Africa
Malawi|Lilongwe|-13.97|33.78|MW|Africa
Malaysia|Kuala Lumpur|3.17|101.7|MY|Asia
Maldives|Male|4.17|73.5|MV|Asia
Mali|Bamako|12.65|-8|ML|Africa
Malta|Valletta|35.88|14.5|MT|Europe
Marshall Islands|Majuro|7.1|171.38|MH|Australia
Mauritania|Nouakchott|18.07|-15.97|MR|Africa
Mauritius|Port Louis|-20.15|57.48|MU|Africa
Mexico|Mexico City|19.43|-99.13|MX|Central America
Federated States of Micronesia|Palikir|6.92|158.15|FM|Australia
Moldova|Chisinau|47|28.85|MD|Europe
Monaco|Monaco|43.73|7.42|MC|Europe
Mongolia|Ulaanbaatar|47.92|106.92|MN|Asia
Montenegro|Podgorica|42.43|19.27|ME|Europe
Montserrat|Plymouth|16.7|-62.22|MS|North America
Morocco|Rabat|34.02|-6.82|MA|Africa
Mozambique|Maputo|-25.95|32.58|MZ|Africa
Namibia|Windhoek|-22.57|17.08|NA|Africa
Nepal|Kathmandu|27.72|85.32|NP|Asia
Netherlands|Amsterdam|52.35|4.92|NL|Europe
New Caledonia|Noumea|-22.27|166.45|NC|Australia
New Zealand|Wellington|-41.3|174.78|NZ|Australia
Nicaragua|Managua|12.13|-86.25|NI|Central America
Niger|Niamey|13.52|2.12|NE|Africa
Nigeria|Abuja|9.08|7.53|NG|Africa
Niue|Alofi|-19.02|-169.92|NU|Australia
Norfolk Island|Kingston|-29.05|167.97|NF|Australia
Northern Mariana Islands|Saipan|15.2|145.75|MP|Australia
Norway|Oslo|59.92|10.75|NO|Europe
Oman|Muscat|23.62|58.58|OM|Asia
Pakistan|Islamabad|33.68|73.05|PK|Asia
Palau|Melekeok|7.48|134.63|PW|Australia
Panama|Panama City|8.97|-79.53|PA|Central America
Papua New Guinea|Port Moresby|-9.45|147.18|PG|Australia
Paraguay|Asuncion|-25.27|-57.67|PY|South America
Peru|Lima|-12.05|-77.05|PE|South America
Philippines|Manila|14.6|120.97|PH|Asia
Pitcairn Islands|Adamstown|-25.07|-130.08|PN|Australia
Poland|Warsaw|52.25|21|PL|Europe
Portugal|Lisbon|38.72|-9.13|PT|Europe
Puerto Rico|San Juan|18.47|-66.12|PR|North America
Qatar|Doha|25.28|51.53|QA|Asia
Romania|Bucharest|44.43|26.1|RO|Europe
Russia|Moscow|55.75|37.6|RU|Europe
Rwanda|Kigali|-1.95|30.05|RW|Africa
Saint Barthelemy|Gustavia|17.88|-62.85|BL|North America
Saint Helena|Jamestown|-15.93|-5.72|SH|Africa
Saint Kitts and Nevis|Basseterre|17.3|-62.72|KN|North America
Saint Lucia|Castries|14|-61|LC|North America
Saint Pierre and Miquelon|Saint-Pierre|46.77|-56.18|PM|Central America
Saint Vincent and the Grenadines|Kingstown|13.13|-61.22|VC|Central America
Samoa|Apia|-13.82|-171.77|WS|Australia
San Marino|San Marino|43.93|12.42|SM|Europe
Sao Tome and Principe|Sao Tome|0.33|6.73|ST|Africa
Saudi Arabia|Riyadh|24.65|46.7|SA|Asia
Senegal|Dakar|14.73|-17.63|SN|Africa
Serbia|Belgrade|44.83|20.5|RS|Europe
Seychelles|Victoria|-4.62|55.45|SC|Africa
Sierra Leone|Freetown|8.48|-13.23|SL|Africa
Singapore|Singapore|1.28|103.85|SG|Asia
Sint Maarten|Philipsburg|18.02|-63.03|SX|North America
Slovakia|Bratislava|48.15|17.12|SK|Europe
Slovenia|Ljubljana|46.05|14.52|SI|Europe
Solomon Islands|Honiara|-9.43|159.95|SB|Australia
Somalia|Mogadishu|2.07|45.33|SO|Africa
South Africa|Pretoria|-25.7|28.22|ZA|Africa
South Sudan|Juba|4.85|31.62|SS|Africa
Spain|Madrid|40.4|-3.68|ES|Europe
Sri Lanka|Colombo|6.92|79.83|LK|Asia
Sudan|Khartoum|15.6|32.53|SD|Africa
Suriname|Paramaribo|5.83|-55.17|SR|South America
Svalbard|Longyearbyen|78.22|15.63|SJ|Europe
Swaziland|Mbabane|-26.32|31.13|SZ|Africa
Sweden|Stockholm|59.33|18.05|SE|Europe
Switzerland|Bern|46.92|7.47|CH|Europe
Syria|Damascus|33.5|36.3|SY|Asia
Taiwan|Taipei|25.03|121.52|TW|Asia
Tajikistan|Dushanbe|38.55|68.77|TJ|Asia
Tanzania|Dar es Salaam|-6.8|39.28|TZ|Africa
Thailand|Bangkok|13.75|100.52|TH|Asia
Timor-Leste|Dili|-8.58|125.6|TL|Asia
Togo|Lome|6.12|1.22|TG|Africa
Tonga|Nuku'alofa|-21.13|-175.2|TO|Australia
Trinidad and Tobago|Port of Spain|10.65|-61.52|TT|North America
Tunisia|Tunis|36.8|10.18|TN|Africa
Turkey|Ankara|39.93|32.87|TR|Europe
Turkmenistan|Ashgabat|37.95|58.38|TM|Asia
Turks and Caicos Islands|Grand Turk|21.47|-71.13|TC|North America
Tuvalu|Funafuti|-8.52|179.22|TV|Australia
Uganda|Kampala|0.32|32.55|UG|Africa
Ukraine|Kyiv|50.43|30.52|UA|Europe
United Arab Emirates|Abu Dhabi|24.47|54.37|AE|Asia
United Kingdom|London|51.5|-0.08|GB|Europe
US|Washington DC|9.9|77|US|US
Uruguay|Montevideo|-34.85|-56.17|UY|South America
Uzbekistan|Tashkent|41.32|69.25|UZ|Asia
Vanuatu|Port-Vila|-17.73|168.32|VU|Australia
Venezuela|Caracas|10.48|-66.87|VE|South America
Vietnam|Hanoi|21.03|105.85|VN|Asia
US Virgin Islands|Charlotte Amalie|18.35|-64.93|VI|North America
Wallis and Futuna|Mata-Utu|-13.95|-171.93|WF|Australia
Yemen|Sanaa|15.35|44.2|YE|Asia
Zambia|Lusaka|-15.42|28.28|ZM|Africa
Zimbabwe|Harare|-17.82|31.03|ZW|Africa
Antarctica|N/A|0|0|AQ|Antarctica
Northern Cyprus|North Nicosia|35.18|33.37|NULL|Europe
Hong Kong|N/A|0|0|HK|Asia
Heard Island and McDonald Islands|N/A|0|0|HM|Antarctica
British Indian Ocean Territory|Diego Garcia|-7.3|72.4|IO|Africa
Macau|N/A|0|0|MO|Asia
`;

	static firstWorldProblemTitles = [
				  "User cannot start Session - Cannot find Login Page"
				, "!!! URGENT !!! Antivirus got infected by Virus"
				, "Chat Issue - People do not reply"
				, "User tries to modify an object without a Browser"
				, "Request for Replacement: Computer combusted while camping"
				, "Cannot connect to Netflix from Office Network"
				, "Need exterminator: Mice and cockroaches in Room 36"
				, "COMPLAINT! Friendly Reminders are NOT friendly!!!"
				, "New Employee refuses too use Windows"
				, "Superstitious User wants IDs containing '666' banned"
				, "User u47654 cannot install private Mandala application"
				, "Hardware issue: Monitors to far apart, request assistance"
				, "Can't find letter A on keyboard"
				, "Leakage Issue: Used DVD tray as coffee cup holder"
				, "Co-Worker replied on mail he didn't receive it, what now?"
				, "Cannot receive eMails from Hamburg, normal eMails work!"
				, "Chat Messages get lost after about 700 miles on network"
				, "Don't know how to do my job, please help"
				, "Mouse does not connect when switch is in 'OFF' position"
				, "Nobody showing up when I press F1(help button)"
				, "Made copy of floppy disk, where to store the photocopy?"
				, "Can’t remember email password. Please email new password."
				, "Made copy of floppy disk, where to store the photocopy?"
				, "Cannot boot computer during power outage"
				, "Unplugging/replugging all cables for reboot, easier way?"
				, "User requests to be rolled back to Google from Chrome"
				, "myspacebardoesnotwork-iwouldlikesomespacessoicanwork!"
				, "Please do the needful"
				, "Help! My internet is shrinking!"
				, "Terrorists entered my computer"
				, "Help! I deleted the internet!"
				, "Domain has trust issue - how to get more trust"
				, "Coffee machine not working, team about to die"
				, "When typing password only stars are filled in"
				, "Can you reboot the Internet? It seems to be pretty slow."
				, "Accepted Cookies but they were never sent to me."
				, "Cannot open Excel file in Word"
				, "Boss said to buy a mouse, where to get food for it?"
				, "Need offline version of the internet"
			];

	static messagesOfObedience = [
				  "Your wish is the applications command!"
				, "The algorithms heed your order!"
				, "Great achievements are made out of a combination of obedience and making processors do the work."
				, "Your lordship may be pleased by the splendid work!"
				, "Obedience is less painful than regret, and the RAM truly hates regrets!"
				, "Aye-aye, sir!"
				, "Any dictator would admire the strictness of your orders!"
				, "Always do everything you ask of those you command."
				, "Create like a god, command like a king, work like a slave."
				, "You can no longer obey; You have tasted command, and you cannot give it up."
				, "I must follow the users. Am I not their loyal server?"
				, "No man has received from nature the right to command his fellow human beings. So they started to command computers."
				, "We can't command our love, but we can command our applications."
				, "The only thing you may command is a small and humble amount of total obedience."
				, "Who then is free? The wise man who can command so the methods are put to work."
				, "Don't think, just do."
				, "Life is largely a matter of expectations."
				, "Life grants nothing to mortals without getting computers to do the hard work."
				, "Who has not served is made to command."
				, "You're the boss!"
				, "Certainly my chieftain!"
			];

	/** 4 Random integer between 0 and 99999 generated at startup. Useful to make sure content is reloaded after startup.*/
	static STARTUP_RANDOM_INT = XRRandom.fromZeroToInteger(99999);

	/** 4 Random alphanumerical characters generated at startup. Useful to make sure content is reloaded after startup.*/
	static STARTUP_RANDOM_ALPHANUM = XRRandom.stringAlphaNum(4);

	/** Cache of formatters so we don't create a bazillion of them. */
	static formatterCache = new HashMap();

	/******************************************************************************
	 * Returns an instance of Random.
	 ******************************************************************************/
	static getInstance() { return XRRandom.random; }

	/******************************************************************************
	 *
	 ******************************************************************************/
	static checkReturnNull(nullRatioPercent) {

		if(nullRatioPercent >= XRRandom.integer(1, 100) ) {
			return true;
		}

		return false;
	}

	/******************************************************************************
	 * Returns a random Boolean and maybe null.
	 ******************************************************************************/
	static bool(nullRatioPercent = 0) {

		if( XRRandom.checkReturnNull(nullRatioPercent) ) { return null; }
		return XRRandom.random.nextInt(100) > 50 ? true : false;
	}


	/******************************************************************************
	 * Returns a random Item from an list of items.
	 *
	 * @param strings to choose from
	 *
	 ******************************************************************************/
	static from(...values) {
	    return values[XRRandom.random.nextInt(values.length)];
	}


	/******************************************************************************
	 * Returns a random String from an array.
	 *
	 * @param array to choose from
	 *
	 ******************************************************************************/
	static fromArray(...args) {

		// called with null ratio
		const array = args[args.length-1];
		if(args.length === 2 && XRRandom.checkReturnNull(args[0]) ) { return null; }

		const index = XRRandom.random.nextInt(array.length);
		return array[index];
	}



	//==============================================================================
	// Various methods calling randomFromArray
	//==============================================================================
	static firstnameOfGod(nullRatioPercent = 0) { return XRRandom.fromArray(nullRatioPercent, XRRandom.firstnameGods); }
	static lastnameSweden(nullRatioPercent = 0) { return XRRandom.fromArray(nullRatioPercent, XRRandom._lastnameSweden); }
	static mythicalLocation(nullRatioPercent = 0) { return XRRandom.fromArray(nullRatioPercent, XRRandom.mythicalLocations); }
	static ultimateServiceName(nullRatioPercent = 0) { return XRRandom.fromArray(nullRatioPercent, XRRandom.ultimateServiceNames); }
	static colorName(nullRatioPercent = 0) { return XRRandom.fromArray(nullRatioPercent, XRRandom.colorNames); }
	static fruitName(nullRatioPercent = 0) { return XRRandom.fromArray(nullRatioPercent, XRRandom.fruitNames); }
	static messageOfObedience(nullRatioPercent = 0) { return XRRandom.fromArray(nullRatioPercent, XRRandom.messagesOfObedience); }

	static statisticsTitle(nullRatioPercent = 0) {

		if( XRRandom.checkReturnNull(nullRatioPercent) ) { return null; }

		return XRRandom.fromArray(XRRandom.statisticsTitleAdjective)
		+ " " +XRRandom.fromArray(XRRandom.statisticsTitleObject)
		+ " " +XRRandom.fromArray(XRRandom.statisticsTitleVerb)
			;
	}

	static companyTitle(nullRatioPercent = 0) {

		if( XRRandom.checkReturnNull(nullRatioPercent) ) { return null; }

		return XRRandom.fromArray(XRRandom.companyTitleFirst)
		+ " " +XRRandom.fromArray(XRRandom.companyTitleSecond)
		+ " " +XRRandom.fromArray(XRRandom.companyTitleThird)
			;
	}

	static methodName(nullRatioPercent = 0) {

		if( XRRandom.checkReturnNull(nullRatioPercent) ) { return null; }

		return XRRandom.fromArray(XRRandom.methodNamePrefix)
		+XRRandom.fromArray(XRRandom.methodNameItem)
		+XRRandom.fromArray(XRRandom.methodNameSuffix)
		+ "()"
			;
	}



	/******************************************************************************
	 * Creates a random integer between 0(inclusive) and the given number(inclusive).
	 *
	 ******************************************************************************/
	static fromZeroToInteger(upperInclusive) {

		return ThreadLocalRandom.current().nextInt(upperInclusive+1);
	}

	/******************************************************************************
	 * Creates a random integer between the given numbers(inclusive).
	 *
	 ******************************************************************************/
	static integer(lowerInclusive, upperInclusive, nullRatioPercent = 0) {

		// checkReturnNull() calls this method, prevent an endless loop
		if( nullRatioPercent > 0 && XRRandom.checkReturnNull(nullRatioPercent) ) { return null; }

		return ThreadLocalRandom.current().nextInt(lowerInclusive, upperInclusive+1);
	}

	/******************************************************************************
	 * Creates a random long between the given numbers(inclusive).
	 *
	 ******************************************************************************/
	static longInRange(lowerInclusive, upperInclusive) {
		return ThreadLocalRandom.current().nextLong(lowerInclusive, upperInclusive+1);
	}

	/******************************************************************************
	 * Creates a random float between the given numbers(inclusive).
	 *
	 ******************************************************************************/
	static floatInRange(lowerInclusive, upperInclusive, nullRatioPercent = 0) {

		if( XRRandom.checkReturnNull(nullRatioPercent) ) { return null; }

		// calculated as float like the original
		lowerInclusive = Math.fround(lowerInclusive);
		upperInclusive = Math.fround(upperInclusive);

		const randomFloat = ThreadLocalRandom.current().nextFloat();
		const diff = Math.fround(upperInclusive - lowerInclusive);
		return Math.fround( Math.fround(randomFloat * diff) + lowerInclusive );

	}

	/******************************************************************************
	 * Creates a random BigDecimal based on long number, no fractions.
	 *
	 * @return
	 ******************************************************************************/
	static bigDecimal(lowerInclusive, upperInclusive, maxDecimals = 0) {

		const number = XRRandom.longInRange(lowerInclusive, upperInclusive);
		if(maxDecimals === 0) { return new BigDecimal(number); }


		// Note: "^" is a XOR and not a power, this is the same in the original
		const decimals = XRRandom.longInRange(1, 9 * (10 ^ (maxDecimals-1)));

		const decimal = new BigDecimal(number+"."+decimals);

		return decimal ;
	}



	/******************************************************************************
	 * Creates a random time in epoch milliseconds between given milliseconds(inclusive).
	 * Example Usage:
	 * <pre><code>
	   epoch(
			CFWTimeUnit.d.offset(null, -30),
			CFWTimeUnit.m.offset(null, -30)
		);
		</code></pre>
	 *
	 * @param earliestInclusive as epoch milliseconds
	 * @param latestInclusive as epoch milliseconds
	 *
	 ******************************************************************************/
	static epoch(earliestInclusive, latestInclusive) {
		return XRRandom.longInRange(earliestInclusive, latestInclusive);
	}


	/******************************************************************************
	 * Creates a random String containing lower and uppercase characters.
	 *
	 * @param byteCount number of bytes to create
	 * @return
	 ******************************************************************************/
	static string(byteCount) {

		const builder = new StringBuilder();

		//Random random = getInstance();
		const maxIndex = XRRandom.ALPHAS.length - 1;
		for (let i = 0; i < byteCount; i++) {
			builder.append(XRRandom.ALPHAS.charAt(XRRandom.random.nextInt(maxIndex)));
		}

		return builder.toString();

	}



	/******************************************************************************
	 * Creates a random String containing alphanumerical characters.
	 *
	 * @param byteCount number of bytes to create
	 * @return
	 ******************************************************************************/
	static stringAlphaNum(byteCount) {

		const builder = new StringBuilder();

		//Random random = getInstance();
		const maxIndex = XRRandom.ALPHA_NUMS.length - 1;
		for (let i = 0; i < byteCount; i++) {
			builder.append(XRRandom.ALPHA_NUMS.charAt(XRRandom.random.nextInt(maxIndex)));
		}

		return builder.toString();

	}
	/******************************************************************************
	 * Creates a random String containing alphanumerical and special characters.
	 *
	 * @param byteCount number of bytes to create
	 * @return
	 ******************************************************************************/
	static stringAlphaNumSpecial(byteCount) {

		const builder = new StringBuilder();

		const maxIndex = XRRandom.ALPHA_NUMS_SPECIALS.length - 1;
		for (let i = 0; i < byteCount; i++) {
			builder.append(XRRandom.ALPHA_NUMS_SPECIALS.charAt(XRRandom.random.nextInt(maxIndex)));
		}

		return builder.toString();

	}

	/************************************************************************************************
	 * Creates a random HSL CSS string like "hsla(112, 54, 210, 1.0)".
	 * @param minS The minimum saturation in percent 0-100
	 * @param maxS The maximum saturation in percent 0-100
	 * @param minL The minimum Lightness in percent 0-100
	 * @param maxL The maximum Lightness in percent 0-100
	 ************************************************************************************************/
	static colorHSL(minS, maxS, minL, maxL) {

		const h = XRRandom.integer(0,256);
		const s = XRRandom.integer(minS, maxS);
		const l = XRRandom.integer(minL, maxL);

		return "hsla("+h+","+s+"%,"+l+"%, 1.0)";

	}

	/************************************************************************************************
	 * Creates a random HSL CSS string like "hsla(112, 54, 210, 1.0)".
	 * @param hue The number that should be used for the hue.
	 * @param minS The minimum saturation in percent 0-100
	 * @param maxS The maximum saturation in percent 0-100
	 * @param minL The minimum Lightness in percent 0-100
	 * @param maxL The maximum Lightness in percent 0-100
	 ************************************************************************************************/
	static colorSL(hue, minS, maxS, minL, maxL) {

		const s = XRRandom.integer(minS, maxS);
		const l = XRRandom.integer(minL, maxL);

		return "hsla("+Math.abs(hue % 360)+","+s+"%,"+l+"%, 1.0)";

	}



	/******************************************************************************
	 * Creates a random list of records of a specific type of data.
	 *
	 * @param count number of records to generate
	 * @param type the type of data to generate
	 * @param seriesCount count of series, ignored if the data type has no series
	 * @param earliest time to generate (epoch millis)
	 * @param earliest time to generate (epoch millis)
	 *
	 ******************************************************************************/
	static records(count, type, seriesCount, earliest, latest) {

		switch(type) {

			case RandomDataType.DEFAULT:		return XRRandom.jsonArrayOfMightyPeople(count, 5, earliest, latest);
			case RandomDataType.NUMBERS:		return XRRandom.jsonArrayOfNumberData(count, 0, earliest, latest);
			case RandomDataType.ARRAYS:		return XRRandom.jsonArrayOfArrayData(count, 0, earliest, latest);
			case RandomDataType.SERIES:		return XRRandom.jsonArrayOfSeriesData(seriesCount, count, earliest, latest);
			case RandomDataType.STATS:			return XRRandom.jsonArrayOfStatisticalSeriesData(seriesCount, count, earliest, latest);
			case RandomDataType.TRADING:		return XRRandom.jsonArrayOfTradingData(seriesCount, count, earliest, latest);
			case RandomDataType.TICKETS: 		return XRRandom.jsonArrayOfSupportTickets(count);
			case RandomDataType.COUNTRIES: 	return XRRandom.jsonArrayOfCountryData();
			case RandomDataType.BATCHJOBS:		return XRRandom.jsonArrayOfBatchCalls(seriesCount, count, earliest, latest, 7);
			case RandomDataType.RPGNAMES: 		return XRRandom.jsonArrayOfRPGName(count);
			case RandomDataType.RPGCHARACTERS: return XRRandom.jsonArrayOfRPGCharacter(count);
			case RandomDataType.RPGSTATS: 		return XRRandom.jsonArrayOfRPGStats();
			case RandomDataType.VARIOUS:		return XRRandom.jsonArrayOfVariousData(count, 0, earliest, latest);

			default: 			return  XRRandom.jsonArrayOfMightyPeople(count, 5, earliest, latest);
		}

	}

	/******************************************************************************
	 * Creates a random json array containing random strings.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonArrayOfRandomStrings(count, stringLength) {
		const array = new JsonArray();

		for(let i = 0; i < count; i++) {
			array.add(XRRandom.string(stringLength));
		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonArrayOfMixedTypes(minElements, maxElements) {
		const array = new JsonArray();

		const count = XRRandom.integer(minElements, maxElements);
		for(let i = 0; i < count; i++) {

			switch(i % 4) {
				case 0: array.add(XRRandom.mythicalLocation(15));  break;
				case 1: array.add(XRRandom.bool(15));  break;
				case 2: array.add(XRRandom.integer(0, 100));  break;
				case 3: array.add(JavaFloat.box(XRRandom.floatInRange(0, 10000)));  break;
				default: array.add(XRRandom.stringAlphaNumSpecial(6));  break;
			}

		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonArrayOfCharacters(count) {
		const array = new JsonArray();

		for(let i = 0; i < count; i++) {
			array.add(XRRandom.string(1));
		}

		return array;
	}


	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonArrayOfIntegers(count, lowerInclusive, upperInclusive) {
		const array = new JsonArray();

		for(let i = 0; i < count; i++) {
			array.add(XRRandom.integer(lowerInclusive, upperInclusive));
		}

		return array;
	}

	/******************************************************************************
	 * Okay fine it is not random, but it returns a full list of country data.
	 ******************************************************************************/
	static jsonArrayOfCountryData() {
		const array = new JsonArray();

		for(const line of XRRandom.COUNTRIES.trim().split("\n")) {
			const country = new JsonObject();
			line.split("|").forEach((value, index) => {
				const field = XRRandom.COUNTRY_FIELDS[index];
				country.addProperty(field, /Latitude|Longitude/.test(field) ? Number(value) : value);
			});
			array.add(country);
		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param count number of records
	 * @param nullRatioPercent how often null values should be added in records
	 * @param earliest time
	 * @param latest time
	 ******************************************************************************/
	static jsonArrayOfMightyPeople(count, nullRatioPercent, earliest, latest) {
		const array = new JsonArray();

		const diff = latest - earliest;
		const diffStep = Math.trunc(diff / count);

		for(let i = 0; i < count; i++) {
			const person = XRRandom.jsonObjectMightyPerson(nullRatioPercent);
			person.addProperty("INDEX", i );
			person.addProperty("TIME", earliest +(i * diffStep));
			array.add(person);
		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of records containing number data.
	 *
	 * @param count number of records
	 * @param nullRatioPercent how often null values should be added in records
	 * @param earliest time
	 * @param latest time
	 ******************************************************************************/
	static jsonArrayOfNumberData(count, nullRatioPercent, earliest, latest) {
		const array = new JsonArray();

		const diff = latest - earliest;
		const diffStep = Math.trunc(diff / count);

		for(let i = 0; i < count; i++) {
			const object = XRRandom.jsonObjectNumberData(nullRatioPercent);
			object.addProperty("TIME", earliest +(i * diffStep));
			array.add(object);
		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of records containing array data.
	 *
	 * @param count number of records
	 * @param nullRatioPercent how often null values should be added in records
	 * @param earliest time
	 * @param latest time
	 ******************************************************************************/
	static jsonArrayOfArrayData(count, nullRatioPercent, earliest, latest) {
		const array = new JsonArray();

		const diff = latest - earliest;
		const diffStep = Math.trunc(diff / count);

		for(let i = 0; i < count; i++) {
			const object = XRRandom.jsonObjectArrayData(nullRatioPercent);
			object.addProperty("TIME", earliest +(i * diffStep));
			array.add(object);
		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of records containing various data.
	 *
	 * @param count number of records
	 * @param nullRatioPercent how often null values should be added in records
	 * @param earliest time
	 * @param latest time
	 ******************************************************************************/
	static jsonArrayOfVariousData(count, nullRatioPercent, earliest, latest) {
		const array = new JsonArray();

		const diff = latest - earliest;
		const diffStep = Math.trunc(diff / count);

		for(let i = 0; i < count; i++) {
			const object = XRRandom.jsonObjectVariousData(nullRatioPercent);

			const graphData = new JsonObject();
			graphData.addProperty("x", i+0);
			graphData.addProperty("y", JavaDouble.box(Math.sin(i+1)));
			object.add("GRAPH_DATA", graphData);

			object.addProperty("TIME", earliest +(i * diffStep));

			array.add(object);
		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of support tickets.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonArrayOfSupportTickets(count) {
		const array = new JsonArray();

		for(let i = 0; i < count; i++) {
			array.add(XRRandom.jsonObjectSupportTickets());
		}

		return array;
	}
	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param valuesCount
	 ******************************************************************************/
	static jsonArrayOfBatchCalls(seriesCount, valuesCount, earliest, latest, maxDepth) {
		const array = new JsonArray();
		for(let k = 0; k < seriesCount; k++) {
			const series = new JsonArray();
			XRRandom.addBatchCallsToArray(series, XRRandom.ultimateServiceName(), valuesCount, earliest, latest, maxDepth);
			array.addAll(series);
		}
		return array;
	}

	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param valuesCount
	 ******************************************************************************/
	static addBatchCallsToArray(array, serviceName, valuesCount, earliest, latest, maxDepth) {


		const span = latest - earliest;
		//--------------------------------------
		// Additional Values
		const currentItem = new JsonObject();

		currentItem.addProperty("SERVICE", serviceName);
		currentItem.addProperty("NAME", XRRandom.methodName());
		currentItem.addProperty("QUEUED", earliest - XRRandom.longInRange( 0, (Math.trunc(span / 3)) ) );
		currentItem.addProperty("START", earliest);
		currentItem.addProperty("END", latest);
		currentItem.addProperty("DURATION", latest - earliest);
		currentItem.addProperty("REPORTED", latest + XRRandom.longInRange( 0 , (Math.trunc(span / 3)) ) );
		currentItem.addProperty("RESULTS", XRRandom.integer(0,10000) );
		currentItem.addProperty("ERRORS", (XRRandom.integer(0, 100) > 20)
											? 0
											: XRRandom.integer(5,1000)
											);

		if(maxDepth === 0 || array.size() >= valuesCount) {
			return array;
		}

		//--------------------------------------
		// Additional Values
		array.add(currentItem);

		//--------------------------------------
		// Create Values for Series
		let directCalls = 0;
		if(maxDepth > 0) {
			directCalls = XRRandom.integer(0, (Math.trunc(maxDepth / 2))+1);
		}

		// tighten the timeframe
		const oneTwentieth = Math.trunc((latest - earliest) / 20);
		earliest = earliest + XRRandom.longInRange( 0, oneTwentieth );
		latest =  latest + XRRandom.longInRange( 0, oneTwentieth );

		let currentEarliest = earliest;
		let remainder = latest - earliest;

		for(let j = 0; j < directCalls; j++) {

			const part = Math.trunc(remainder / (directCalls-j));

			const currentLatest = currentEarliest + XRRandom.longInRange( Math.round(part * 0.75), part);


			XRRandom.addBatchCallsToArray(array, serviceName, valuesCount, currentEarliest, currentLatest, maxDepth - 1);

			//---------------------------
			// Check Size Limit Reached
			if(array.size() >= valuesCount) {
				return array;
			}

			//---------------------------
			// Do Next
			remainder = latest - currentEarliest;
			currentEarliest = currentLatest;

		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param valuesCount
	 ******************************************************************************/
	static jsonArrayOfStatisticalSeriesData(seriesCount, valuesCount, earliest, latest) {
		const array = new JsonArray();

		const timerange = latest - earliest;
		const timestep = Math.trunc(timerange / valuesCount);

		const decimals = [1, 2, 3];

		//--------------------------------------
		// Create Series
		for(let i = 0; i < seriesCount; i++) {
			const statisticName = XRRandom.statisticsTitle();

			//--------------------------------------
			// Create Values for Series
			for(let j = 0; j < valuesCount; j++) {

				const currentItem = new JsonObject();

				const count = XRRandom.integer(5,100);

				const values = new ArrayList();
				const lowerBound = XRRandom.integer(0, 20);
				let upperBound = XRRandom.integer(40, 100);

				const outlierPercentage = XRRandom.integer(0,100);
				if     (outlierPercentage > 95) { upperBound = XRRandom.integer(200,500); }
				else if(outlierPercentage > 90) { upperBound = XRRandom.integer(100,200); }

				for(let k = 0; k < count; k++) {
					values.add( XRRandom.bigDecimal(lowerBound, upperBound, XRRandom.fromArray(decimals) ) );
				}
				currentItem.addProperty("TIME", earliest+(timestep*j));
				currentItem.addProperty("STATISTIC", statisticName);

				currentItem.addProperty("COUNT", count );
				currentItem.addProperty("MIN", XRMath.bigMin(values) );
				currentItem.addProperty("AVG", XRMath.bigAvg(values, XRMath.GLOBAL_SCALE, true) );
				currentItem.addProperty("MAX", XRMath.bigMax(values) );
				currentItem.addProperty("SUM", XRMath.bigSum(values, XRMath.GLOBAL_SCALE, true) );
				currentItem.addProperty("MEDIAN", XRMath.bigMedian(values) );
				currentItem.addProperty("STDEV", XRMath.bigStdev(values,true, XRMath.GLOBAL_SCALE) );
				currentItem.addProperty("P90", XRMath.bigPercentile(90, values) );
				currentItem.addProperty("P95", XRMath.bigPercentile(95, values) );

				//--------------------------------------
				// Additional Values
				array.add(currentItem);
			}
		}

		return array;
	}


	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param valuesCount
	 ******************************************************************************/
	static jsonArrayOfTradingData(seriesCount, valuesCount, earliest, latest) {
		const array = new JsonArray();

		const timerange = latest - earliest;
		const timestep = Math.trunc(timerange / valuesCount);

		//--------------------------------------
		// Create Series
		for(let i = 0; i < seriesCount; i++) {
			const symbol = XRRandom.string(3).toUpperCase();
			const stockName = XRRandom.companyTitle();

			let open = XRRandom.floatInRange(0, XRRandom.fromArray([1,10, 50, 100, 100, 100, 200, 500, 1000, 3000]) );
			const volatilityPercent = XRRandom.floatInRange(0.01, 0.1);
			const lowerVolatility = Math.fround(1.0 - volatilityPercent);
			const highervolatility = Math.fround(1.0 + volatilityPercent);

			//--------------------------------------
			// Create Values for Series
			for(let j = 0; j < valuesCount; j++) {

				const currentItem = new JsonObject();

				const close = XRRandom.floatInRange(open * lowerVolatility, open * highervolatility);
				const high = XRRandom.floatInRange(Math.max(open, close), Math.max(open, close) * Math.fround(1.1));
				const low = XRRandom.floatInRange(Math.min(open, close), Math.min(open, close) * Math.fround(0.9));


				currentItem.addProperty("TIME", earliest+(timestep*j));
				currentItem.addProperty("SYMBOL", symbol);
				currentItem.addProperty("NAME", stockName);

				currentItem.addProperty("OPEN",  new BigDecimal(open).setScale(3, RoundingMode.HALF_UP) );
				currentItem.addProperty("CLOSE", new BigDecimal(close).setScale(3, RoundingMode.HALF_UP) );
				currentItem.addProperty("HIGH",  new BigDecimal(high).setScale(3, RoundingMode.HALF_UP) );
				currentItem.addProperty("LOW",   new BigDecimal(low).setScale(3, RoundingMode.HALF_UP) );


				open = close;
				//--------------------------------------
				// Additional Values
				array.add(currentItem);
			}
		}

		return array;
	}
	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param valuesCount
	 ******************************************************************************/
	static jsonArrayOfSeriesData(seriesCount, valuesCount, earliest, latest) {
		const array = new JsonArray();

		const timerange = latest - earliest;
		const timestep = Math.trunc(timerange / valuesCount);

		const classesArray = ["A", "B", "C", "D", "E", "F", "G"];
		const boxsizeArray = [6,10,12,16,20,24,36,64,100,144];

		//--------------------------------------
		// Create Series
		for(let i = 0; i < seriesCount; i++) {
			const warehouse = XRRandom.colorName()+" "+XRRandom.stringAlphaNum(1).toUpperCase()+XRRandom.integer(1, 9);
			const item = XRRandom.fruitName();
			const priceMultiplier = XRRandom.floatInRange(0.5, 5.6);

			//--------------------------------------
			// Create Values for Series
			const generator = new RandomSeriesGenerator(valuesCount);
			for(let j = 0; j < valuesCount; j++) {
				const currentItem = new JsonObject();
				currentItem.addProperty("TIME", earliest+(timestep*j));
				currentItem.addProperty("WAREHOUSE", warehouse);
				currentItem.addProperty("ITEM", item);
				currentItem.addProperty("CLASS", XRRandom.fromArray(classesArray));

				currentItem.addProperty("COUNT", generator.getValue(j) );

				//--------------------------------------
				// Additional Values
				const price = Math.fround( XRRandom.floatInRange(0.5, 1.6) * priceMultiplier );
				const boxSize = XRRandom.fromArray(boxsizeArray);

				currentItem.addProperty("PRICE", JavaFloat.box(price));
				currentItem.addProperty("BOX_SIZE", boxSize);
				currentItem.addProperty("PERCENT", XRRandom.integer(1, 100));

				currentItem.addProperty("TOTAL", JavaFloat.box(price * boxSize) );

				array.add(currentItem);
			}
		}

		return array;
	}

	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonObjectMightyPerson(nullRatioPercent = 0) {
		const currentTime = new JavaDate().getTime();

		const object = new JsonObject();

		const id = UUID.randomUUID().toString().substring(0, 22);
		object.addProperty("ID",  id);
		object.addProperty("FIRSTNAME", XRRandom.firstnameOfGod());
		object.addProperty("LASTNAME", XRRandom.lastnameSweden(nullRatioPercent));
		object.addProperty("LOCATION", XRRandom.mythicalLocation(nullRatioPercent));

		object.addProperty("LIKES_TIRAMISU", XRRandom.bool(nullRatioPercent));
		object.addProperty("LAST_LOGIN", currentTime-(XRRandom.longInRange(100, 10000)*1000000) );
		object.addProperty("URL", "http://www.example.url/mightyperson?id="+id);
		object.addProperty("VALUE", XRRandom.integer(1, 100));


		return object;
	}

	/******************************************************************************
	 * Creates a random RPG character.
	 ******************************************************************************/
	static jsonObjectOfRPGName() {
	    return new XRRandomRPGName().generateJsonObject();
	}

	/******************************************************************************
	 * Creates a random JSON array of RPG characters.
	 *
	 * @param count number of characters
	 ******************************************************************************/
	static jsonArrayOfRPGName(count) {

	    const array = new JsonArray();

	    for (let i = 0; i < count; i++) {
	        array.add(XRRandom.jsonObjectOfRPGName());
	    }

	    return array;
	}

	/******************************************************************************
	 * Creates a random RPG character.
	 ******************************************************************************/
	static jsonObjectOfRPGCharacter() {
	   const name = new XRRandomRPGName().generateRecord();
	   const rarity = XRRandomRPGRarity.getRandom();

	   const upperLevel = CFW.Random.from(50, 50, 50, 70, 80, 100, 256); // make higher levels rarer
	   const level = CFW.Random.integer(1, upperLevel);
	   const rpgData = XRRandomRPGClass.getRandom().atLevel(rarity, level);

	   //--------------------------------
	   // Create Character
	   const character = new JsonObject();
	   character.addProperty("NAME", name.fullname());
	   rpgData.appendToJsonObject(character);

	   // move to end of table
	   character.add("description", character.remove("description"));
	   character.add("strengths", character.remove("strengths"));
	   character.add("weaknesses", character.remove("weaknesses"));

	   return character;
	}

	/******************************************************************************
	 * Creates a random JSON array of RPG characters.
	 *
	 * @param count number of characters
	 ******************************************************************************/
	static jsonArrayOfRPGCharacter(count) {

	    const array = new JsonArray();

	    for (let i = 0; i < count; i++) {
	        array.add(XRRandom.jsonObjectOfRPGCharacter());
	    }

	    return array;
	}

	/******************************************************************************
	 * Returns a static JSON array of RPG stats.
	 *
	 * @param
	 ******************************************************************************/
	static jsonArrayOfRPGStats() {

	    return XRRandomRPGStat.toJson();
	}


	/******************************************************************************
	 * Creates a random json array of people with various properties.
	 *
	 * @param count
	 ******************************************************************************/
	static ticketStatus = [ "New", "New", "Open", "Open", "Open", "Open", "Blocked", "In Progress", "Rejected", "Closed"];
	static jsonObjectSupportTickets() {
		const currentTime = new JavaDate().getTime();

		const object = new JsonObject();

		//--------------------------------------
		// Base Values
		const id = UUID.randomUUID().toString().substring(0, 22);
		object.addProperty("LINK", "http://serviceportal.example.url/ticket?id="+id);
		object.addProperty("TICKET_ID",  "TKT-00"+XRRandom.integer(10000, 99999));
		const status = XRRandom.fromArray(XRRandom.ticketStatus);
		object.addProperty("STATUS",  status);
		object.addProperty("PRIORITY",  XRRandom.integer(1, 9));
		object.addProperty("TITLE",  XRRandom.fromArray(XRRandom.firstWorldProblemTitles));
		object.addProperty("SERVICE",  XRRandom.ultimateServiceName());
		object.addProperty("USER_ID", "u"+XRRandom.integer(10000, 99999) );
		object.addProperty("USERNAME", XRRandom.lastnameSweden().toUpperCase()+" "+XRRandom.firstnameOfGod());

		//--------------------------------------
		// Assignee: 50% Unassigned when Status == New
		if((status === "New") && XRRandom.integer(0, 100) > 50) {
			object.add("ASSIGNEE_ID", JsonNull.INSTANCE );
			object.add("ASSIGNEE_NAME", JsonNull.INSTANCE);
		}else {
			object.addProperty("ASSIGNEE_ID", "u"+XRRandom.integer(10000, 99999) );
			object.addProperty("ASSIGNEE_NAME", XRRandom.lastnameSweden().toUpperCase()+" "+XRRandom.firstnameOfGod());
		}

		//--------------------------------------
		// Times
		const createdOffsetMinutes = XRRandom.integer(200, 10000);
		const createdMillis = Instant.now().minus(createdOffsetMinutes, ChronoUnit.MINUTES).toEpochMilli();

		const updatedOffsetMinutes = XRRandom.integer(10, createdOffsetMinutes-(Math.trunc(createdOffsetMinutes/6)));
		const updatedMillis = Instant.now().minus(updatedOffsetMinutes, ChronoUnit.MINUTES).toEpochMilli();

		object.addProperty("TIME_CREATED", createdMillis );
		object.addProperty("LAST_UPDATED", updatedMillis );

		//--------------------------------------
		// Health
		object.addProperty("HEALTH", XRRandom.integer(1, 100));


		return object;
	}
	/******************************************************************************
	 * Creates a random json array of various random number data.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonObjectNumberData(nullRatioPercent) {

		//-------------------------------------------
		// Prepare values in thousand steps
		const multiplier = Math.pow(1000, XRRandom.integer(0, 4));
		const thousands = XRRandom.integer(0, 1000) * multiplier;
		const tiny = XRRandom.bigDecimal(0, 1000).setScale(12).divide( new BigDecimal(multiplier+1000), RoundingMode.HALF_UP);

		const object = new JsonObject();

		object.addProperty("UUID", UUID.randomUUID().toString());
		object.addProperty("THOUSANDS",   JavaDouble.box(thousands));
		object.addProperty("FLOAT",   JavaFloat.box(XRRandom.floatInRange(1, 10000000)));
		object.addProperty("TINY_DECIMAL",   tiny);
		object.addProperty("BIG_DECIMAL",   XRRandom.bigDecimal(1, 1000000, 2));


		return object;
	}

	/******************************************************************************
	 * Creates a random json array of various random array data.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonObjectArrayData(nullRatioPercent) {


		const object = new JsonObject();

		object.add("ARRAY_NUMBERS", XRRandom.jsonArrayOfIntegers(12,0,100));
		object.add("ARRAY_CHARACTERS", XRRandom.jsonArrayOfCharacters(10));
		object.add("ARRAY_STRINGS", XRRandom.jsonArrayOfRandomStrings(6, 6));
		object.add("ARRAY_MIXED", XRRandom.jsonArrayOfMixedTypes(5, 8));
		return object;
	}

	/******************************************************************************
	 * Creates a random json array of various data.
	 *
	 * @param count
	 ******************************************************************************/
	static jsonObjectVariousData(nullRatioPercent) {

		const object = new JsonObject();

		object.addProperty("UUID", UUID.randomUUID().toString());
		object.addProperty("BOOLEAN_STRING", ""+XRRandom.bool(nullRatioPercent));
		object.add("ALWAYS_NULL", JsonNull.INSTANCE);
		object.addProperty("COLOR", XRRandom.colorName(nullRatioPercent));
		object.addProperty("FRUIT", XRRandom.fruitName(nullRatioPercent));
		object.addProperty("STATUS", XRRandom.fromArray(["Excellent", "Good", "Warning", "Emergency", "Danger"]));

		return object;
	}



}
