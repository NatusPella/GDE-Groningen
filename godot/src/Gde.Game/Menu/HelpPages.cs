using Gde.Core;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>Hulp (game/js/helpoverview.js): what a new player asks in the first hours.</summary>
public sealed class HelpPages(Func<TextKey, string> texts) : Pages(texts)
{
    /// <summary>Topic and how many lines it has in text/help.nl.json.</summary>
    public static readonly (string Id, int Lines)[] Topics =
    [
        ("doel", 2), ("kaart", 2), ("geld", 2), ("voertuigen", 2), ("mislukt", 2), ("vast", 1), ("samen", 2),
        ("opslaan", 1), ("toetsen", 1), ("geluid", 1),
    ];

    public override string Icon => "info";
    public override string Title => T("help.title");
    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        foreach (var (id, lines) in Topics)
        {
            sheet.Heading(T($"help.{id}.title"));
            for (var i = 1; i <= lines; i++) sheet.Line(T($"help.{id}.{i}"));
        }
        return sheet;
    }
}
