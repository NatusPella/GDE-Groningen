using Gde.Wardrobe;

namespace Gde.Game.Characters;

/// <summary>
/// How one character is dressed: the worn pieces ("item.colour", drawn from <see cref="FigurePack"/>), the hair and the
/// body. Built from the wardrobe, so every screen that knows the outfit and appearance shows the same person.
/// </summary>
public sealed record PersonStyle(bool Female, string HairStyle, int Skin, int Hair, HairCover Cover, float Height, float Width, IReadOnlyList<string> Pieces, int? Eyes = null)
{
    // records compare lists by reference; the key says when the figure has to be rebuilt
    public string Key { get; } = string.Join(',', Female, HairStyle, Skin, Hair, Cover, Height, Width, string.Join(';', Pieces), Eyes);

    /// <summary>The piece in the hat slot, or null.</summary>
    public string? Hat { get; init; }

    /// <summary>The same person with a helmet on: without the hat, which would stick out through it (#1973).</summary>
    public PersonStyle UnderHelmet() => Hat is null ? this
        : new PersonStyle(Female, HairStyle, Skin, Hair, Cover, Height, Width, [.. Pieces.Where(p => p != Hat)], Eyes);

    /// <summary>The same person in the seat of a cab: the bag is off, it would stand in the lap as a loose block.</summary>
    public PersonStyle WithoutBag() => Without(Bag);

    /// <summary>The same person on a saddle: a backpack stays, a shopping bag or shoulder bag is off.</summary>
    public PersonStyle WithoutHandBag() => Without(p => Bag(p) && !p.StartsWith("rugzak", StringComparison.Ordinal));

    private PersonStyle Without(Func<string, bool> off) => !Pieces.Any(off) ? this
        : new PersonStyle(Female, HairStyle, Skin, Hair, Cover, Height, Width, [.. Pieces.Where(p => !off(p))], Eyes) { Hat = Hat };

    private static bool Bag(string piece) => piece.StartsWith("rugzak", StringComparison.Ordinal) || piece.StartsWith("schoudertas", StringComparison.Ordinal)
        || piece.StartsWith("boodschappentas", StringComparison.Ordinal) || piece.StartsWith("tote", StringComparison.Ordinal);

    /// <summary>What the mesh depends on; skin and hair colour are per instance.</summary>
    public string MeshKey => $"{Female},{HairStyle},{Eyes},{string.Join(';', Pieces)}";

    /// <summary>The colour of "naturel" in the shader's palette of the wardrobe, where it has none.</summary>
    public const int NaturalHair = 0x3b2a1e;

    /// <summary>
    /// "naturel" is each character's own hair colour (TAMMO_APPEARANCE and ANITA_APPEARANCE of the JavaScript game),
    /// kept as a negative <see cref="Hair"/>: minus one minus the colour of the street palette.
    /// </summary>
    private const int TammoNatural = 2, TessaNatural = 8;

    public static PersonStyle From(WardrobeCatalog catalog, Hero hero, IReadOnlyDictionary<string, string> worn, Appearance? appearance)
    {
        var female = hero == Hero.Anita;
        var look = appearance ?? Appearance.Default(catalog, hero);
        var parts = worn.GetValueOrDefault(ClothingRules.Hair, catalog.Data.DefaultHair[hero.Id()]).Split('.');
        var style = parts[0];

        var pieces = new List<string>();
        foreach (var slot in catalog.Data.Slots)
            if (worn.GetValueOrDefault(slot) is { } piece && catalog.Parse(piece) is not null) pieces.Add(piece);
        // the face of the appearance, unless the wardrobe already puts something there
        if (worn.GetValueOrDefault("face") is null
            && catalog.Appearance.Fields.First(f => f.Id == "gezicht").Options.FirstOrDefault(o => o.Id == look["gezicht"])?.Piece is { } face)
            pieces.Add(face);

        var build = catalog.Appearance.Bodies.FirstOrDefault(b => b.Id == worn.GetValueOrDefault(ClothingRules.Body));
        var bs = build is null || build.Id == ClothingRules.NormalBody ? look["bouw"] switch { "smal" => 0.94, "breed" => 1.08, _ => 1.0 } : build.Bs;
        var skin = catalog.Appearance.Fields.First(f => f.Id == "huid").Options.ToList().FindIndex(o => o.Id == look["huid"]);
        var hairColour = parts.Length > 1 ? parts[1] : "naturel";
        var hairIndex = hairColour == "naturel" ? -1 - (female ? TessaNatural : TammoNatural)
            : Math.Max(0, catalog.Appearance.HairColors.ToList().FindIndex(c => c.Id == hairColour));

        return new PersonStyle(female, style, Math.Max(0, skin), hairIndex,
            // a bald head and a shaved woman's head lose the hair from the mesh; a man's buzz cut is tinted
            style == "buzz" && !female ? HairCover.Buzz : HairCover.Full,
            (float)(look.HeightScale * (build?.Hs ?? 1)), (float)bs, pieces,
            catalog.Appearance.Fields.First(f => f.Id == "ogen").Options.FirstOrDefault(o => o.Id == look["ogen"])?.Hex)
            { Hat = worn.GetValueOrDefault("hat") };
    }

    /// <summary>What a player of this simulation looks like now, with a story costume or club kit over the own clothes.</summary>
    public static PersonStyle Of(WardrobeSystem wardrobe, Gde.Core.PlayerId player) =>
        Of(wardrobe, player, wardrobe.HeroOf(player));

    /// <summary>Tammo or Tessa of this player, whichever of the two is being played.</summary>
    public static PersonStyle Of(WardrobeSystem wardrobe, Gde.Core.PlayerId player, Hero hero) =>
        From(wardrobe.Catalog, hero, wardrobe.WornBy(player, hero), wardrobe.AppearanceOf(player, hero));
}

public enum HairCover : byte { Full, Bald, Buzz }
