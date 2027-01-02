/**************************************************************************************************************
 * Generates random Fantasy RPG character names.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { JsonObject } from "../../gson/Gson.js";
import { StringBuilder, Strings } from "../../java/JavaUtils.js";
import { XRRandom } from "../XRRandom.js";

/*******************************************************************
 * Record holding the parts of a name
 *******************************************************************/
export class RPGName {

        constructor(gender, firstname, middlename, lastname, honorific, title, fullname, honoredFullname) {
            this._gender = gender;
            this._firstname = firstname;
            this._middlename = middlename;
            this._lastname = lastname;
            this._honorific = honorific;
            this._title = title;
            this._fullname = fullname;
            this._honoredFullname = honoredFullname;
        }

        fullname() { return this._fullname; }

        toJsonObject() {
            const json = new JsonObject();

            json.addProperty("GENDER", this._gender);
            json.addProperty("HONORIFIC", this._honorific);
            json.addProperty("FIRSTNAME", this._firstname);
            json.addProperty("MIDDLENAME", this._middlename);
            json.addProperty("LASTNAME", this._lastname);
            json.addProperty("TITLE", this._title);
            json.addProperty("FULLNAME", this._fullname);
            json.addProperty("HONORED_FULLNAME", this._honoredFullname);

            return json;
        }
    }

export class XRRandomRPGName {

    // =========================================================================
    // Male first name components
    // =========================================================================


	static maleNameBeginning = [
	    "Ael", "Ald", "Ard", "Bal", "Ber", "Cael", "Cor", "Dar", "Drak", "Em", "Fael", "Gal", "Gor", "Hal", "Ith", "Kal", "Kel", "Laer", "Mal", "Mor",
	    "Nor", "Rael", "Rav", "Sael", "Sha", "Ther", "Tor", "Var", "Wul", "Yar", "Ad", "And", "Aric", "Bald", "Bren", "Ced", "Dav", "Dom", "Edm", "Emil",
	    "Fab", "Fer", "Flor", "Georg", "Gerr", "Hald", "Hugo", "Igor", "Jas", "Jon", "Kai", "Ken", "Leon", "Luc", "Magn", "Martin", "Mel", "Mik", "Nath", "Odin",
	    "Omar", "Pas", "Phil", "Ran", "Rob", "Rune", "Seb", "Stein", "Thom", "Tob", "Vald", "Wulf", "Yor", "Adel", "Albin", "Ansel", "Aurel", "Bened", "Caspar", "Conrad",
	    "Dorian", "Elias", "Emmer", "Florian", "Gregor", "Harlan", "Herman", "Julius", "Laur", "Lucian", "Maxim", "Nestor", "Pascal", "Rainer", "Remy", "Silas", "Tavian", "Titus", "Viggo", "Yannik"
	];

	static maleNameEnding = [
	    "adan", "ael", "ak", "ard", "ath", "bek", "dan", "dorn", "dus", "en", "eth", "gor", "han", "har", "ion", "is", "kan", "kas", "kor", "lor",
	    "mir", "mor", "nor", "or", "os", "rak", "ran", "rin", "ron", "rus", "sel", "stan", "thar", "thor", "tur", "van", "ven", "wyn", "xar", "zan",
	    "zek", "zor", "an", "on", "al", "brecht", "der", "dwin", "hard", "hold", "ick", "iel", "ing", "lin", "mund", "ner", "olf", "rick", "son", "ulf",
	    "wood", "aldor", "and", "aric", "brand", "es", "eus", "im", "at", "id", "io", "ot", "aer", "air", "bel", "cain", "cal", "cer", "dane", "drik",
	    "erion", "finn", "hael", "isar", "ivar", "khan", "mael", "nel", "nir", "rian", "rion", "sian", "tael", "thiel", "thran", "vael", "vorn", "weald", "yrian", "zorn"
	];


    // =========================================================================
    // Female first name components
    // =========================================================================

	static femaleNameBeginning = [
	    "Ael", "Aer", "Ama", "Ari", "Bel", "Cal", "Dael", "Del", "Ela", "Ely", "Eri", "Feli", "Gala", "Hali", "Illy", "Jas", "Kara", "Lena", "Lora", "Mara",
	    "Mora", "Nara", "Ona", "Rae", "Ria", "Shae", "Sira", "Tara", "Una", "Wyn", "Zara", "Adel", "Aila", "Alena", "Amalia", "Annel", "Aurora", "Berta", "Carla", "Celia",
	    "Daria", "Edith", "Elise", "Emilia", "Eva", "Freya", "Hanna", "Ilse", "Irena", "Jana", "Juna", "Katja", "Lea", "Lisa", "Lotta", "Luna", "Marta", "Mona", "Nina", "Olga",
	    "Petra", "Rosa", "Selma", "Stella", "Talia", "Tina", "Viola", "Zora", "Arielle", "Bryn", "Carys", "Delya", "Elvina", "Eowyn", "Galia", "Isara", "Kaia", "Kelda", "Lyanna", "Neria",
	    "Orla", "Rowena", "Seren", "Soraya", "Thora", "Vesper", "Zelda", "Evania", "Melia", "Cedri", "Patri", "No", "Ma", "Ru", "Ve", "Vero", "Vera", "Vic", "Victa", "Myrr"
	];

	static femaleNameEnding = [
	    "a", "ala", "ara", "asha", "belle", "dara", "dora", "ela", "ena", "eth", "iana", "ika", "ina", "issa", "iya", "lara", "lia", "lira", "ma", "mia",
	    "na", "nella", "nia", "nyth", "oria", "rella", "rina", "sara", "sha", "sia", "sora", "ta", "thia", "thys", "tina", "vara", "wyn", "yra", "zel", "zia",
	    "ette", "anna", "berta", "dis", "ella", "esia", "eva", "ica", "illa", "isa", "ita", "iza", "kira", "lea", "lora", "mila", "nika", "osa", "rena", "risa",
	    "sina", "tta", "vina", "za", "zette", "zora", "i", "abeth", "adia", "aela", "aera", "amia", "ania", "ariel", "ayne", "enya", "evel", "iara", "inia", "iriel",
	    "ithra", "iyah", "leth", "lisse", "lyra", "myra", "nielle", "nyra", "raya", "rissa", "syl", "thena", "thira", "vaela", "vienne", "wynne", "yelle", "cita", "che", "jarda"
	];


    // =========================================================================
    // Connectors
    // =========================================================================

    static nameConnectors = [
        "", "", "", "", "a", "e", "i", "o", "y", "ae", "ia"
    ];

    // =========================================================================
    // Last name components
    // =========================================================================


	static lastnameBeginning = [
	    "Ash", "Amber", "Black", "Bronze", "Crow", "Deep", "Dusk", "Ever", "Fallen", "Grave", "Green", "Hawk", "Kings", "Long", "Oak", "River", "Skull", "Storm", "Swift", "Valley",
	    "Wyrm", "Abbey", "Baker", "Bell", "Bridge", "Castle", "Cobb", "Dale", "Dane", "Elm", "Fox", "Hall", "Hay", "Holm", "Lake", "Low", "Mere", "Moor", "Pine", "Shaw",
	    "Spring", "Wood", "Baxter", "Bishop", "Bram", "Brew", "Brock", "Chase", "Clover", "Corbin", "Dacre", "Daven", "Dunbar", "Easton", "Everard", "Fletcher", "Gardner", "Gentry", "Graves", "Harding",
	    "Hawke", "Hollis", "Ingram", "Keller", "Kerr", "Knight", "Leigh", "Mercer", "Mont", "Neville", "Norton", "Palmer", "Pember", "Preston", "Raleigh", "Rowan", "Scarlet", "Slater", "Sutton", "Thorpe",
	    "Vane", "Webb", "Whitby", "Willow", "Wright", "Young", "Bramble", "Crom", "Fallow", "Gallow", "Hollow", "Moss", "Starling", "Waverly", "Wind", "Yew", "Aldridge", "Ashcroft", "Banc", "Barker"
	];

	static lastnameEnding = [
	    "bane", "beard", "brand", "call", "cloak", "crown", "deep", "drake", "fire", "flight", "gard", "glade", "guard", "hand", "helm", "keep", "mane", "moon", "oak", "reach",
	    "ridge", "run", "shade", "spear", "spire", "storm", "sword", "ward", "weave", "wing", "wood", "well", "ford", "ley", "wick", "stead", "dale", "hurst", "beck", "side",
	    "vale", "moor", "house", "wall", "chapel", "bell", "maker", "man", "water", "pool", "coast", "bog", "mead", "forest", "bloom", "branch", "berry", "moss", "rush", "birch",
	    "elm", "alder", "holly", "maple", "hazel", "rain", "frost", "haze", "spark", "coal", "steel", "gold", "brass", "crystal", "cliff", "cairn", "sun", "heaven", "crow", "eagle",
	    "fox", "boar", "deer", "cat", "tiger", "talon", "hide", "horn", "mail", "keeper", "stalker", "runner", "caller", "binder", "slayer", "forger", "cutter", "bow", "bolt", "lore"
	];


    static lastnameConnectors = [
        "", "", "", "", "a", "e", "i", "o", "-", "'"
    ];

    // =========================================================================
    // Honorifics (100 entries)
    // =========================================================================

    static honorifics = [
        "Admiral", "Archbishop", "Archmage", "Baron", "Baroness",
        "Bishop", "Captain", "Cardinal", "Champion", "Chancellor",
        "Commander", "Count", "Countess", "Crusader", "Dame",
        "Duke", "Duchess", "Emperor", "Empress", "Enchantress",
        "General", "Grandmaster", "High Priest", "High Priestess",
        "High King", "High Queen", "Inquisitor", "King", "Queen",
        "Knight", "Lady", "Lord", "Magister", "Magistrate",
        "Mage", "Master", "Mistress", "Mercenary", "Monarch",
        "Necromancer", "Oracle", "Paladin", "Patriarch",
        "Matriarch", "Pharaoh", "Prince", "Princess", "Prophet",
        "Prophetess", "Regent", "Ranger", "Reverend", "Sage",
        "Saint", "Seer", "Sentinel", "Shaman", "Sheikh",
        "Sister", "Sir", "Sorcerer", "Sorceress", "Sovereign",
        "Sultan", "Sultana", "Templar", "Thane", "Thegn",
        "Tzar", "Tzarina", "Viceroy", "Viscount", "Viscountess",
        "Warden", "Warlock", "Warlord", "Warrior", "Witch",
        "Wizard", "Swordmaster", "Spellblade", "Dreadlord",
        "Dragonlord", "Demon Hunter", "Dragon Slayer",
        "Doombringer", "Elder", "Eldritch One", "Farseer",
        "Gravekeeper", "High Warden", "Iron Lord",
        "Shadow Lord", "Stormcaller", "Voidwalker",
        "Witch Hunter", "Worldkeeper", "Emissary",
        "Dread Knight", "High Inquisitor"
    ];

    // =========================================================================
    // Titles (100 entries)
    // =========================================================================

    static titles = [
        "of Terror", "the Unyielding", "the Eternal", "the Blessed", "the Holy", "the Timeless", "the Unseen", "the Undying", "the Exiled", "the Betrayer",
        "the Devourer", "the Enchantress", "the Fallen", "the Glorious", "the Guardian", "the Honorable", "the Just", "the Legendary", "the Mad", "the Mysterious",
        "the Omniscient", "the Patient", "the Pious", "the Resilient", "the Seeker", "the Sinister", "the Splendid", "the Terrible", "the Unfortunate", "the Vengeful",
        "the Wandering", "the Wretched", "the Unreasonably Lucky", "the Unpredictable", "of Forgotten Realms", "of Seven Kingdoms", "of the Silver Flame", "of the Black Thorn", "of the Frozen North", "of the Iron Tower",
        "of No Fixed Address", "of Uncertain Origin", "of the Empty Purse", "of Great Misfortune", "from the Old Kingdom", "from Nowhere in Particular", "from Beneath the Mountain", "from the Fallen Empire", "from the Western Wastes", "from the Other Side",
        "van the Silverhand", "van den Berg", "van the Raven", "van the Moonlit Vale", "von Winterhold", "von Grimwald", "von Falkenheim", "von Schattenburg", "von Dornheim", "von Sturmfels",
        "de la Rose", "de Montfort", "de Bellmont", "de Ashbourne", "du Corbeau", "du Bois", "du Fer", "del Fuego", "del Bosque", "di Luna",
        "without a Shadow", "without Mercy", "without a Past", "without a Clue", "beyond Redemption", "beyond All Reason", "beneath the Earth", "above All Others", "among the Fallen", "among the Living",
        "Keeper of Secrets", "Bearer of the Crown", "Master of the Hunt", "Champion of Chaos", "Harbinger of Misrule", "Guardian of Ashes", "Friend of Beasts", "Hand of the Crown", "Scourge of the Wicked", "Terror of the Deep",
        "First of Their Name", "Heir of the Ashen Throne", "Kin of Misfortune", "Forged in Shadow", "Chosen by Nobody", "Lost to Time", "Known to Few", "the Mildly Dangerous", "the Unpaid Mercenary", "the Master of Excuses"
    	];

    // =========================================================================
    // RPG Character record


    // =========================================================================
    // Configuration
    // =========================================================================

    _middleNamePercent = 15;
    _honorificPercent = 10;
    _titlePercent = 10;

    /*******************************************************************
     * Constructor
     *******************************************************************/
    constructor() {}

    /*******************************************************************
     *
     *******************************************************************/
    middleNamePercent(percent) {
        this._middleNamePercent = percent;
        return this;
    }

    /*******************************************************************
     *
     *******************************************************************/
    honorificPercent(percent) {
        this._honorificPercent = percent;
        return this;
    }

    /*******************************************************************
     *
     *******************************************************************/
    titlePercent(percent) {
        this._titlePercent = percent;
        return this;
    }

    // =========================================================================
    // Random generation helpers
    // =========================================================================

    /*******************************************************************
     *
     *******************************************************************/
    chance(percent) {
        return XRRandom.integer(1, 100) <= percent;
    }

    /*******************************************************************
     *
     *******************************************************************/
    connectNameParts(beginning, ending) {

    	const begin = XRRandom.fromArray(beginning);
    	const end = XRRandom.fromArray(ending);
    	const connector = XRRandom.fromArray(XRRandomRPGName.nameConnectors);

    	return begin + connector + end;
    }

    /*******************************************************************
     *
     *******************************************************************/
    randomFirstname(isMale) {

        if (isMale) { return this.connectNameParts(XRRandomRPGName.maleNameBeginning, XRRandomRPGName.maleNameEnding); }

        return this.connectNameParts(XRRandomRPGName.femaleNameBeginning, XRRandomRPGName.femaleNameEnding );
    }

    /*******************************************************************
     *
     *******************************************************************/
    randomLastname() {

    	const begin = XRRandom.fromArray(XRRandomRPGName.lastnameBeginning);
    	const end = XRRandom.fromArray(XRRandomRPGName.lastnameEnding);
    	const connector = XRRandom.fromArray(XRRandomRPGName.lastnameConnectors);

    	return begin + connector + end;
    }

    /*******************************************************************
     *
     *******************************************************************/
    appendPart(builder, part) {
        if (!Strings.isBlank(part)) {
            if (builder.length() > 0) {
                builder.append(" ");
            }

            builder.append(part);
        }
    }

    // =========================================================================
    // Generation
    // =========================================================================

    /*******************************************************************
     * Generate an RPG Character Record
     *******************************************************************/
    generateRecord() {

        const isMale = XRRandom.integer(0, 1) === 0;

        const gender = isMale ? "Male" : "Female";

        const firstname = this.randomFirstname(isMale);

        const middlename = this.chance(this._middleNamePercent)
            ? this.randomFirstname(isMale)
            : "";

        const lastname = this.randomLastname();

        const honorific = this.chance(this._honorificPercent)
            ? XRRandom.fromArray(XRRandomRPGName.honorifics)
            : "";

        const title = this.chance(this._titlePercent)
            ? XRRandom.fromArray(XRRandomRPGName.titles)
            : "";

        const fullname = new StringBuilder();


        this.appendPart(fullname, firstname);
        this.appendPart(fullname, middlename);
        this.appendPart(fullname, lastname);
        this.appendPart(fullname, title);

        const honoredFullname = new StringBuilder();
        this.appendPart(honoredFullname, honorific);
        this.appendPart(honoredFullname, fullname.toString());

        return new RPGName(
            gender,
            firstname,
            middlename,
            lastname,
            honorific,
            title,
            fullname.toString(),
            honoredFullname.toString()
        );
    }

    /*******************************************************************
     * Generate an RPG Character Record as JSON Object
     *******************************************************************/
    generateJsonObject() {
        return this.generateRecord().toJsonObject();
    }
}
