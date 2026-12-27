using Gde.Wardrobe;

namespace Gde.Game.Characters;

/// <summary>
/// How one character is dressed: the worn pieces ("item.colour", drawn from <see cref="FigurePack"/>), the hair and the
/// body. Built from the wardrobe, so every screen that knows the outfit and appearance shows the same person.
/// </summary>
public sealed record PersonStyle(bool Female, string HairStyle, int Skin, int Hair, HairCover Cover, float Height, float Width, IReadOnlyList<string> Pieces)
{
    // records compare lists by reference; the key says when the figure has to be rebuilt
    public string Key { get; } = string.Join(',', Female, HairStyle, Skin, Hair, Cover, Height, Width, string.Join(';', Pieces));

    /// <summary>What the mesh depends on; skin and hair colour are per instance.</summary>
    public string MeshKey => $"{Female},{HairStyle},{string.Join(';', Pieces)}";

    /// <summary>Hair colour of "naturel" per character; the wardrobe has no colour for it.</summary>
    public const int NaturalHair = 0x3b2a1e;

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
        var hairIndex = catalog.Appearance.HairColors.ToList().FindIndex(c => c.Id == (parts.Length > 1 ? parts[1] : ""));

        return new PersonStyle(female, style, Math.Max(0, skin), Math.Max(0, hairIndex),
            // a bald head and a shaved woman's head lose the hair from the mesh; a man's buzz cut is tinted
            style == "buzz" && !female ? HairCover.Buzz : HairCover.Full,
            (float)(look.HeightScale * (build?.Hs ?? 1)), (float)bs, pieces);
    }

    /// <summary>What a player of this simulation looks like now, with a story costume or club kit over the own clothes.</summary>
    public static PersonStyle Of(WardrobeSystem wardrobe, Gde.Core.PlayerId player) =>
        From(wardrobe.Catalog, wardrobe.HeroOf(player), wardrobe.EffectiveWorn(player), wardrobe.AppearanceOf(player));
}

public enum HairCover : byte { Full, Bald, Buzz }
