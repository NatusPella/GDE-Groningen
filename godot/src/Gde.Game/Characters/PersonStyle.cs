using Gde.Wardrobe;

namespace Gde.Game.Characters;

/// <summary>A thing that hangs on one bone, on top of the modelled parts. Colour is 0xRRGGBB.</summary>
public readonly record struct Extra(string Kind, int Color);

/// <summary>
/// How one character is dressed: which parts of the person pack, their colours and what hangs on the bones. Built from the
/// wardrobe, so every screen that knows the outfit and appearance shows the same person. Colour -1 keeps the model's own.
/// </summary>
public sealed record PersonStyle(bool Female, string Head, string Body, string Legs, string Feet, int Shirt, int Trousers, int Shoes,
    int Skin, int Hair, HairCover Cover, float Height, float Width, IReadOnlyList<Extra> Extras)
{
    // records compare lists by reference; the key says when the figure has to be rebuilt
    public string Key { get; } = string.Join(',', Female, Head, Body, Legs, Feet, Shirt, Trousers, Shoes, Skin, Hair, Cover, Height, Width,
        string.Join(';', Extras.Select(e => $"{e.Kind}:{e.Color}")));

    /// <summary>Hair colour of "naturel" per character; the wardrobe has no colour for it.</summary>
    public const int NaturalHair = 0x3b2a1e;

    public static PersonStyle From(WardrobeCatalog catalog, Hero hero, IReadOnlyDictionary<string, string> worn, Appearance? appearance)
    {
        var female = hero == Hero.Anita;
        var look = appearance ?? Appearance.Default(catalog, hero);
        (string Kind, int Color)? Piece(string slot) => catalog.Parse(worn.GetValueOrDefault(slot)) is { } p
            ? (p.Item.Kind, catalog.Data.Palette.First(c => c.Id == p.Color).Hex) : null;

        var top = Piece("top");
        var outer = Piece("outer");
        var bottom = Piece("bottom");
        var shoes = Piece("shoes");
        var dress = top?.Kind == "dress";

        // as modularlooks.js PART_MAP: only a man's coat or blazer is the suit with the tie, his jack is a jacket and
        // without a shirt he wears a plain T-shirt (clothing.js outfitToLook)
        var body = outer switch
        {
            { Kind: "bib" } => "Worker_Body",
            { Kind: "coat" or "coatshort" or "raincoat" or "blazer" } => "Suit_Body",
            { } => female ? "Suit_Body" : "Casual_Body",
            _ => top?.Kind switch
            {
                "dress" when female => "Formal_Body",
                "longsleeve" or "rolled" or "sweater" or "hoodie" or "kitlong" => female ? "Adventurer_Body" : "Casual_Body",
                _ => female ? "Casual_Body" : "Casual2_Body",
            },
        };
        var legKind = dress && female ? "skirt" : bottom?.Kind;
        var legs = legKind switch
        {
            "skirt" => female ? "Formal_Legs" : "Casual_Legs",
            "shorts" or "kitshorts" => female ? "Adventurer_Legs" : "Casual_Legs",
            "trousers" or "trackpants" => female ? "Suit_Legs" : "Casual2_Legs",
            _ => female ? "Casual_Legs" : "Casual2_Legs",
        };
        var feet = shoes?.Kind switch
        {
            "leather" => "Suit_Feet",
            "boot" => female ? "Adventurer_Feet" : "Worker_Feet",
            _ => "Casual_Feet",
        };

        var parts = worn.GetValueOrDefault(ClothingRules.Hair, catalog.Data.DefaultHair[hero.Id()]).Split('.');
        var style = parts[0];
        var color = parts.Length > 1 ? catalog.HairColor(parts[1])?.Hex : null;
        var head = style switch
        {
            "buzz" or "bald" => female ? "Suit_Head" : "Casual2_Head",
            "long" or "wavy" or "curly" or "braid" or "pigtails" => female ? "Casual_Head" : "Beach_Head",
            "quiff" or "undercut" or "fringe" or "mohawk" => female ? "Formad_Head" : "Suit_Head",
            _ => female ? "Suit_Head" : "Casual_Head",
        };

        var extras = new List<Extra>();
        var hairColor = color ?? NaturalHair;
        if (style is "bun" or "ponytail" or "pigtails" or "braid" or "afro" or "curly" or "mohawk") extras.Add(new("hair." + style, hairColor));
        foreach (var slot in (string[])["hat", "glasses", "face", "neck", "jewel", "back", "wrist", "hands"])
            if (Piece(slot) is { } p) extras.Add(new($"{slot}.{p.Kind}", p.Color));
        // the face of the appearance, unless the wardrobe already puts something there
        if (worn.GetValueOrDefault("face") is null && look["gezicht"] is var face and not "geen")
            extras.Add(new("face." + face switch { "volbaard" => "beard", "snor" => "moustache", "sik" => "goatee", _ => "stubble" }, hairColor));
        // stubble is a shadow on the skin, not a moustache: halfway between the skin and the hair
        var skinHex = catalog.Appearance.Fields.First(f => f.Id == "huid").Options.FirstOrDefault(o => o.Id == look["huid"])?.Hex ?? 0xcaa06f;
        for (var i = 0; i < extras.Count; i++)
            if (extras[i].Kind == "face.stubble") extras[i] = extras[i] with { Color = Blend(skinHex, hairColor, 0.4) };
        if (outer is { Kind: "coat" or "raincoat" or "coatshort" } coat) extras.Add(new("skirt.coat", coat.Color));
        else if (dress) extras.Add(new("skirt.dress", top!.Value.Color));
        else if (bottom?.Kind == "skirt") extras.Add(new("skirt.skirt", bottom.Value.Color));

        var build = catalog.Appearance.Bodies.FirstOrDefault(b => b.Id == worn.GetValueOrDefault(ClothingRules.Body));
        var bs = build is null || build.Id == ClothingRules.NormalBody ? look["bouw"] switch { "smal" => 0.94, "breed" => 1.08, _ => 1.0 } : build.Bs;
        var skin = catalog.Appearance.Fields.First(f => f.Id == "huid").Options.ToList().FindIndex(o => o.Id == look["huid"]);
        var hairIndex = catalog.Appearance.HairColors.ToList().FindIndex(c => c.Id == (parts.Length > 1 ? parts[1] : ""));

        return new PersonStyle(female, head, body, legs, feet,
            outer?.Color ?? top?.Color ?? -1,
            (dress ? top?.Color : bottom?.Color) ?? -1,
            shoes?.Color ?? -1,
            Math.Max(0, skin), Math.Max(0, hairIndex),
            style switch { "bald" => HairCover.Bald, "buzz" => HairCover.Buzz, _ => HairCover.Full },
            (float)(look.HeightScale * (build?.Hs ?? 1)), (float)bs, extras);
    }

    private static int Blend(int a, int b, double share)
    {
        var mixed = 0;
        for (var shift = 0; shift <= 16; shift += 8)
            mixed |= (int)Math.Round((a >> shift & 255) * (1 - share) + (b >> shift & 255) * share) << shift;
        return mixed;
    }

    /// <summary>What a player of this simulation looks like now, with a story costume or club kit over the own clothes.</summary>
    public static PersonStyle Of(WardrobeSystem wardrobe, Gde.Core.PlayerId player) =>
        From(wardrobe.Catalog, wardrobe.HeroOf(player), wardrobe.EffectiveWorn(player), wardrobe.AppearanceOf(player));
}

public enum HairCover : byte { Full, Bald, Buzz }
