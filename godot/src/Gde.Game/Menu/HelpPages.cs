using Gde.Core;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>
/// Hulp (game/js/helpoverview.js): what a new player asks in the first hours, and as extra tabs what the game hands
/// in: every key, the error report and the controller test.
/// </summary>
public class HelpPages(Func<TextKey, string> texts) : Pages(texts)
{
    /// <summary>Topic and how many lines it has in text/help.nl.json.</summary>
    public static readonly (string Id, int Lines)[] Topics =
    [
        ("doel", 2), ("mensen", 3), ("politie", 4), ("kaart", 2), ("geld", 2), ("voertuigen", 2), ("mislukt", 2), ("vast", 1), ("samen", 2),
        ("opslaan", 1), ("toetsen", 1), ("geluid", 1),
    ];

    /// <summary>Everything that rings, glows or draws on the maps (game/js/mapsignals.js), explained in text/help.nl.json.</summary>
    public static readonly string[] Signals = ["streek", "uitkijk", "route", "wanted", "achtervolging", "brug", "perceelrand", "partner"];

    /// <summary>Every situation with its keys.</summary>
    public Func<List<(string Title, List<(string Name, string Sign)> Actions)>>? Keys { get; set; }
    /// <summary>The cleaned up lines of the error file.</summary>
    public Func<IReadOnlyList<string>>? Errors { get; set; }
    /// <summary>Puts text on the clipboard.</summary>
    public Action<string>? Copy { get; set; }
    /// <summary>What the connected controller reports now.</summary>
    public Func<IReadOnlyList<string>>? Pad { get; set; }

    private bool _copied;

    public override string Icon => "info";
    public override string Title => T("help.title");

    private List<string> Ids()
    {
        var ids = new List<string> { "help", "signals" };
        if (Keys is not null) ids.Add("keys");
        if (Errors is not null) ids.Add("errors");
        if (Pad is not null) ids.Add("pad");
        return ids;
    }

    public override IReadOnlyList<string> Tabs => Ids() is { Count: > 1 } ids ? [.. ids.Select(id => T($"help.tab.{id}"))] : [];

    public override void Opened() => _copied = false;

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var ids = Ids();
        switch (ids[Math.Clamp(tab, 0, ids.Count - 1)])
        {
            case "signals":
                foreach (var id in Signals)
                {
                    sheet.Heading(T($"help.signal.{id}.title"));
                    sheet.Line(T($"help.signal.{id}"));
                }
                break;
            case "keys":
                foreach (var (title, actions) in Keys!())
                {
                    sheet.Heading(title);
                    foreach (var (name, sign) in actions) sheet.Line($"{sign}  ·  {name}");
                }
                break;
            case "errors":
                var lines = Errors!();
                if (lines.Count == 0) sheet.Line(T("help.errors.none"));
                else
                {
                    sheet.Line(T(_copied ? "help.errors.copied" : "help.errors.intro"),
                        new Choice(T("help.errors.copy"), Enabled: Copy is not null, Local: () =>
                        {
                            Copy?.Invoke(string.Join('\n', lines));
                            _copied = true;
                        }));
                    foreach (var line in lines) sheet.Line(line);
                }
                break;
            case "pad":
                sheet.Line(T("help.pad.intro"), new Choice(T("help.pad.refresh"), Local: () => { }));
                foreach (var line in Pad!()) sheet.Line(line);
                break;
            default:
                foreach (var (id, count) in Topics)
                {
                    sheet.Heading(T($"help.{id}.title"));
                    for (var i = 1; i <= count; i++) sheet.Line(T($"help.{id}.{i}"));
                }
                break;
        }
        return sheet;
    }
}
