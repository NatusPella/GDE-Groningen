using Gde.World;

namespace Gde.Ui;

/// <summary>A key and what it does, for a little cap with one word.</summary>
public readonly record struct KeyHint(string Keys, string Word);

/// <summary>
/// The words and numbers of the picture-first HUD (ADR 0096, hudgoal.js): few words, the distance apart, a key as
/// a cap. Works on the texts the game already expanded for the device of the player.
/// </summary>
public static class HudText
{
    // the same gear tops as the engine sound of the JavaScript game (hud_panel.js, fallbackEngine)
    private static readonly double[] GearTops = [0.15, 0.3, 0.48, 0.7, 1.05];

    /// <summary>The gear (1 to 5, 0 is reverse) and the share of the rev arc, from the speed alone.</summary>
    public static (int Gear, double Revs) Engine(double speed, double topSpeed)
    {
        if (speed < -0.2) return (0, (1500 + Math.Min(1, -speed / 6) * 2500) / RevsFull);
        var share = Math.Abs(speed) / (topSpeed > 0 ? topSpeed : 30);
        var gear = 0;
        while (gear < GearTops.Length - 1 && share > GearTops[gear]) gear++;
        var revs = Math.Max(900, RedLine * 0.93 * share / GearTops[gear]);
        return (gear + 1, Math.Min(1, revs / RevsFull));
    }

    // the arc ends a little past the red line, which sits at 85%
    private const double RedLine = 7000, RevsFull = RedLine / 0.85;

    /// <summary>
    /// The next corner of the route: how far it is and which way (-1 left, 1 right). Null when the road ahead
    /// runs on for more than <paramref name="within"/> metres.
    /// </summary>
    public static (double Metres, int Way)? NextTurn(IReadOnlyList<Point> route, int segment, Point at, double within = 600)
    {
        var run = 0.0;
        var from = at;
        for (var i = segment + 1; i + 1 < route.Count && run <= within; i++)
        {
            var (a, b) = (route[i], route[i + 1]);
            run += Math.Sqrt((a.X - from.X) * (a.X - from.X) + (a.Y - from.Y) * (a.Y - from.Y));
            // a corner is a clear change of heading over the piece before and after this point
            var before = route[i - 1];
            var turn = Math.Atan2(b.Y - a.Y, b.X - a.X) - Math.Atan2(a.Y - before.Y, a.X - before.X);
            turn = Math.IEEERemainder(turn, 2 * Math.PI);
            // world y runs south, so a positive change is to the right
            if (Math.Abs(turn) > 0.7 && run > 10) return (run, turn > 0 ? 1 : -1);
            from = a;
        }
        return null;
    }

    /// <summary>More stages than this is no row of dots any more (hudgoal.js MAX_DOTS).</summary>
    public const int MaxDots = 12;
    /// <summary>Closer than this the goal bar shows no distance and no arrow.</summary>
    public const double NoWay = 12;

    /// <summary>The first hints of a help line "keys word · keys word · ...".</summary>
    public static List<KeyHint> Hints(string help, int most = 3)
    {
        var hints = new List<KeyHint>(most);
        foreach (var part in help.Split(" · ", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (hints.Count == most) break;
            var space = part.LastIndexOf(' ');
            hints.Add(space < 0 ? new("", part) : new(part[..space], part[(space + 1)..]));
        }
        return hints;
    }

    /// <summary>"E: instappen" (several split by three spaces) to a cap and its words.</summary>
    public static List<KeyHint> Prompts(string prompt)
    {
        var hints = new List<KeyHint>(2);
        foreach (var part in prompt.Split("   ", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var colon = part.IndexOf(": ", StringComparison.Ordinal);
            hints.Add(colon is > 0 and <= 12 ? new(part[..colon], part[(colon + 2)..]) : new("", part));
        }
        return hints;
    }

    /// <summary>The goal the game pushed, without the line with the distance: the bar shows that itself.</summary>
    public static string[] GoalLines(string goal)
    {
        var lines = goal.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        if (lines.Length > 0 && IsDistance(lines[^1])) lines = lines[..^1];
        return lines;
    }

    private static bool IsDistance(string line) =>
        line.EndsWith(" m", StringComparison.Ordinal) && line.Length > 2 && line.AsSpan(0, line.Length - 2).IndexOfAnyExceptInRange('0', '9') < 0;

    /// <summary>Blocks of health or stock (dsvisual.js): anything above zero shows at least one.</summary>
    public static int Blocks(double fraction, int total = 5)
    {
        var f = Math.Clamp(fraction, 0, 1);
        return f > 0 ? Math.Max(1, (int)Math.Round(f * total, MidpointRounding.AwayFromZero)) : 0;
    }

    /// <summary>The direction arrow in whole steps of 15 degrees, so it is rarely redrawn (hudgoal.js goalBearing).</summary>
    public static int ArrowDegrees(double radians)
    {
        var step = (int)Math.Round(radians * 180 / Math.PI / 15) * 15;
        return (step % 360 + 360) % 360;
    }

    /// <summary>Dots of a mission: how many stages are done, or nothing when the row says nothing.</summary>
    public static (int Done, int Total) Dots(int stage, int stages) =>
        stages is > 1 and <= MaxDots && stage >= 0 && stage < stages ? (stage, stages) : (0, 0);
}
