using Gde.Environment;
using Gde.Wardrobe;

namespace Gde.Game.Characters;

/// <summary>
/// Clothes that show what somebody does (#1721, game/js/outfitrol.js): the sets "agent", "supporter", "brandweer",
/// "ambulance", "horeca" and the other trades of the wardrobe on a passer-by. Deterministic from role and seed, so
/// host and guest dress the same figure. No engine calls.
/// </summary>
public static class RoleOutfits
{
    public const string Supporter = "supporter", Fire = "brandweer", Ambulance = "ambulance", Catering = "horeca";

    // the Euroborg (fansjaal.js EUROBORG) and the kick off of a home match
    private const double StadiumX = 1804.3, StadiumY = 1458.1, KickOff = 18;

    private static readonly string[] ManHair = ["short", "buzz", "quiff", "undercut", "curly", "wavy"],
        WomanHair = ["long", "ponytail", "bob", "bun", "wavy", "braid"];

    public static PersonStyle For(WardrobeCatalog catalog, string role, int seed)
    {
        // the same bit as CharacterLook.From: a passer-by keeps their sex when they change clothes
        var female = Hash(seed, 1) < 0.5;
        var hero = female ? Hero.Anita : Hero.Tammo;
        var worn = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var piece in (catalog.Set(role) ?? throw new ArgumentException($"unknown role {role}", nameof(role))).Pieces)
            // not every supporter has a hat and a flag with them
            if (catalog.SlotOf(piece) is { } slot && !(role == Supporter && (slot == "hat" && Hash(seed, 61) < 0.5 || Carried(piece) && Hash(seed, 62) < 0.8)))
                worn[slot] = piece;
        var pieces = ClothingRules.EnsureDressed(catalog, worn, hero);
        var hair = female ? WomanHair : ManHair;
        var skins = catalog.Appearance.Fields.First(f => f.Id == "huid").Options.Count();
        return new PersonStyle(female, hair[(int)(Hash(seed, 24) * hair.Length)], (int)(Hash(seed, 25) * skins),
            // the first six colours of the catalogue are the natural ones
            1 + (int)(Hash(seed, 20) * 5), HairCover.Full, (float)(0.95 + 0.1 * Hash(seed, 22)), (float)(0.94 + 0.14 * Hash(seed, 41)),
            [.. catalog.Data.Slots.Where(pieces.ContainsKey).Select(s => pieces[s])]);
    }

    private static readonly string[] Coats = ["mosterd", "marine", "rood", "bos"];

    /// <summary>
    /// A passer-by who came out in a raincoat. Few variants on purpose: everybody with the same look shares one mesh.
    /// </summary>
    public static PersonStyle Rainwear(int seed)
    {
        var female = Hash(seed, 1) < 0.5;
        var hair = female ? (Hash(seed, 24) < 0.5 ? "ponytail" : "bob") : (Hash(seed, 24) < 0.5 ? "short" : "quiff");
        return new PersonStyle(female, hair, (int)(Hash(seed, 25) * 5), 1 + (int)(Hash(seed, 20) * 5), HairCover.Full,
            (float)(0.95 + 0.1 * Hash(seed, 22)), (float)(0.94 + 0.14 * Hash(seed, 41)),
            [$"regenjas.{Coats[(int)(Hash(seed, 63) * Coats.Length)]}", female ? "jeans.antraciet" : "jeans.jeans", "laarzen.donkerbruin"]);
    }

    private static bool Carried(string piece) => piece.StartsWith("clubvlag", StringComparison.Ordinal);

    /// <summary>
    /// The share of passers-by in the shirt of the city club: only on a home match day, around the stadium, in
    /// little groups (outfitrol.js wedstrijddagAandeel, arenacrowd.js occasionFor).
    /// </summary>
    public static double SupporterShare(int day, double hour, double x, double y)
    {
        // every other Saturday is at home; day 2 is the first
        if (Calendar.WeekdayOf(day) != 6 || (day - 2) / 7 % 2 != 0 || hour < KickOff - 4 || hour >= KickOff + 3.25) return 0;
        var fill = hour < KickOff ? 0.9 * Smooth(KickOff - 3.2, KickOff - 0.2, hour)
            : hour < KickOff + 1.75 ? 0.9 : 0.9 * (1 - Smooth(KickOff + 1.75, KickOff + 3.25, hour));
        if (!(fill > 0.05)) return 0;
        var distance = Math.Sqrt((x - StadiumX) * (x - StadiumX) + (y - StadiumY) * (y - StadiumY));
        if (distance > 700) return 0;
        var near = distance < 150 ? 1 : 1 - (distance - 150) / 550;
        var group = Cell((int)Math.Floor(x / 35), (int)Math.Floor(y / 35)) < 0.4 ? 1 : 0.08;
        return Math.Min(1, fill * near * group);
    }

    /// <summary>Whether this passer-by is one of them: a share s adds s supporters to every ordinary walker (clothing.js pedRole).</summary>
    public static bool IsSupporter(int seed, double share) => share > 0 && Hash(seed, 311) < share / (1 + share);

    private static double Smooth(double from, double to, double x)
    {
        var t = Math.Clamp((x - from) / (to - from), 0, 1);
        return t * t * (3 - 2 * t);
    }

    // arenacrowd.js hash01 with seed y and k 77: the same groups as the JavaScript game
    private static double Cell(int x, int y)
    {
        unchecked
        {
            var h = (x + (int)0x9e3779b9) * (int)0x85ebca6b ^ (y + 0x7f4a7c15) * (int)0xc2b2ae35 ^ (77 + 0x165667b1) * 0x27d4eb2f;
            h ^= (int)((uint)h >> 15);
            h *= 0x2c1b3c6d;
            h ^= (int)((uint)h >> 12);
            h *= 0x297a2d39;
            h ^= (int)((uint)h >> 15);
            return (uint)h / 4294967296.0;
        }
    }

    private static double Hash(int seed, int k)
    {
        var x = Math.Sin(seed * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.Floor(x);
    }
}
