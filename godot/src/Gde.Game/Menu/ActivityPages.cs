using Gde.Activities;
using Gde.Atlas;
using Gde.Core;
using Gde.Game.Activities;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>Spelen, Alles: every activity with what to do, the own best and where it starts.</summary>
public sealed class ActivityPages(ActivitySystem activities, Func<TextKey, string> texts, Action marked) : Pages(texts)
{
    private readonly List<ActivitySpot> _spots = ActivitySpots.All(activities.Data);

    public override string Title => T("ui.part.alles");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var done = "";
        foreach (var spot in _spots)
        {
            var def = spot.Definition;
            if (def.Id == done) continue;
            done = def.Id;
            var line = T(def.Title) + " · " + T(def.Goal);
            if (activities.Record(Me, def.Id) is { HasBest: true } record) line += " · " + F("menu.best", ActivityFormat.Score(def, record.Best));
            sheet.Line(line, new Choice(T("menu.mark"), new SetWaypoint(Me, spot.X, spot.Y), Local: marked));
        }
        return sheet;
    }
}
