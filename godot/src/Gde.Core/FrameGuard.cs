using System.Text.RegularExpressions;

namespace Gde.Core;

/// <summary>
/// One failing system must not stop the rest of the game (framesafe.js): failures are counted per system, the first one
/// is reported, and a system that fails on <see cref="EscalateAfter"/> ticks in a row is reported once more.
/// </summary>
public sealed class FrameGuard
{
    /// <summary>Four seconds at thirty ticks a second: long enough to rule out a single hiccup.</summary>
    public const int EscalateAfter = 120;

    private sealed class Entry
    {
        public int Count, Streak;
        public long LastTick;
        public string Last = "";
        public bool Escalated;
    }

    private readonly Dictionary<string, Entry> _by = [];

    /// <summary>The first failure of a system.</summary>
    public Action<string, Exception>? First { get; set; }

    /// <summary>A system that keeps failing; told once per system.</summary>
    public Action<string>? Stopped { get; set; }

    public int Total { get; private set; }

    public void Fail(string system, Exception error, long tick)
    {
        Total++;
        if (!_by.TryGetValue(system, out var e)) _by[system] = e = new Entry();
        e.Count++;
        e.Last = error.Message;
        if (tick != e.LastTick) e.Streak = tick == e.LastTick + 1 ? e.Streak + 1 : 1;
        e.LastTick = tick;
        if (e.Count == 1) First?.Invoke(system, error);
        if (e.Streak < EscalateAfter || e.Escalated) return;
        e.Escalated = true;
        Stopped?.Invoke(system);
    }

    /// <summary>For the technical information: the systems that failed, worst first.</summary>
    public IEnumerable<(string System, int Count, string Last)> Snapshot() =>
        _by.OrderByDescending(e => e.Value.Count).Select(e => (e.Key, e.Value.Count, e.Value.Last));

    private static readonly Dictionary<string, string> Names = new()
    {
        ["story"] = "het verhaal", ["pedestrians"] = "de voetgangers", ["traffic"] = "het verkeer",
        ["transit"] = "het openbaar vervoer", ["police"] = "de politie", ["vehicles"] = "de voertuigen",
    };

    public static string StoppedText(string system) =>
        (Names.TryGetValue(system, out var what) ? $"Een onderdeel ({what}) is gestopt." : "Een onderdeel van het spel is gestopt.")
        + " Bewaar je spel in het pauzemenu en start het opnieuw.";
}

/// <summary>Known errors in plain Dutch: what went wrong and what the player can do (foutvertaling.js).</summary>
public static class FaultTexts
{
    private static readonly (Regex Pattern, string Text)[] Rules =
    [
        Rule("vulkan|opengl|d3d12|rendering.?device|context lost",
            "Het 3D-beeld is weggevallen. Werk je videodriver bij en start het spel opnieuw."),
        Rule("no space left|ENOSPC|not enough space|disk (is )?full",
            "De schijf zit vol. Maak ruimte vrij en probeer het opnieuw; je laatste bewaarstand blijft staan."),
        Rule("out of memory|OutOfMemory|ENOMEM|allocation failed",
            "Er is te weinig geheugen vrij. Sluit andere programma's, kies een lagere kwaliteit en start het spel opnieuw."),
        Rule(@"FileNotFound|DirectoryNotFound|\.gdt",
            "Een bestand van de wereld ontbreekt of is beschadigd. Installeer het spel opnieuw; je bewaarstanden blijven bewaard."),
        Rule("UnauthorizedAccess|access to the path .* is denied",
            "Het spel mag niet schrijven in zijn map. Controleer of een virusscanner de map blokkeert."),
        Rule("socket|connection (refused|reset)|timed out|no such host|HttpRequest",
            "De verbinding met het internet viel weg. Controleer je verbinding; het spel zelf werkt ook zonder internet."),
        Rule("JsonException|is an invalid start of a value|unexpected end of (the )?(data|json)",
            "Een bewaarstand of instellingenbestand is beschadigd. Kies een andere bewaarstand."),
    ];

    private static (Regex, string) Rule(string pattern, string text) => (new Regex(pattern, RegexOptions.IgnoreCase), text);

    /// <summary>Cause and next step, or null for an error nobody knows.</summary>
    public static string? Of(Exception error)
    {
        var text = $"{error.GetType().Name}: {error.Message}";
        foreach (var (pattern, plain) in Rules)
            if (pattern.IsMatch(text))
                return plain;
        return null;
    }
}
