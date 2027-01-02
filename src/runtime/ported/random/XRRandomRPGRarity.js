/**************************************************************************************************************
 * Used to select random RPG Rarity.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { CFW } from "../../cfw/CFW.js";
import { JavaEnum } from "../../java/JavaEnum.js";

export class XRRandomRPGRarity extends JavaEnum {

	  static COMMON = new XRRandomRPGRarity("COMMON", 0, 1.0, "Ordinary and widely encountered, with no particularly remarkable qualities.");
	 static UNCOMMON = new XRRandomRPGRarity("UNCOMMON", 1, 1.25, "Less frequently encountered, possessing some distinctive or noteworthy qualities.");
	 static RARE = new XRRandomRPGRarity("RARE", 2, 1.5, "Unusual and valuable, distinguished by notable qualities and capabilities.");
	 static EPIC = new XRRandomRPGRarity("EPIC", 3, 1.75, "Exceptional in nature, possessing remarkable qualities and considerable power.");
	 static LEGENDARY = new XRRandomRPGRarity("LEGENDARY", 4, 2.0, "Extraordinary and renowned, associated with great power and lasting significance.");
	 static MYTHIC = new XRRandomRPGRarity("MYTHIC", 5, 2.5, "Mythical in nature, possessing extraordinary powers and qualities beyond the ordinary.");
	 static ANCIENT = new XRRandomRPGRarity("ANCIENT", 6, 3.0, "Rooted in forgotten ages, embodying immense power, wisdom, or mysterious origins.");
	 static DIVINE = new XRRandomRPGRarity("DIVINE", 7, 3.5, "Transcendent in nature, embodying the power and essence of divine beings.");
	 static CELESTIAL = new XRRandomRPGRarity("CELESTIAL", 8, 4.0, "Of cosmic significance, embodying extraordinary power beyond the mortal realm.");

    _multiplier = 0;
    _description = null;

    constructor(enumName, ordinal, multiplier, description) {
		super(enumName, ordinal);
        this._multiplier = multiplier;
        this._description = description;
    }

    multiplier() {
        return this._multiplier;
    }

    description() {
        return this._description;
    }

    /***************************************************************************
     * Selects a random RPG rarity based on relative probabilities.
     * Set a chance to zero to exclude that rarity.
     * @param chanceCommon
     * @param chanceUncommon
     * @param chanceRare
     * @param chanceEpic
     * @param chanceLegendary
     * @param chanceMythic
     * @param chanceAncient
     * @param chanceDivine
     * @param chanceCelestial
     * @return Randomly selected rarity.
     ***************************************************************************/
    static getRandom(chanceCommon = 6000, chanceUncommon = 2500, chanceRare = 1000, chanceEpic = 400
    				, chanceLegendary = 100, chanceMythic = 50, chanceAncient = 20, chanceDivine = 10, chanceCelestial = 5) {

        const total =
                  chanceCommon
                + chanceUncommon
                + chanceRare
                + chanceEpic
                + chanceLegendary
                + chanceMythic
                + chanceAncient
                + chanceDivine
                + chanceCelestial;

        if (total <= 0) {
            return XRRandomRPGRarity.COMMON;
        }

        let random = CFW.Random.floatInRange(0, total);

        if ((random -= chanceCommon) < 0) return XRRandomRPGRarity.COMMON;
        if ((random -= chanceUncommon) < 0) return XRRandomRPGRarity.UNCOMMON;
        if ((random -= chanceRare) < 0) return XRRandomRPGRarity.RARE;
        if ((random -= chanceEpic) < 0) return XRRandomRPGRarity.EPIC;
        if ((random -= chanceLegendary) < 0) return XRRandomRPGRarity.LEGENDARY;
        if ((random -= chanceMythic) < 0) return XRRandomRPGRarity.MYTHIC;
        if ((random -= chanceAncient) < 0) return XRRandomRPGRarity.ANCIENT;
        if ((random -= chanceDivine) < 0) return XRRandomRPGRarity.DIVINE;

        return XRRandomRPGRarity.CELESTIAL;
    }

}
