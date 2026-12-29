using Gde.Football;
using Godot;

namespace Gde.Game.Menu;

/// <summary>
/// The crest of a club (game/js/voetbalwapen.js): a shield in the club colours with its pattern and one of eight
/// signs, each with a shape of its own so clubs also differ without colour. No two clubs of a division look alike.
/// </summary>
public sealed partial class ClubCrest : Control
{
    private static readonly Vector2[][] Signs =
    [
        Around(8, 14, 14), Around(10, 16, 7), // ring, star
        [new(44, 26), new(56, 26), new(56, 38), new(68, 38), new(68, 50), new(56, 50), new(56, 60), new(44, 60), new(44, 50), new(32, 50), new(32, 38), new(44, 38)],
        [new(36, 58), new(36, 34), new(42, 34), new(42, 38), new(47, 38), new(47, 32), new(53, 32), new(53, 36), new(58, 36), new(58, 34), new(64, 34), new(64, 58)],
        [new(30, 44), new(40, 37), new(50, 44), new(60, 51), new(70, 44), new(70, 56), new(60, 63), new(50, 56), new(40, 49), new(30, 56)],
        [new(30, 52), new(62, 26), new(70, 34), new(38, 60)],
        [new(50, 24), new(67, 43), new(50, 60), new(33, 43)],
        [new(32, 56), new(32, 42), new(50, 24), new(68, 42), new(68, 56), new(50, 42)],
    ];

    private static readonly Vector2[] Shield = [new(8, 6), new(92, 6), new(92, 58), new(84, 84), new(68, 100), new(50, 112), new(32, 100), new(16, 84), new(8, 58)];

    private readonly Club _club;
    private readonly int _sign;

    public ClubCrest(Club club, IEnumerable<Club> mates, float height = 92)
    {
        (_club, _sign) = (club, SignOf(club, mates));
        CustomMinimumSize = new Vector2(height * 100 / 115, height);
        MouseFilter = MouseFilterEnum.Ignore;
    }

    private static Vector2[] Around(int points, float outer, float inner)
    {
        var shape = new Vector2[points];
        for (var i = 0; i < points; i++)
        {
            var a = i * Mathf.Tau / points - Mathf.Pi / 2;
            shape[i] = new Vector2(50, 42) + new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * (i % 2 == 0 ? outer : inner);
        }
        return shape;
    }

    private static uint Seed(string id)
    {
        var hash = 2166136261u;
        foreach (var c in id) hash = unchecked((hash ^ c) * 16777619u);
        return hash;
    }

    private static string Looks(Club c, int sign) => $"{c.Shirt}|{c.Accent}|{c.Pattern}|{sign}";

    private static int SignOf(Club club, IEnumerable<Club> mates)
    {
        var taken = new HashSet<string>();
        foreach (var mate in mates.OrderBy(m => m.Id, StringComparer.Ordinal))
        {
            var sign = (int)(Seed(mate.Id) % (uint)Signs.Length);
            for (var i = 0; i < Signs.Length && taken.Contains(Looks(mate, sign)); i++) sign = (sign + 1) % Signs.Length;
            if (mate.Id == club.Id) return sign;
            taken.Add(Looks(mate, sign));
        }
        return (int)(Seed(club.Id) % (uint)Signs.Length);
    }

    private static Color Rgb(int value) => new((uint)value << 8 | 0xff);

    public override void _Draw()
    {
        var scale = Size.Y / 115;
        DrawSetTransform(new Vector2((Size.X - 100 * scale) / 2, 0), 0, new Vector2(scale, scale));
        DrawColoredPolygon(Shield, Rgb(_club.Shirt));
        foreach (var (x, width) in _club.Pattern switch
        {
            "brede-streep" => new (float, float)[] { (36, 28) },
            "helften" => [(50, 42)],
            "smalle-streep" => [(22, 10), (45, 10), (68, 10)],
            _ => [],
        })
            foreach (var part in Geometry2D.IntersectPolygons(Shield, new Vector2[] { new(x, 0), new(x + width, 0), new(x + width, 120), new(x, 120) }))
                DrawColoredPolygon(part, Rgb(_club.Accent));
        DrawPolyline([.. Shield, Shield[0]], Colors.White, 4, true);
        var sign = Signs[_sign];
        DrawColoredPolygon(sign, Colors.White);
        DrawPolyline([.. sign, sign[0]], new Color(0, 0, 0, 0.7f), 2, true);
    }
}
