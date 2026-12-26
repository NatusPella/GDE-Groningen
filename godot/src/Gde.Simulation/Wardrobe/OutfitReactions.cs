using Gde.Core;

namespace Gde.Wardrobe;

/// <summary>What the street and the police see in what someone wears. Pure rules; a roll is 0..1.</summary>
public sealed class OutfitReactions(WardrobeCatalog catalog)
{
    private const double GreetShare = 0.55;
    private static readonly string[] CoverSlots = ["top", "outer"];

    private bool WearsAll(IReadOnlyDictionary<string, string> worn, ClothingSet set) =>
        set.Pieces.All(p => catalog.SlotOf(p) is { } slot && worn.GetValueOrDefault(slot) == p);

    /// <summary>"set.corps" or "look.werkpak" when a whole set or look is worn, otherwise null.</summary>
    public string? Key(IReadOnlyDictionary<string, string> worn, string? hero = null)
    {
        foreach (var s in catalog.Data.Sets)
            if ((hero is null || s.Char == hero) && WearsAll(worn, s)) return "set." + s.Key;
        foreach (var l in catalog.Data.Looks)
            if (WearsAll(worn, l)) return "look." + l.Id;
        return null;
    }

    public TextKey? Line(IReadOnlyDictionary<string, string> worn, double roll, string? hero = null)
    {
        if (Key(worn, hero) is not { } key || !catalog.Places.OutfitLineCounts.TryGetValue(key.StartsWith("set.") ? "set:" + key[4..] : "look:" + key[5..], out var count))
            return null;
        return new TextKey($"wardrobe.line.{key}.{(int)(Math.Clamp(roll, 0, 0.999999) * count)}");
    }

    public bool Speaks(double roll) => roll < GreetShare;

    /// <summary>Chance that someone stares instead of greeting.</summary>
    public double Stare(IReadOnlyDictionary<string, string> worn, double hour, string? hero = null) => Key(worn, hero) switch
    {
        "look.agent" => 0.5,
        "set.incognito" when hour >= 21 || hour < 5 => 0.4,
        _ => 0,
    };

    public int PiecesInStyle(IReadOnlyDictionary<string, string> worn, string district)
    {
        if (!catalog.Places.DistrictProfiles.TryGetValue(district, out var profile)) return 0;
        var n = 0;
        foreach (var (slot, piece) in worn)
            if (slot is not ("hair" or "body") && catalog.Item(piece.Split('.')[0]) is { } item && item.Profiles.Contains(profile)) n++;
        return n;
    }

    public TextKey? Compliment(IReadOnlyDictionary<string, string> worn, string district, double roll)
    {
        if (PiecesInStyle(worn, district) < catalog.Places.MatchingPieces || roll >= catalog.Places.ComplimentChance) return null;
        return new TextKey("wardrobe.compliment." + catalog.Places.DistrictProfiles[district]);
    }

    /// <summary>Stars a change of clothes takes away: only another top or coat, or a newly completed set, counts.</summary>
    public int DisguiseStars(IReadOnlyDictionary<string, string>? before, IReadOnlyDictionary<string, string> after, string? hero = null, int stealth = 0)
    {
        bool Whole(IReadOnlyDictionary<string, string>? w) => w is not null &&
            (catalog.Data.Sets.Any(s => (hero is null || s.Char == hero) && WearsAll(w, s)) || catalog.Data.Looks.Any(l => WearsAll(w, l)));
        var changed = CoverSlots.Any(s => before?.GetValueOrDefault(s) != after.GetValueOrDefault(s)) || (Whole(after) && !Whole(before));
        return !changed ? 0 : stealth > 0 ? stealth : 1;
    }
}
