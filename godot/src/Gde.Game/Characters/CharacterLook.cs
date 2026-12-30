using Gde.Cutscenes;
using Gde.Pedestrians;
using Godot;
using Expression = Gde.Cutscenes.Expression;

namespace Gde.Game.Characters;

/// <summary>
/// Appearance of one person, fully determined by seed and age so that every player sees the same person.
/// Rig 0 is the man, 1 the woman; parts index <see cref="CharacterRig.Slots"/>.
/// </summary>
public readonly record struct CharacterLook(
    int Rig, int Head, int Body, int Legs, int Feet, int Skin, int Hair, Color? Shirt, Color? Trousers, float Scale, float Width,
    Color? Shoes = null, HairCover Cover = HairCover.Full, Expression Face = Expression.Neutral)
{
    public static readonly Color[] SkinTones = Hex(0xe8b48a, 0xcaa06f, 0x8a5a3c, 0x5c3d28, 0xf0c9a0);
    // natural (0-8), grey (9-12), dyed (13-15)
    public static readonly Color[] HairColors = Hex(
        0x2a1d14, 0x3b2a1e, 0x5a3d26, 0x7a5636, 0x9c7a4c, 0xb08f5c, 0xcdb485, 0x93462a, 0x1b1b1d,
        0x8a8580, 0xb4afa6, 0xd2cec6, 0x6e6a66,
        0x2f6f8a, 0x8a2f6f, 0xc9694a);
    // the choices of the wardrobe follow those of the street: PersonStyle indexes from here
    private const int StreetSkins = 5, StreetHairs = 16;
    /// <summary>How far trousers have to reach into the shoe, in bind space.</summary>
    public const float MinimumOverlap = 0.015f;

    /// <summary>The shader's palettes: those of the street and then those of the wardrobe.</summary>
    public static Color[] SkinPalette(Gde.Wardrobe.WardrobeCatalog? catalog) =>
        [.. SkinTones, .. Hex([.. (catalog?.Appearance.Fields.First(f => f.Id == "huid").Options ?? []).Select(o => (uint)(o.Hex ?? 0xcaa06f))])];

    public static Color[] HairPalette(Gde.Wardrobe.WardrobeCatalog? catalog) =>
        [.. HairColors, .. Hex([.. (catalog?.Appearance.HairColors ?? []).Select(c => (uint)(c.Hex ?? PersonStyle.NaturalHair))])];

    public static CharacterLook From(CharacterRig[] rigs, PersonStyle style)
    {
        // the parts and clothing colours are unused: a dressed character is one mesh of the figure pack
        var rig = rigs[style.Female ? 1 : 0];
        return new CharacterLook(style.Female ? 1 : 0, 0, 0, 0, 0, StreetSkins + style.Skin, style.Hair < 0 ? -1 - style.Hair : StreetHairs + style.Hair, null, null,
            rig.Scale * style.Height, style.Width, null, style.Cover, Expression.Happy);
    }

    /// <summary>The look of a person of the story or the police: their height, and the palette colours nearest to theirs.</summary>
    public static CharacterLook From(CharacterRig[] rigs, CastFigure who, Gde.Wardrobe.WardrobeCatalog? catalog)
    {
        var index = who.Female ? 1 : 0;
        return new CharacterLook(index, 0, 0, 0, 0, Nearest(SkinPalette(catalog), who.Skin), Nearest(HairPalette(catalog), who.Hair), null, null,
            rigs[index].Scale * who.Height, 1);
    }

    private static int Nearest(Color[] palette, int color)
    {
        var wanted = Hex((uint)color)[0];
        float Off(Color c) => (c.R - wanted.R) * (c.R - wanted.R) + (c.G - wanted.G) * (c.G - wanted.G) + (c.B - wanted.B) * (c.B - wanted.B);
        var best = 0;
        for (var i = 1; i < palette.Length; i++)
            if (Off(palette[i]) < Off(palette[best])) best = i;
        return best;
    }

    private static readonly Color[] Shirts = Hex(0x2b2f36, 0x3a3f47, 0x54463c, 0x1f3a52, 0x4a3a54, 0x5c1f1f, 0x1f4a2e, 0xc94b3a, 0xc9a227, 0x3f5c8a, 0x6b6b6b, 0xe8e6e0);
    private static readonly Color[] TrouserColors = Hex(0x2f3b52, 0x232326, 0x3a3b3f, 0x7f7258, 0x4a3a2a, 0x3a4d6e, 0x2f3f5a, 0x55657a);

    // how often a part is seen in a Groningen street; unlisted parts count 1 (modularpeople.js PART_WEIGHT)
    private static readonly Dictionary<string, double> Weights = new()
    {
        ["Punk_Head"] = 0.02, ["Farmer_Head"] = 0.02, ["Worker_Head"] = 0.12, ["Beach_Head"] = 0.5, ["Adventurer_Head"] = 0.6,
        ["Punk_Body"] = 0.04, ["Farmer_Body"] = 0.05, ["Worker_Body"] = 0.08, ["Adventurer_Body"] = 0.12, ["Beach_Body"] = 0.45,
        ["Suit_Body"] = 0.45, ["Formal_Body"] = 0.6, ["Punk_Legs"] = 0.08, ["Farmer_Pants"] = 0.05, ["Worker_Legs"] = 0.2,
        ["Adventurer_Legs"] = 0.15, ["Suit_Legs"] = 0.55, ["Beach_Legs"] = 0.5, ["Formal_Legs"] = 0.5,
        ["Punk_Feet"] = 0.3, ["Farmer_Feet"] = 0.08, ["Worker_Feet"] = 0.4,
    };

    public static CharacterLook From(CharacterRig[] rigs, int seed, AgeGroup age)
    {
        var index = Hash(seed, 1) < 0.5 ? 1 : 0;
        var rig = rigs[index];
        var old = age == AgeGroup.Elderly;
        var pick = (int k) => Pick(rig.Slots[k], Hash(seed, 10 + k), age);
        var hair = old ? 9 + (int)(Hash(seed, 20) * 4) : Hash(seed, 24) < 0.02 ? 13 + (int)(Hash(seed, 20) * 3) : (int)(Hash(seed, 20) * 9);
        var tall = (2 * Hash(seed, 22) - 1 + 0.5 * (2 * Hash(seed, 43) - 1)) / 1.5;
        var scale = (float)(rig.Scale * (1 + rig.Variation * 2.3 * tall) * (old ? 0.985 : 1));
        var width = (float)(0.94 + 0.14 * Hash(seed, 41) + (old ? 0.02 : 0));
        int legs = pick(2), feet = pick(3);
        // some trousers of the pack end where a high boot begins: with a low shoe the shin would be missing
        var trousers = rig.Slots[(int)PartSlot.Legs][legs];
        if (trousers.Bottom > rig.Slots[(int)PartSlot.Feet][feet].Top - MinimumOverlap)
        {
            var own = trousers.Id[..trousers.Id.IndexOf('_')] + "_Feet";
            var found = Array.FindIndex(rig.Slots[(int)PartSlot.Feet], p => p.Id == own);
            if (found >= 0) feet = found;
        }
        return new CharacterLook(index, pick(0), pick(1), legs, feet,
            (int)(Hash(seed, 25) * SkinTones.Length), hair,
            Shirts[(int)(Hash(seed, 26) * Shirts.Length)], TrouserColors[(int)(Hash(seed, 21) * TrouserColors.Length)], scale, width,
            // neutral is a relaxed slight smile; half look like that, most others cheerful and a few a little cross
            Face: Hash(seed, 30) switch { < 0.5 => Expression.Neutral, < 0.94 => Expression.Happy, _ => Expression.Sulky });
    }

    private static readonly Color[] LightShirts = Hex(0xf2efe6, 0xf6d55c, 0x8fd0d8, 0xf4a6a0, 0xb8e0b0, 0xe8643c);
    private static readonly Color[] LightTrousers = Hex(0xc9b68e, 0xe4dccb, 0x7d93b5, 0xb9b4a6);

    /// <summary>The same person dressed for heat: the beach parts of the pack and light colours.</summary>
    public CharacterLook Light(CharacterRig[] rigs, int seed)
    {
        var slots = rigs[Rig].Slots;
        int Beach(PartSlot slot, int otherwise)
        {
            var found = Array.FindIndex(slots[(int)slot], p => p.Id.StartsWith("Beach_", StringComparison.Ordinal));
            return found < 0 ? otherwise : found;
        }
        return this with
        {
            Body = Beach(PartSlot.Body, Body), Legs = Beach(PartSlot.Legs, Legs), Feet = Beach(PartSlot.Feet, Feet),
            Shirt = LightShirts[(int)(Hash(seed, 26) * LightShirts.Length)], Trousers = LightTrousers[(int)(Hash(seed, 21) * LightTrousers.Length)],
        };
    }

    public int Part(PartSlot slot) => slot switch { PartSlot.Head => Head, PartSlot.Body => Body, PartSlot.Legs => Legs, _ => Feet };

    private static int Pick(Part[] parts, double u, AgeGroup age)
    {
        var total = parts.Sum(p => Weight(p.Id, age));
        var x = u * total;
        for (var i = 0; i < parts.Length; i++)
            if ((x -= Weight(parts[i].Id, age)) < 0) return i;
        return parts.Length - 1;
    }

    // advice per age, never a filter (leeftijdkleding.js): an old man seldom wears beach or punk clothes, a student seldom a suit
    private static double Weight(string part, AgeGroup age)
    {
        var weight = Weights.GetValueOrDefault(part, 1);
        var family = part[..Math.Max(0, part.IndexOf('_'))];
        return weight * age switch
        {
            AgeGroup.Elderly when family is "Punk" or "Beach" or "Adventurer" => 0.2,
            AgeGroup.Student when family is "Suit" or "Formal" => 0.4,
            _ => 1,
        };
    }

    private static double Hash(int seed, int k)
    {
        var x = Math.Sin(seed * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.Floor(x);
    }

    private static Color[] Hex(params uint[] values) => values.Select(v => new Color((v << 8) | 0xff)).ToArray();
}
