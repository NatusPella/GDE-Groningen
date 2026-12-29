using Gde.Core;
using Gde.Economy;

namespace Gde.Game.Business;

/// <summary>
/// The service card of bus, taxi and train at Noorderspoor (game/js/vervoer.js): how the work goes and what each rank
/// means. Per player.
/// </summary>
public sealed class ServiceCardPages(CareerSystem career, Func<TextKey, string> texts) : Pages(texts)
{
    public static readonly string[] Trades = ["bus", "taxi", "trein"];
    private const int Ranks = 6;

    public override string Title => T("vervoer.title");
    public override string Icon => "bus";
    public override IReadOnlyList<string> Tabs => [T("vervoer.title")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Heading(T("vervoer.guide"));
        for (var i = 0; i < 5; i++) sheet.Line(T("vervoer.core." + i));
        var level = Math.Clamp(Trades.Max(t => career.Level(Me, t)), 1, Ranks);
        sheet.Heading(T("vervoer.role." + level));
        if (level < Ranks) sheet.Line(T("vervoer.role." + (level + 1)));
        return sheet;
    }

    /// <summary>The talk of a new rank; who never played the start of this story first hears how it came about.</summary>
    public static IEnumerable<string> Talk(string trade, int level, bool sawStart, Func<TextKey, string> texts)
    {
        foreach (var prefix in new[] { sawStart || level != 2 ? null : $"vervoer.back.{trade}.", $"vervoer.moment.{trade}.{level}." })
        {
            if (prefix is null) continue;
            for (var i = 0; ; i++)
            {
                var key = prefix + i;
                var line = texts(new TextKey(key));
                if (line == key) break;
                yield return line;
            }
        }
    }
}
