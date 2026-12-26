namespace Gde.Wardrobe;

/// <summary>What a match kit is built from. Unknown values fall back as in the JavaScript game.</summary>
public sealed record KitSpec(
    string? Color = null, string? Color2 = null, string? Pattern = null, string? Level = null, string Role = "veld", string Variant = "thuis",
    string Mode = "wedstrijd", bool Long = false, bool Captain = false, int Number = 0, string? Name = null, string ClubId = "",
    string? Sponsor = null, string? Shorts = null, string? KeeperColor = null);

/// <summary>Sponsor is -1 for none, otherwise an index into the invented sponsor list (or the given name).</summary>
public sealed record KitSponsor(string? Name, int Index, int Color, string Size);

public sealed record Kit(Dictionary<string, string> Worn, string Level, string Role, string Variant, string Mode, int Number, string NumberStyle, bool NameBar, KitSponsor? Sponsor);

public sealed class FootballKit(WardrobeCatalog catalog)
{
    private KitLevel Level(string? id) => Array.Find(catalog.Kit.Levels, l => l.Id == id) ?? Array.Find(catalog.Kit.Levels, l => l.Id == "amateur")!;

    public string LevelOfDivision(string division) => catalog.Kit.Divisions.GetValueOrDefault(division, "amateur");

    public string LevelPattern(string pattern, string level)
    {
        var l = Level(level);
        return l.Patterns.Contains(pattern) ? pattern : l.Patterns[0];
    }

    private string Pair(string color) => catalog.Kit.Pair.GetValueOrDefault(color, "wit");
    private bool KitColor(string? color) => color is not null && catalog.Kit.Colors.Contains(color);

    private string Shirt(string pattern, bool longSleeve)
    {
        var key = catalog.Kit.Patterns.FirstOrDefault(p => p.Value == pattern).Key ?? "effen";
        return $"voetbalshirt{(longSleeve ? "_lang" : "")}_{key}";
    }

    public KitSponsor? SponsorFor(string level, string clubId, string? sponsor = null)
    {
        var l = Level(level);
        if (l.Sponsor == "geen") return null;
        var h = JsRandom.Hash("sponsor|" + clubId);
        var colors = catalog.Kit.SponsorColors;
        var count = (uint)catalog.Kit.Sponsors.Length;
        if (l.Sponsor == "lokaal")
        {
            if (l.SponsorShare < 1 && h % 100 / 100.0 >= l.SponsorShare) return null;
            var local = (int)((h >> 8) % count);
            return new KitSponsor(null, local, colors[JsRandom.Hash(catalog.Kit.Sponsors[local]) % (uint)colors.Length], "klein");
        }
        var index = sponsor is null ? (int)(h % count) : -1;
        var name = sponsor ?? catalog.Kit.Sponsors[index];
        return new KitSponsor(sponsor, index, colors[JsRandom.Hash(name) % (uint)colors.Length], l.Sponsor == "groot" ? "groot" : "normaal");
    }

    public Kit Build(KitSpec spec)
    {
        var l = Level(spec.Level);
        var mode = spec.Mode;
        var keeper = spec.Role == "keeper";
        var variant = spec.Variant == "derde" && !l.Third ? "uit" : spec.Variant;
        var basis = KitColor(spec.Color) ? spec.Color! : "grijs";
        var shorts = KitColor(spec.Shorts) ? spec.Shorts! : KitColor(spec.Color2) ? spec.Color2! : Pair(basis);
        var worn = new Dictionary<string, string>(StringComparer.Ordinal);
        var shirt = basis;
        var pattern = LevelPattern(spec.Pattern ?? "effen", l.Id);
        var street = l.Id == "straat";
        if (street) (shirt, pattern) = ("grijs", "effen");
        if (variant == "uit") (shirt, pattern) = (Pair(basis), "effen");
        if (variant == "derde") (shirt, pattern) = (basis == "zwart" ? "wit" : "zwart", "kruis");
        if (mode is "training" or "intro") pattern = "effen";
        if (keeper)
        {
            shirt = spec.KeeperColor is { } k && catalog.Kit.KeeperColors.Contains(k) ? k : "geel";
            worn["top"] = "keepersshirt." + shirt;
            pattern = "effen";
        }
        else worn["top"] = $"{Shirt(pattern, spec.Long)}.{shirt}";
        var bottom = street ? "antraciet" : keeper ? (shirt == "zwart" ? "antraciet" : "zwart") : variant == "uit" ? basis : shorts;
        worn["bottom"] = "voetbalbroekje." + bottom;
        var socks = street ? "grijs" : keeper ? shirt : variant == "uit" ? basis : pattern == "effen" && l.Id == "amateur" ? shirt : shorts;
        worn["legs"] = "voetbalsokken." + (KitColor(socks) ? socks : "wit");
        if (l.Guards && mode != "intro") worn["guard"] = "scheenbeschermers.zwart";
        worn["shoes"] = $"{l.Shoe[0]}.{l.Shoe[1]}";
        if (keeper && l.Keeper && mode != "intro") worn["hands"] = "keepershandschoenen.geel";
        if (spec.Captain && l.Band && !keeper && mode == "wedstrijd") worn["wrist"] = "aanvoerdersband." + (shirt == "geel" ? "oranje" : "geel");
        if (mode == "training")
        {
            string[] bibs = ["oranje", "geel", "mint", "knalroze"];
            worn["outer"] = "opwarmhesje." + bibs.First(c => c != shirt);
            worn.Remove("guard");
        }
        if (mode == "intro")
        {
            worn["outer"] = "trainingsjack." + basis;
            worn["top"] = $"{Shirt("effen", false)}.{Pair(basis)}";
            worn["bottom"] = "trainingsbroek." + (basis == "antraciet" ? "zwart" : "antraciet");
            worn.Remove("legs");
            worn.Remove("guard");
            worn["shoes"] = "noppen_basis.zwart";
        }
        var numbered = l.Number != "geen" && mode == "wedstrijd";
        return new Kit(worn, l.Id, keeper ? "keeper" : "veld", variant, mode,
            numbered ? Math.Clamp(spec.Number == 0 ? 1 : spec.Number, 1, 99) : 0, l.Number, numbered && l.Name && !string.IsNullOrEmpty(spec.Name),
            mode == "wedstrijd" && !keeper ? SponsorFor(l.Id, spec.ClubId, spec.Sponsor) : null);
    }

    internal Kit Npc(string seed, NpcContext context, ref JsRandom r)
    {
        var color = KitColor(context.Color) ? context.Color! : catalog.Kit.Colors[r.Below(catalog.Kit.Colors.Length)];
        var l = Level(context.Level);
        var pattern = context.Pattern is { } p ? LevelPattern(p, l.Id) : l.Patterns[r.Below(l.Patterns.Length)];
        return Build(new KitSpec(Color: color, Pattern: pattern, Level: l.Id, Role: context.Keeper ? "keeper" : "veld", Variant: context.Variant ?? "thuis",
            Mode: context.Mode ?? "wedstrijd", Number: context.Number != 0 ? context.Number : 1 + (int)(JsRandom.Hash("nr|" + seed) % 30),
            ClubId: context.ClubId ?? "", Long: context.Long));
    }
}
