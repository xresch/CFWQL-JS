/**************************************************************************************************************
 * Used to calculate character stats for random RPG characters.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { JsonArray, JsonObject } from "../../gson/Gson.js";
import { LinkedHashMap } from "../../java/JavaCollections.js";
import { JavaDouble } from "../../java/JavaDouble.js";
import { JavaEnum } from "../../java/JavaEnum.js";

export class XRRandomRPGStat extends JavaEnum {

	// Core stats
	static HP = new XRRandomRPGStat("HP", 0, "Health Points", "The character's total health before being defeated.", 1, 1.0, 1.30, true, "HP", 1);
	static MP = new XRRandomRPGStat("MP", 1, "Mana Points", "The resource used to cast spells and perform magical abilities.", 1, 1.0, 1.10, true, "MP", 1);
	static SP = new XRRandomRPGStat("SP", 2, "Stamina Points", "The resource used for physical abilities and strenuous actions.", 1, 1.0, 0.75, true, "SP", 1);
	static STR = new XRRandomRPGStat("STR", 3, "Strength", "Physical power affecting melee damage and carrying capacity.", 1, 1.0, 0.35, true, "STR", 1);
	static VIT = new XRRandomRPGStat("VIT", 4, "Vitality", "Physical endurance affecting health, defense, and resistance.", 1, 1.0, 0.35, true, "VIT", 1);
	static INT = new XRRandomRPGStat("INT", 5, "Intelligence", "Mental ability affecting magical power, knowledge, and crafting.", 1, 1.0, 0.35, true, "INT", 1);
	static WIS = new XRRandomRPGStat("WIS", 6, "Wisdom", "Understanding and insight affecting magical defense and perception.", 1, 1.0, 0.35, true, "WIS", 1);
	static DEX = new XRRandomRPGStat("DEX", 7, "Dexterity", "Precision and coordination affecting accuracy and skilled actions.", 1, 1.0, 0.35, true, "DEX", 1);
	static AGI = new XRRandomRPGStat("AGI", 8, "Agility", "Speed and reflexes affecting evasion, movement, and attack speed.", 1, 1.0, 0.35, true, "AGI", 1);
	static CHA = new XRRandomRPGStat("CHA", 9, "Charisma", "Personal presence affecting persuasion, leadership, and social interactions.", 1, 1.0, 0.30, true, "CHA", 1);
	static LUK = new XRRandomRPGStat("LUK", 10, "Luck", "Fortune affecting critical hits, random outcomes, and discoveries.", 1, 1.0, 0.30, true, "LUK", 1);

	// Combat
	static ATK = new XRRandomRPGStat("ATK", 11, "Attack", "Determines the damage dealt by physical attacks.", 1, 2.0, 1.2, false, "STR", 2, "VIT", 1);
	static DEF = new XRRandomRPGStat("DEF", 12, "Defense", "Reduces incoming physical damage.", 1, 2.0, 1.2, false, "VIT", 2, "STR", 1);
	static MATK = new XRRandomRPGStat("MATK", 13, "Magic Attack", "Determines the damage dealt by offensive spells.", 1, 2.0, 1.2, false, "INT", 2, "WIS", 1);
	static MDEF = new XRRandomRPGStat("MDEF", 14, "Magic Defense", "Reduces incoming magical damage.", 1, 2.0, 1.2, false, "WIS", 2, "INT", 1);
	static ACC = new XRRandomRPGStat("ACC", 15, "Accuracy", "Determines the chance of successfully hitting a target.", 1, 2.0, 0.8, false, "DEX", 2, "AGI", 1);
	static EVA = new XRRandomRPGStat("EVA", 16, "Evasion", "Determines the chance of avoiding incoming attacks.", 1, 2.0, 0.8, false, "AGI", 2, "DEX", 1);
	static CRIT = new XRRandomRPGStat("CRIT", 17, "Critical Hit", "Determines the chance of dealing a critical hit.", 1, 1.5, 0.7, false, "LUK", 2, "DEX", 1);
	static CDMG = new XRRandomRPGStat("CDMG", 18, "Critical Damage", "Determines the additional damage dealt by critical hits.", 1, 2.0, 1.0, false, "STR", 1, "LUK", 2);
	static ASPD = new XRRandomRPGStat("ASPD", 19, "Attack Speed", "Determines how quickly physical attacks can be performed.", 1, 2.0, 1.0, false, "AGI", 2, "DEX", 1);
	static CAST = new XRRandomRPGStat("CAST", 20, "Casting Speed", "Determines how quickly magical abilities can be cast.", 1, 2.0, 1.0, false, "INT", 2, "WIS", 1);
	static PARRY = new XRRandomRPGStat("PARRY", 21, "Parry", "Determines the ability to deflect incoming attacks with a weapon.", 1, 1.5, 0.7, false, "DEX", 2, "STR", 1);
	static BLOCK = new XRRandomRPGStat("BLOCK", 22, "Block", "Determines the ability to block incoming attacks with a shield or defense.", 1, 1.5, 0.7, false, "VIT", 2, "STR", 1);
	static PEN = new XRRandomRPGStat("PEN", 23, "Armor Penetration", "Ignores a portion of an opponent's physical defense.", 1, 1.5, 0.8, false, "STR", 2, "DEX", 1);
	static MPEN = new XRRandomRPGStat("MPEN", 24, "Magic Penetration", "Ignores a portion of an opponent's magical defense.", 1, 1.5, 0.8, false, "INT", 2, "WIS", 1);
	static ARM = new XRRandomRPGStat("ARM", 25, "Armor", "Reduces physical damage through protective equipment and natural toughness.", 1, 2.0, 1.0, false, "VIT", 2, "STR", 1);
	static LIFESTEAL = new XRRandomRPGStat("LIFESTEAL", 26, "Life Steal", "Restores health based on damage dealt to enemies.", 1, 1.0, 0.4, false, "STR", 1, "LUK", 1);
	static REFLECT = new XRRandomRPGStat("REFLECT", 27, "Damage Reflection", "Returns a portion of incoming damage to the attacker.", 1, 1.0, 0.4, false, "VIT", 2, "WIS", 1);

	// Elemental damage
	static FIRE = new XRRandomRPGStat("FIRE", 28, "Fire Damage", "Increases damage dealt through fire-based attacks and spells.", 1, 2.0, 1.0, false, "INT", 2, "STR", 1);
	static WATER = new XRRandomRPGStat("WATER", 29, "Water Damage", "Increases damage dealt through water-based attacks and spells.", 1, 2.0, 1.0, false, "WIS", 2, "INT", 1);
	static ICE = new XRRandomRPGStat("ICE", 30, "Ice Damage", "Increases damage dealt through ice-based attacks and spells.", 1, 2.0, 1.0, false, "INT", 1, "WIS", 2);
	static EARTH = new XRRandomRPGStat("EARTH", 31, "Earth Damage", "Increases damage dealt through earth-based attacks and spells.", 1, 2.0, 1.0, false, "VIT", 2, "INT", 1);
	static WIND = new XRRandomRPGStat("WIND", 32, "Wind Damage", "Increases damage dealt through wind-based attacks and spells.", 1, 2.0, 1.0, false, "AGI", 2, "INT", 1);
	static LIGHT = new XRRandomRPGStat("LIGHT", 33, "Light Damage", "Increases damage dealt through light-based attacks and spells.", 1, 2.0, 1.0, false, "WIS", 2, "CHA", 1);
	static DARK = new XRRandomRPGStat("DARK", 34, "Dark Damage", "Increases damage dealt through darkness-based attacks and spells.", 1, 2.0, 1.0, false, "INT", 2, "LUK", 1);
	static LIGHTNING = new XRRandomRPGStat("LIGHTNING", 35, "Lightning Damage", "Increases damage dealt through lightning-based attacks and spells.", 1, 2.0, 1.0, false, "INT", 1, "AGI", 2);
	static POISON = new XRRandomRPGStat("POISON", 36, "Poison Damage", "Increases damage dealt through poison-based attacks and effects.", 1, 2.0, 1.0, false, "INT", 1, "DEX", 2);
	static HOLY = new XRRandomRPGStat("HOLY", 37, "Holy Damage", "Increases damage dealt through holy and divine attacks and spells.", 1, 2.0, 1.0, false, "WIS", 2, "CHA", 1);
	static ARCANE = new XRRandomRPGStat("ARCANE", 38, "Arcane Damage", "Increases damage dealt through arcane and pure magical attacks.", 1, 2.0, 1.0, false, "INT", 2, "WIS", 2);

	// Elemental resistance
	static FRES = new XRRandomRPGStat("FRES", 39, "Fire Resistance", "Reduces damage received from fire-based attacks.", 1, 1.5, 0.7, false, "VIT", 2, "INT", 1);
	static WRES = new XRRandomRPGStat("WRES", 40, "Water Resistance", "Reduces damage received from water-based attacks.", 1, 1.5, 0.7, false, "WIS", 2, "VIT", 1);
	static IRES = new XRRandomRPGStat("IRES", 41, "Ice Resistance", "Reduces damage received from ice-based attacks.", 1, 1.5, 0.7, false, "VIT", 2, "WIS", 1);
	static ERES = new XRRandomRPGStat("ERES", 42, "Earth Resistance", "Reduces damage received from earth-based attacks.", 1, 1.5, 0.7, false, "VIT", 2, "STR", 1);
	static WIRES = new XRRandomRPGStat("WIRES", 43, "Wind Resistance", "Reduces damage received from wind-based attacks.", 1, 1.5, 0.7, false, "AGI", 1, "WIS", 2);
	static LRES = new XRRandomRPGStat("LRES", 44, "Light Resistance", "Reduces damage received from light-based attacks.", 1, 1.5, 0.7, false, "WIS", 2, "INT", 1);
	static DRES = new XRRandomRPGStat("DRES", 45, "Dark Resistance", "Reduces damage received from darkness-based attacks.", 1, 1.5, 0.7, false, "WIS", 2, "LUK", 1);
	static LIRES = new XRRandomRPGStat("LIRES", 46, "Lightning Resistance", "Reduces damage received from lightning-based attacks.", 1, 1.5, 0.7, false, "WIS", 2, "VIT", 1);
	static PRES = new XRRandomRPGStat("PRES", 47, "Poison Resistance", "Reduces damage received from poison and toxic effects.", 1, 1.5, 0.7, false, "VIT", 2, "WIS", 1);
	static HRES = new XRRandomRPGStat("HRES", 48, "Holy Resistance", "Reduces damage received from holy and divine attacks.", 1, 1.5, 0.7, false, "WIS", 2, "CHA", 1);
	static ARES = new XRRandomRPGStat("ARES", 49, "Arcane Resistance", "Reduces damage received from arcane and pure magical attacks.", 1, 1.5, 0.7, false, "INT", 1, "WIS", 2);

	// Utility
	static MOV = new XRRandomRPGStat("MOV", 50, "Movement Speed", "Determines how quickly the character moves.", 1, 1.5, 0.7, false, "AGI", 2, "VIT", 1);
	static CARRY = new XRRandomRPGStat("CARRY", 51, "Carrying Capacity", "Determines how much weight the character can carry.", 1, 3.0, 1.0, false, "STR", 2, "VIT", 1);
	static STEALTH = new XRRandomRPGStat("STEALTH", 52, "Stealth", "Determines the ability to move and act without being detected.", 1, 2.0, 0.8, false, "AGI", 2, "DEX", 1);
	static PER = new XRRandomRPGStat("PER", 53, "Perception", "Determines the ability to notice hidden details, threats, and clues.", 1, 2.0, 0.8, false, "WIS", 1, "DEX", 1, "LUK", 1);
	static SURV = new XRRandomRPGStat("SURV", 54, "Survival", "Determines the ability to endure and navigate dangerous environments.", 1, 2.0, 0.8, false, "VIT", 1, "WIS", 1, "AGI", 1);
	static CRAFT = new XRRandomRPGStat("CRAFT", 55, "Crafting", "Determines skill and effectiveness when creating items and equipment.", 1, 2.0, 0.8, false, "DEX", 1, "INT", 2);
	static GATHER = new XRRandomRPGStat("GATHER", 56, "Gathering", "Determines effectiveness when collecting natural resources and materials.", 1, 2.0, 0.8, false, "WIS", 1, "DEX", 1, "LUK", 1);
	static REGEN = new XRRandomRPGStat("REGEN", 57, "Health Regeneration", "Determines how quickly health is restored over time.", 1, 1.5, 0.7, false, "VIT", 2, "WIS", 1);
	static MREGEN = new XRRandomRPGStat("MREGEN", 58, "Mana Regeneration", "Determines how quickly mana is restored over time.", 1, 1.5, 0.7, false, "WIS", 2, "INT", 1);
	static THREAT = new XRRandomRPGStat("THREAT", 59, "Threat Generation", "Determines how effectively the character attracts enemy attention.", 1, 1.5, 0.7, false, "STR", 2, "CHA", 1);
	static FORT = new XRRandomRPGStat("FORT", 60, "Fortune", "Influences favorable random outcomes and rare discoveries.", 1, 2.0, 0.8, false, "LUK", 2, "CHA", 1);
	static TEN = new XRRandomRPGStat("TEN", 61, "Tenacity", "Determines resistance to interruptions, disabling effects, and control.", 1, 1.5, 0.7, false, "VIT", 1, "WIS", 2);
	static POISE = new XRRandomRPGStat("POISE", 62, "Poise", "Determines the ability to maintain balance and resist being staggered.", 1, 1.5, 0.7, false, "VIT", 2, "STR", 1);
	static WILL = new XRRandomRPGStat("WILL", 63, "Willpower", "Determines mental resilience against fear, coercion, and control.", 1, 2.0, 0.8, false, "WIS", 2, "INT", 1);
	static FOCUS = new XRRandomRPGStat("FOCUS", 64, "Focus", "Determines the ability to concentrate and perform precise actions.", 1, 2.0, 0.8, false, "INT", 2, "WIS", 1);
	static CONC = new XRRandomRPGStat("CONC", 65, "Concentration", "Determines the ability to maintain attention during prolonged tasks.", 1, 2.0, 0.8, false, "WIS", 2, "INT", 1);

	// Social
	static INTIM = new XRRandomRPGStat("INTIM", 66, "Intimidation", "Determines the ability to frighten or pressure others.", 1, 2.0, 0.8, false, "CHA", 1, "STR", 1);
	static PERS = new XRRandomRPGStat("PERS", 67, "Persuasion", "Determines the ability to convince others through argument and influence.", 1, 2.0, 0.8, false, "CHA", 2, "WIS", 1);
	static DECEP = new XRRandomRPGStat("DECEP", 68, "Deception", "Determines the ability to mislead others through lies and disguise.", 1, 2.0, 0.8, false, "CHA", 1, "DEX", 1, "INT", 1);
	static INS = new XRRandomRPGStat("INS", 69, "Insight", "Determines the ability to understand motives, emotions, and intentions.", 1, 2.0, 0.8, false, "WIS", 2, "CHA", 1);
	static EMP = new XRRandomRPGStat("EMP", 70, "Empathy", "Determines the ability to recognize and understand other people's feelings.", 1, 2.0, 0.8, false, "CHA", 2, "WIS", 1);
	static LEAD = new XRRandomRPGStat("LEAD", 71, "Leadership", "Determines the ability to inspire, guide, and coordinate others.", 1, 2.0, 0.8, false, "CHA", 2, "STR", 1);
	static BAR = new XRRandomRPGStat("BAR", 72, "Bartering", "Determines the ability to negotiate prices and trade favorable deals.", 1, 2.0, 0.8, false, "CHA", 2, "LUK", 1);
	static MERC = new XRRandomRPGStat("MERC", 73, "Mercantile", "Determines knowledge and skill in commerce, trade, and business.", 1, 2.0, 0.8, false, "INT", 1, "CHA", 2);

	minimum = 0;
	baseScale = 0;
	growthScale = 0;
	weights = null;
	coreStat = false;

	fullName = null;
	description = null;

	constructor(enumName, ordinal, fullName, description, minimum, baseScale, growthScale, coreStat, ...pairs) {
		super(enumName, ordinal);

		this.fullName = fullName;
		this.description = description;
		this.minimum = minimum;
		this.baseScale = baseScale;
		this.growthScale = growthScale;
		this.coreStat = coreStat;

		this.weights = new LinkedHashMap();

		for (let i = 0; i < pairs.length; i += 2) {

			this.weights.put(
					pairs[i],
					pairs[i + 1]
			);
		}
	}

	getFullName() {
		return this.fullName;
	}

	getDescription() {
		return this.description;
	}

	getGrowthScale() {
		return this.growthScale;
	}

	getMinimum() {
		return this.minimum;
	}

	getBaseScale() {
		return this.baseScale;
	}

	isCoreStat() {
		return this.coreStat;
	}

	/*****************************************************************************
	 * Returns the list of stats as JSON array.
	 *****************************************************************************/
	static toJson() {
		const result = new JsonArray();

		for(const stat of XRRandomRPGStat.values()) {

			const object = new JsonObject();

			object.addProperty("STAT", stat.toString());
			object.addProperty("NAME", stat.getFullName());
			object.addProperty("DESCRIPTION", stat.getDescription());
			object.addProperty("IS_CORE_STAT", stat.isCoreStat());
			object.addProperty("MINIMUM", JavaDouble.box(stat.getMinimum()));
			object.addProperty("BASE_SCALE", JavaDouble.box(stat.getBaseScale()));
			object.addProperty("GROWTH_SCALE", JavaDouble.box(stat.getGrowthScale()));
			object.addProperty("FORMULA", stat.expression());

			result.add(object);
		}

		return result;
	}
	/*****************************************************************************
	 *
	 * @param stats
	 * @return
	 *****************************************************************************/
	average(stats) {

		let total = 0;
		let divisor = 0;

		for(const entry of this.weights.entrySet()) {

			total += stats.get(entry.getKey())
					* entry.getValue();

			divisor += entry.getValue();
		}

		return total / divisor;
	}

	/*****************************************************************************
	 * Returns the formula of the stat.
	 *****************************************************************************/
	expression() {

		const parts = [];
		let divisor = 0;

		for(const entry of this.weights.entrySet()) {
			parts.push(entry.getKey() + "*" + entry.getValue());
			divisor += entry.getValue();
		}

		return "(" + parts.join(" + ") + ") / " + divisor + ".0";
	}
}
