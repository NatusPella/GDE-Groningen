using Gde.Core;

namespace Gde.Story;

/// <param name="Speakers">Per line: '1' is Tammo, '0' Tessa.</param>
public sealed record ReturnScene(string Id, int Phase, string Set, string Speakers)
{
    public TextKey Line(int i) => new($"return.{Id}.{i}");
    public TextKey Speaker(int i) => new(Speakers[i] == '1' ? "speaker.tammo" : "speaker.tessa");
}

/// <summary>
/// The short moment in the flat when a game is taken up again (game/js/terugkeer.js). Local to the player who
/// continues; never for a guest or in a running session.
/// </summary>
public static class ReturnScenes
{
    public const double Calm = 1.0, GiveUp = 25;

    public static readonly ReturnScene[] All =
    [
        new("f1-pan", 1, "keuken", "0101"),
        new("f1-badkamer", 1, "keuken", "1010"),
        new("f1-yoghurt", 1, "keuken", "0101"),
        new("f1-koffie", 1, "keuken", "1010"),
        new("f1-rooster", 1, "keuken", "0101"),
        new("f1-wekker", 1, "keuken", "1010"),
        new("f2-ontbijt", 2, "keuken", "1010"),
        new("f2-proeven", 2, "keuken", "0101"),
        new("f2-kruimel", 2, "keuken", "01010"),
        new("f2-dinsdag", 2, "keuken", "1010"),
        new("f2-eierbal", 2, "keuken", "1010"),
        new("f2-plan", 2, "keuken", "0101"),
        new("f3-bank", 3, "woonkamer", "01010"),
        new("f3-dansen", 3, "keuken", "0101"),
        new("f3-wang", 3, "keuken", "0101"),
        new("f3-lijstje", 3, "keuken", "01010"),
        new("f3-kopje", 3, "keuken", "0101"),
        new("f3-graden", 3, "woonkamer", "1010"),
        new("f4-stil", 4, "woonkamer", "0101"),
        new("f4-roerei", 4, "keuken", "1010"),
        new("f4-vijf", 4, "woonkamer", "01010"),
        new("f4-afwas", 4, "keuken", "0101"),
        new("f4-niks", 4, "woonkamer", "1010"),
        new("f4-krant", 4, "keuken", "0101"),
    ];

    /// <summary>The phase of the story so far; 0 before the first step is done.</summary>
    public static int Phase(Func<string, bool> done) =>
        done("M27") ? 4 : done("F3") ? 3 : done("M12") ? 2 : done("M00") ? 1 : 0;

    /// <summary>A scene of the phase, not the one seen last time.</summary>
    /// <param name="roll">0 to 1.</param>
    public static ReturnScene? Pick(int phase, string? last, double roll)
    {
        var fit = All.Where(s => s.Phase == phase && s.Id != last).ToArray();
        if (fit.Length == 0) fit = All.Where(s => s.Phase == phase).ToArray();
        return fit.Length == 0 ? null : fit[Math.Clamp((int)(roll * fit.Length), 0, fit.Length - 1)];
    }

    public static double Seconds(string line) => Math.Max(1.4, Math.Min(3, 0.7 + line.Length * 0.045));
}
