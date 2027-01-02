/**************************************************************************************************************
 * Classes for random Fantasy RPG characters, with their descriptions, strengths, weaknesses and stats.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFW } from "../../cfw/CFW.js";
import { JsonObject } from "../../gson/Gson.js";
import { LinkedHashMap } from "../../java/JavaCollections.js";
import { JavaDouble } from "../../java/JavaDouble.js";
import { JavaEnum } from "../../java/JavaEnum.js";
import { IllegalArgumentException } from "../../java/JavaExceptions.js";
import { JavaUtils } from "../../java/JavaUtils.js";
import { XRRandomRPGStat } from "./XRRandomRPGStat.js";


/********************************************************************
 * Character sheet record
 ********************************************************************/
export class RGPClassData {

        /****************************************************************
         * Constructor
         ****************************************************************/
        constructor(className, description, strengths, weaknesses, rarity, level, stats, formulas) {
            this._className = className;
            this._description = description;
            this._strengths = strengths;
            this._weaknesses = weaknesses;
            this._rarity = rarity;
            this._level = level;
            this._stats = new LinkedHashMap(stats);
            this._formulas = new LinkedHashMap(formulas);
        }

        /****************************************************************
         *
         ****************************************************************/
        getStat(stat) {

            return this._stats.getOrDefault( stat.toUpperCase(), 0);
        }

        /****************************************************************
         *
         ****************************************************************/
        getFormula(stat) {

            return this._formulas.get(stat.toUpperCase());
        }

        /****************************************************************
         *
         ****************************************************************/
        toJsonObject() {

            const statsJson = new JsonObject();

            this._stats.forEach( (key, value) => statsJson.addProperty(key, value) );

            const formulasJson = new JsonObject();

            this._formulas.forEach( (key, value) => formulasJson.addProperty(key, value) );

            const json = new JsonObject();

            json.addProperty("level", this._level);
            json.addProperty("rarity", this._rarity.name());
            json.addProperty("class", this._className);
            json.addProperty("description", this._description);
            json.addProperty("strengths", this._strengths);
            json.addProperty("weaknesses", this._weaknesses);
            json.addProperty("rarityMultiplier", JavaDouble.box(this._rarity.multiplier()));
            json.add("stats", statsJson);
            json.add("formulas", formulasJson);

            return json;
        }

        /****************************************************************
         *
         ****************************************************************/
        toJsonObjectFlat() {
            return this.appendToJsonObject(new JsonObject());
        }

        /****************************************************************
         *
         ****************************************************************/
        appendToJsonObject(json) {

        	json.addProperty("level", this._level);
        	json.addProperty("rarity", this._rarity.name());
            json.addProperty("class", this._className);
            json.addProperty("description", this._description);
            json.addProperty("strengths", this._strengths);
            json.addProperty("weaknesses", this._weaknesses);
            json.addProperty("rarityMultiplier", JavaDouble.box(this._rarity.multiplier()));

            this._stats.forEach( (key, value) => json.addProperty(key, value) );
            this._formulas.forEach( (key, value) => json.addProperty("MATH_"+key, value) );

            return json;
        }
    }

export class XRRandomRPGClass extends JavaEnum {

    // --------------------------------------------------
    // Character classes
    // --------------------------------------------------

    static KNIGHT = new XRRandomRPGClass("KNIGHT", 0, 161, 107, 14, 14, 16, 8, 12, 10, 9, 10, 10, "A heavily armored warrior trained in defensive combat and battlefield protection.", "High defense, vitality, blocking and physical endurance.", "Low agility, limited magical abilities and slow movement.");
    static WARRIOR = new XRRandomRPGClass("WARRIOR", 1, 177, 89, 16, 17, 14, 7, 9, 11, 12, 8, 10, "A versatile frontline combatant specializing in weapons and physical strength.", "High strength, attack power and stamina.", "Weak magical abilities and limited social skills.");
    static FIGHTER = new XRRandomRPGClass("FIGHTER", 2, 162, 86, 15, 15, 13, 8, 10, 14, 12, 9, 10, "A disciplined combatant skilled in a variety of weapons and fighting techniques.", "Balanced physical attributes, accuracy and adaptability.", "Lacks specialized abilities and magical power.");
    static MAGE = new XRRandomRPGClass("MAGE", 3, 89, 185, 8, 7, 9, 18, 15, 10, 10, 10, 10, "A practitioner of arcane magic who manipulates supernatural energies.", "High magical attack, mana and spellcasting ability.", "Low physical defense, health and stamina.");
    static WIZARD = new XRRandomRPGClass("WIZARD", 4, 84, 204, 7, 6, 8, 20, 14, 9, 9, 10, 11, "A scholarly spellcaster who masters magic through knowledge and study.", "Exceptional intelligence, magical power and concentration.", "Very fragile and physically weak.");
    static SORCERER = new XRRandomRPGClass("SORCERER", 5, 92, 183, 9, 7, 9, 19, 12, 11, 12, 12, 11, "A natural wielder of magic whose powers originate from innate supernatural talent.", "High magical damage, casting speed and versatility.", "Limited physical endurance and defensive abilities.");
    static WITCH = new XRRandomRPGClass("WITCH", 6, 93, 172, 9, 8, 10, 16, 15, 11, 10, 14, 13, "A mystical practitioner specializing in curses, enchantments and forbidden rituals.", "Strong curses, magical utility, wisdom and luck.", "Moderate physical abilities and limited direct combat strength.");
    static WARLOCK = new XRRandomRPGClass("WARLOCK", 7, 100, 181, 10, 9, 10, 18, 13, 10, 10, 12, 12, "A spellcaster who draws power from mysterious pacts and supernatural entities.", "High magical damage, curses and destructive spells.", "Dependence on magical resources and moderate defenses.");
    static CLERIC = new XRRandomRPGClass("CLERIC", 8, 119, 162, 11, 10, 14, 13, 17, 9, 9, 14, 10, "A divine spellcaster who combines healing magic with protective abilities.", "Healing, magical resistance, support and survivability.", "Low agility and limited offensive physical power.");
    static PRIEST = new XRRandomRPGClass("PRIEST", 9, 98, 183, 9, 8, 12, 15, 19, 9, 9, 16, 10, "A devoted spiritual practitioner specializing in divine magic and restoration.", "Exceptional healing, wisdom, support and spiritual protection.", "Low physical strength and limited offensive versatility.");
    static PALADIN = new XRRandomRPGClass("PALADIN", 10, 157, 124, 13, 14, 16, 10, 15, 10, 9, 14, 10, "A holy warrior combining martial prowess with divine powers.", "Strong defense, healing, physical combat and holy magic.", "Limited agility and slower magical progression.");
    static RANGER = new XRRandomRPGClass("RANGER", 11, 136, 105, 13, 12, 12, 9, 12, 16, 15, 10, 12, "A wilderness specialist skilled in ranged combat, tracking and survival.", "Excellent accuracy, perception, agility and survival.", "Moderate defense and limited magical abilities.");
    static HUNTER = new XRRandomRPGClass("HUNTER", 12, 125, 96, 14, 11, 11, 8, 10, 17, 15, 9, 13, "A skilled tracker and predator who specializes in hunting dangerous creatures.", "High accuracy, dexterity, perception and critical attacks.", "Low magical power and limited defensive capabilities.");
    static ARCHER = new XRRandomRPGClass("ARCHER", 13, 114, 97, 12, 10, 10, 9, 10, 17, 15, 10, 11, "A ranged combat specialist trained in precision shooting and projectile weapons.", "Exceptional accuracy, critical hits and ranged damage.", "Low vitality, physical defense and close-combat strength.");
    static ROGUE = new XRRandomRPGClass("ROGUE", 14, 113, 98, 13, 10, 10, 10, 11, 16, 17, 11, 13, "A cunning opportunist who relies on stealth, agility and precision attacks.", "High evasion, critical chance, stealth and dexterity.", "Low health, defense and magical resistance.");
    static THIEF = new XRRandomRPGClass("THIEF", 15, 102, 89, 12, 9, 9, 9, 10, 17, 18, 10, 14, "A nimble infiltrator specializing in stealing, lockpicking and avoiding detection.", "Exceptional agility, luck, stealth and dexterity.", "Weak physical endurance and limited direct combat power.");
    static ASSASSIN = new XRRandomRPGClass("ASSASSIN", 16, 131, 98, 14, 12, 11, 9, 10, 17, 18, 9, 12, "A deadly specialist trained in eliminating targets through stealth and precision.", "High critical damage, evasion, speed and penetration.", "Fragile defenses and limited sustained combat abilities.");
    static BARD = new XRRandomRPGClass("BARD", 17, 104, 137, 12, 9, 10, 13, 13, 12, 12, 18, 12, "An entertainer and spellcaster who uses music, stories and inspiration to influence others.", "Exceptional charisma, persuasion, support and social abilities.", "Moderate physical damage and limited defensive specialization.");
    static DRUID = new XRRandomRPGClass("DRUID", 18, 115, 156, 12, 10, 13, 14, 16, 10, 10, 13, 11, "A nature-oriented spellcaster who commands natural forces and living creatures.", "Healing, nature magic, versatility and elemental resistance.", "Limited physical specialization and moderate agility.");
    static MONK = new XRRandomRPGClass("MONK", 19, 126, 105, 15, 12, 13, 10, 13, 15, 16, 11, 11, "A disciplined martial artist who combines physical mastery with inner energy.", "High agility, dexterity, stamina, evasion and unarmed combat.", "Limited equipment options and moderate magical damage.");
    static BARBARIAN = new XRRandomRPGClass("BARBARIAN", 20, 197, 64, 16, 19, 17, 6, 8, 9, 11, 8, 10, "A fierce warrior who relies on raw physical power and overwhelming aggression.", "Exceptional strength, health, vitality and physical damage.", "Very low intelligence, mana and magical resistance.");
    static BERSERKER = new XRRandomRPGClass("BERSERKER", 21, 208, 73, 17, 19, 15, 7, 8, 11, 14, 8, 12, "A relentless combatant who channels fury into devastating attacks.", "Extreme attack power, critical damage and stamina.", "Poor defensive discipline, limited magic and unpredictable combat.");
    static SAGE = new XRRandomRPGClass("SAGE", 22, 99, 172, 9, 8, 10, 16, 19, 10, 9, 13, 11, "A learned master of knowledge, ancient wisdom and diverse magical disciplines.", "Exceptional wisdom, magical knowledge and concentration.", "Low physical strength and limited agility.");
    static ALCHEMIST = new XRRandomRPGClass("ALCHEMIST", 23, 90, 151, 11, 9, 10, 16, 15, 12, 10, 12, 13, "A scientific practitioner who transforms materials into potions, compounds and magical substances.", "Strong crafting, intelligence, utility and resourcefulness.", "Limited direct combat abilities and physical endurance.");
    static NECROMANCER = new XRRandomRPGClass("NECROMANCER", 24, 97, 192, 9, 8, 9, 19, 16, 9, 9, 11, 12, "A dark spellcaster who manipulates death, spirits and the forces of undeath.", "High magical damage, curses, summoning and death magic.", "Low vitality and limited conventional healing.");
    static SUMMONER = new XRRandomRPGClass("SUMMONER", 25, 96, 173, 10, 8, 10, 17, 16, 10, 10, 13, 12, "A magical specialist who calls forth creatures and supernatural entities to fight.", "Powerful summons, magical versatility and battlefield control.", "Dependent on summoned allies and magical resources.");
    static SHAMAN = new XRRandomRPGClass("SHAMAN", 26, 115, 154, 12, 10, 13, 14, 17, 10, 10, 12, 12, "A spiritual practitioner who communicates with spirits and harnesses elemental forces.", "Strong elemental magic, healing, wisdom and spiritual resistance.", "Moderate physical damage and limited specialized defenses.");
    static HEALER = new XRRandomRPGClass("HEALER", 27, 94, 165, 10, 8, 13, 13, 19, 9, 9, 15, 10, "A dedicated restoration specialist who keeps allies alive through healing abilities.", "Exceptional healing, mana efficiency and supportive magic.", "Very low offensive damage and limited physical combat ability.");
    static GUARDIAN = new XRRandomRPGClass("GUARDIAN", 28, 153, 116, 14, 13, 18, 10, 14, 10, 9, 12, 10, "A protective defender who specializes in shielding allies and absorbing damage.", "Exceptional vitality, defense, blocking and resistance.", "Low mobility, attack speed and offensive specialization.");
    static SAMURAI = new XRRandomRPGClass("SAMURAI", 29, 152, 97, 14, 15, 12, 9, 11, 16, 14, 10, 11, "A disciplined swordsman who follows a strict martial tradition and values precision.", "High physical attack, dexterity, accuracy and weapon mastery.", "Limited magic and moderate defensive abilities.");
    static NINJA = new XRRandomRPGClass("NINJA", 30, 111, 108, 13, 10, 10, 11, 12, 17, 18, 10, 14, "A covert operative trained in infiltration, deception and unconventional combat.", "Exceptional agility, stealth, critical chance and evasion.", "Low vitality and limited sustained damage.");
    static DUELIST = new XRRandomRPGClass("DUELIST", 31, 143, 99, 13, 13, 11, 9, 10, 17, 16, 11, 12, "A refined fighter who excels in one-on-one combat and precise weapon techniques.", "High dexterity, agility, accuracy and parrying.", "Limited area damage and weaker magical defenses.");
    static LANCER = new XRRandomRPGClass("LANCER", 32, 155, 98, 14, 14, 13, 8, 10, 15, 13, 9, 10, "A polearm specialist who uses reach, timing and powerful thrusting attacks.", "Strong physical damage, reach, accuracy and balanced defense.", "Limited magical versatility and moderate agility.");
    static WARDEN = new XRRandomRPGClass("WARDEN", 33, 146, 127, 13, 13, 17, 11, 14, 12, 10, 12, 11, "A steadfast protector who guards territories, people and natural places.", "High vitality, defense, resistance and survival.", "Moderate offensive damage and limited mobility.");
    static TEMPLAR = new XRRandomRPGClass("TEMPLAR", 34, 157, 126, 13, 14, 16, 10, 15, 10, 9, 13, 10, "A militant guardian devoted to sacred principles and disciplined combat.", "Strong defense, holy magic, resistance and physical power.", "Low agility and limited offensive magical specialization.");
    static CRUSADER = new XRRandomRPGClass("CRUSADER", 35, 168, 105, 14, 15, 17, 9, 13, 10, 9, 12, 10, "A zealous warrior who fights through conviction, endurance and martial discipline.", "High health, physical attack, defense and endurance.", "Low agility, limited mana and specialized magical abilities.");
    static MYSTIC = new XRRandomRPGClass("MYSTIC", 36, 99, 174, 10, 8, 10, 17, 17, 11, 11, 12, 12, "A seeker of hidden knowledge who manipulates subtle mystical energies.", "Balanced magical attack, wisdom, arcane power and utility.", "Low physical damage and moderate defensive abilities.");
    static ENCHANTER = new XRRandomRPGClass("ENCHANTER", 37, 90, 173, 9, 8, 10, 18, 15, 11, 10, 14, 11, "A magical specialist who imbues objects, creatures and allies with supernatural properties.", "Strong enchantments, buffs, magical control and intelligence.", "Limited physical combat and direct destructive power.");
    static ILLUSIONIST = new XRRandomRPGClass("ILLUSIONIST", 38, 97, 160, 9, 8, 9, 17, 13, 13, 14, 13, 13, "A deceptive spellcaster who manipulates perception, senses and appearances.", "High deception, evasion, agility and illusion magic.", "Low physical endurance and limited direct damage.");
    static ELEMENTALIST = new XRRandomRPGClass("ELEMENTALIST", 39, 96, 199, 9, 8, 10, 19, 15, 10, 10, 11, 11, "A powerful spellcaster who commands elemental forces and destructive energies.", "Exceptional elemental damage, mana and magical penetration.", "Low health, physical defense and stamina.");
    static BEASTMASTER = new XRRandomRPGClass("BEASTMASTER", 40, 145, 118, 15, 13, 14, 10, 12, 15, 14, 12, 12, "A wilderness warrior who bonds with animals and fights alongside beast companions.", "Strong survival, agility, physical combat and companion support.", "Dependent on companions and moderate magical abilities.");
    static ARTIFICER = new XRRandomRPGClass("ARTIFICER", 41, 114, 157, 13, 11, 12, 17, 13, 13, 10, 11, 12, "An inventive creator who combines engineering, craftsmanship and magical technology.", "High intelligence, crafting, utility and magical ingenuity.", "Limited mobility and moderate direct combat abilities.");
    static SPEARMAN = new XRRandomRPGClass("SPEARMAN", 42, 153, 86, 14, 14, 13, 8, 10, 15, 13, 9, 10, "A disciplined polearm fighter specializing in formation combat and precise strikes.", "High physical attack, reach, accuracy and dexterity.", "Limited magical abilities and moderate mobility.");
    static SWORDSMAN = new XRRandomRPGClass("SWORDSMAN", 43, 155, 85, 14, 14, 13, 8, 10, 14, 13, 9, 10, "A dedicated blade wielder who masters sword techniques and close combat.", "Strong physical damage, weapon proficiency and balanced attributes.", "Limited magic and specialized ranged abilities.");
    static GUNSLINGER = new XRRandomRPGClass("GUNSLINGER", 44, 116, 104, 13, 10, 10, 11, 10, 17, 15, 10, 13, "A ranged combatant who specializes in firearms, precision and quick reactions.", "High accuracy, dexterity, critical chance and attack speed.", "Low vitality and limited close-combat defense.");
    static MUSKETEER = new XRRandomRPGClass("MUSKETEER", 45, 127, 103, 12, 11, 11, 11, 11, 16, 14, 11, 12, "A trained marksman who combines firearms with disciplined battlefield tactics.", "Strong ranged damage, accuracy and tactical versatility.", "Limited close-combat power and moderate magical abilities.");
    static SENTINEL = new XRRandomRPGClass("SENTINEL", 46, 148, 112, 13, 13, 18, 10, 13, 11, 10, 11, 10, "A vigilant defender trained to detect threats and protect vulnerable allies.", "High defense, vitality, perception and resistance.", "Low agility, magical damage and offensive specialization.");
    static SPELLBLADE = new XRRandomRPGClass("SPELLBLADE", 47, 149, 141, 12, 13, 12, 15, 12, 13, 13, 11, 11, "A hybrid warrior who combines weapon mastery with offensive spellcasting.", "Balanced physical and magical attack, dexterity and versatility.", "Less specialized than dedicated warriors or spellcasters.");
    static BATTLEMAGE = new XRRandomRPGClass("BATTLEMAGE", 48, 142, 162, 12, 13, 12, 17, 13, 11, 11, 10, 10, "A combat-trained mage who uses destructive spells alongside martial techniques.", "Strong magical damage, physical attack and combat versatility.", "Moderate defenses and higher resource demands.");

    // --------------------------------------------------
    // Core stats and class descriptions
    // --------------------------------------------------

    description = null;
    strengths = null;
    weaknesses = null;

    coreStats = null;
    baseStats = null;
    growthRates = null;
    formulas = null;

    // --------------------------------------------------
    // Constructor
    // --------------------------------------------------

    constructor(enumName, ordinal, HP, MP, SP, STR, VIT, INT, WIS, DEX, AGI, CHA, LUK, description, strengths, weaknesses) {
		super(enumName, ordinal);

        this.description = description;
        this.strengths = strengths;
        this.weaknesses = weaknesses;

        this.coreStats = new LinkedHashMap();

        this.coreStats.put("HP", HP);
        this.coreStats.put("MP", MP);
        this.coreStats.put("SP", SP);
        this.coreStats.put("STR", STR);
        this.coreStats.put("VIT", VIT);
        this.coreStats.put("INT", INT);
        this.coreStats.put("WIS", WIS);
        this.coreStats.put("DEX", DEX);
        this.coreStats.put("AGI", AGI);
        this.coreStats.put("CHA", CHA);
        this.coreStats.put("LUK", LUK);

        this.baseStats = new LinkedHashMap(this.coreStats);
        this.growthRates = new LinkedHashMap();
        this.formulas = new LinkedHashMap();

        // Calculate growth for every core and derived stat.
        for(const stat of XRRandomRPGStat.values()) {
            const average = stat.average(this.coreStats);
            const growth = Math.max(0.1, average / 10.0 * stat.getGrowthScale());
            const statName = stat.name();

            if (stat.isCoreStat()) {
                // Core stats retain their supplied level-one values.
                const base = this.coreStats.get(statName);
                this.growthRates.put(statName, growth);
                this.formulas.put(
                        statName,
                        "round(" + base + " + (level - 1) * "
                        + JavaUtils.format("%.2f", JavaDouble.box(growth))
                        + " * rarity.multiplier)"
                );
            } else {
                const base = Math.max(stat.getMinimum(), average * stat.getBaseScale() );

                this.baseStats.put(statName, Math.round(base));
                this.growthRates.put(statName, growth);

                this.formulas.put(
                        statName,
                        "round(round(max(" + JavaDouble.toString(stat.getMinimum()) + ", ("
                        + stat.expression() + ") * "
                        + JavaDouble.toString(stat.getBaseScale()) + ")) + (level - 1) * "
                        + JavaUtils.format("%.2f", JavaDouble.box(growth))
                        + " * rarity.multiplier)"
                );
            }
        }
    }

    // --------------------------------------------------
    // Class getters
    // --------------------------------------------------

    getDescription() {
        return this.description;
    }

    getStrengths() {
        return this.strengths;
    }

    getWeaknesses() {
        return this.weaknesses;
    }

    getLevelOneStats() {
        return new LinkedHashMap(this.baseStats);
    }

    getAllFormulas() {
        return new LinkedHashMap(this.formulas);
    }

    getFormula(stat) {
        return this.formulas.get(stat.toUpperCase());
    }


    /****************************************************************
     *
     ****************************************************************/
    static getRandom() {
    	return CFW.Random.fromArray( XRRandomRPGClass.values() );
    }

    /****************************************************************
     *
     ****************************************************************/
    atLevel(rarity, level) {

        if (rarity == null) {
            throw new IllegalArgumentException("Rarity must not be null");
        }

        if (level < 1) {
            throw new IllegalArgumentException("Level must be at least 1");
        }

        const stats = new LinkedHashMap(this.baseStats);

        for(const entry of this.growthRates.entrySet()) {
            const value = this.baseStats.get(entry.getKey())
                    + entry.getValue() * rarity.multiplier() * (level - 1);

            stats.put(entry.getKey(), Math.round(value));
        }

        return new RGPClassData(
                this.name(),
                this.description,
                this.strengths,
                this.weaknesses,
                rarity,
                level,
                stats,
                this.formulas
        );
    }

}
