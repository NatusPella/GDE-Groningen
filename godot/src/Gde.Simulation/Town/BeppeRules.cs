namespace Gde.Town;

/// <summary>Closed until the first soup (N3), alive until the farewell in Oudwoude, a memory afterwards.</summary>
public enum BeppePhase { Closed, Alive, Memory }

/// <summary>What scene a visit plays.</summary>
public enum BeppeScene { First, Farewell, Visit }

/// <summary>Who plays, when and in what weather: what a note may talk about.</summary>
public readonly record struct BeppeMoment(string Act, string Who, double Hour, bool Rain, int Day, int Visit);

/// <summary>The pure rules of the Beppe arc (game/js/beppe_boog_rules.js and beppe_visit_rules.js).</summary>
public static class BeppeRules
{
    public const string Unlock = "N3", Death = "h16-oudwoude", Nudge1 = "M03", Nudge2 = "M06";
    public const int MostVisits = 4;
    public static readonly IReadOnlyList<string> ActOrder = ["kop", "romp", "staart", "zuid", "ontzet", "nazomer"];
    private static readonly string[] Acts = [.. ActOrder];

    public static BeppePhase Phase(Func<string, bool> done) =>
        done(Death) ? BeppePhase.Memory : done(Unlock) ? BeppePhase.Alive : BeppePhase.Closed;

    public static string TimeOfDay(double hour) => (((hour % 24) + 24) % 24) switch
    {
        >= 5 and < 11 => "ochtend",
        >= 11 and < 17 => "middag",
        >= 17 and < 22 => "avond",
        _ => "nacht",
    };

    /// <summary>The lines that fit: nothing ahead of the act, and conditions hold.</summary>
    public static List<BeppeLine> Fitting(IEnumerable<BeppeLine> lines, BeppeMoment now)
    {
        var reached = Math.Max(0, Array.IndexOf(Acts, now.Act));
        return lines.Where(l => (l.Act is null || Array.IndexOf(Acts, l.Act) is var a && a >= 0 && a <= reached)
            && (l.Who is null || l.Who == now.Who) && (l.Time is null || l.Time == TimeOfDay(now.Hour)) && (!l.Rain || now.Rain)).ToList();
    }

    /// <summary>The same line for the same day and visit; a line with a condition goes first, two visits out of three.</summary>
    public static string? Pick(IEnumerable<BeppeLine> lines, BeppeMoment now)
    {
        var ok = Fitting(lines, now);
        if (ok.Count == 0) return null;
        var tuned = ok.Where(l => l.Who is not null || l.Time is not null || l.Rain).ToList();
        var plain = ok.Except(tuned).ToList();
        var pool = tuned.Count > 0 && now.Visit % 3 != 2 ? tuned : plain.Count > 0 ? plain : tuned;
        return pool[(int)(Hash(now.Day * 131 + now.Visit * 7 + 1) % (uint)pool.Count)].Key;
    }

    private static uint Hash(int n)
    {
        unchecked
        {
            var h = (uint)n * 2654435761u ^ 0x9e3779b9u;
            h = (h ^ (h >> 15)) * 2246822519u;
            return h ^ (h >> 13);
        }
    }

    /// <summary>The script of a visit: the first one, the empty house, or a greeting, a note, sometimes a tip and a goodbye.</summary>
    public static Beat[] Script(BeppeDef texts, BeppeScene scene, BeppePhase phase, BeppeMoment now)
    {
        if (scene == BeppeScene.First) return texts.First;
        if (scene == BeppeScene.Farewell) return texts.Farewell;
        var beats = new List<Beat>();
        if (phase == BeppePhase.Memory)
        {
            if (Pick(texts.Memory, now) is { } memory) beats.Add(new Beat("", memory));
            return [.. beats];
        }
        var set = now.Visit % 2 != 0 ? (now.Who == "tessa" ? "askTammo" : "askTessa") : now.Visit >= 4 ? "often" : "second";
        var day = (uint)(now.Day * 31 + now.Visit * 17);
        if (texts.Greeting.TryGetValue(set, out var greetings) && greetings.Length > 0) beats.Add(new Beat("beppe", greetings[day % (uint)greetings.Length]));
        if (Pick(texts.Notes, now) is { } note) beats.Add(new Beat("beppe", note));
        if (now.Visit % 2 == 1 && Pick(texts.Tips, now with { Who = "", Visit = now.Visit + 1, Rain = false }) is { } tip) beats.Add(new Beat("beppe", tip));
        if (texts.Goodbye.Length > 0) beats.Add(new Beat("beppe", texts.Goodbye[(day >> 2) % (uint)texts.Goodbye.Length]));
        return [.. beats];
    }
}
