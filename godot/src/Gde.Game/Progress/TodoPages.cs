using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Map;
using Gde.Game.Menu;
using Gde.Places;
using Gde.Progress;

namespace Gde.Game.Progress;

/// <summary>
/// "Wat kan ik doen" (game/js/todo.js): the next story step, what is close by and not done yet, the area you are in,
/// and every activity. Choosing something puts it on your own map.
/// </summary>
public sealed class TodoPages(GameSession session, Func<TextKey, string> texts, Action marked) : Pages(texts)
{
    private const int Shown = 8;
    private readonly ActivityPages _activities = new(session.Activities, texts, marked);

    public override string Title => T("progressui.todo.title");

    public override IReadOnlyList<string> Tabs => [];

    public override void Opened()
    {
        _activities.Me = Me;
        _activities.Opened();
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var at = session.Simulation.Find(Me)?.Position ?? default;

        sheet.Heading(T("progressui.todo.story"));
        if (session.Story.CurrentStep(Me) is { } step) sheet.Line(T(step.Title));
        else sheet.Line(T("story.ui.end"));

        Fields(sheet);
        Events(sheet, at);

        sheet.Heading(T("progressui.todo.near"));
        Func<double, double, bool>? revealed = session.Map.Fog(Me) is { } fog ? fog.IsRevealed : null;
        foreach (var task in Nearest(session, Me, at, Shown, revealed))
            sheet.Line(F("progressui.todo.task", Label(task), Distance(at, task.X, task.Y)),
                new Choice(T("menu.mark"), new SetWaypoint(Me, task.X, task.Y), Local: marked));

        if (session.PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, at.X, at.Y) is { } area && session.Exploration.TasksOf(area.Id) is { Count: > 0 } tasks)
            sheet.Line(F("progressui.areas.line", T(area.Name), session.Exploration.DoneIn(Me, area.Id), tasks.Count));

        sheet.Heading(T("progressui.todo.all"));
        var all = _activities.Build(0);
        foreach (var row in all.Rows) sheet.Line(row.Text, [.. row.Choices]);
        return sheet;
    }

    // the own land that asks for something (todoakker.js): ripe fields, a full shed and a contract running out
    private void Fields(Sheet sheet)
    {
        var farm = session.Economy.Farm;
        var tick = session.Simulation.TickCount;
        var rows = new List<(string Text, string? Parcel)>();
        foreach (var parcel in session.Economy.Property.ParcelsOf(Me).Prepend(session.Economy.Catalog.Farm.StartField.Id))
            if (farm.Phase(Me, parcel, tick) == Gde.Economy.FieldPhase.Ripe && farm.CropOn(Me, parcel) is { } crop)
                rows.Add((F("nudges.todo.ripe", Crop(crop)), parcel));
        if (farm.ShedKg(Me) > 0 && farm.ShedCrop(Me) is { } stored) rows.Add((F("nudges.todo.shed", farm.ShedKg(Me), Crop(stored)), null));
        foreach (var c in farm.Contracts(Me, tick))
        {
            var hours = (c.Deadline - tick) / Gde.Economy.EconomyMath.HourTicks + 1;
            if (hours <= 24 && c.Kg > c.Delivered) rows.Add((F("nudges.todo.contract", Crop(c.Crop), hours, c.Kg - c.Delivered), null));
        }
        if (rows.Count == 0) return;
        sheet.Heading(T("nudges.todo.land"));
        foreach (var (text, parcel) in rows)
        {
            var spot = parcel is null ? default : Array.Find(session.Holdings.Parcels, p => p.Id == parcel);
            if (spot.Id is null) sheet.Line(text);
            else sheet.Line(text, new Choice(T("menu.mark"), new SetWaypoint(Me, spot.X, spot.Y), Local: marked));
        }
    }

    private string Crop(string id) => T(session.Economy.Catalog.Farm.Crops.First(c => c.Id == id).Name);

    // what runs in the city right now, with the hours that are left (todotijd.js)
    private void Events(Sheet sheet, WorldPos at)
    {
        var events = session.Services.Catalog.Events;
        var headed = false;
        for (var i = 0; i < events.Count; i++)
        {
            if (!session.Services.Agenda.IsRunning(i)) continue;
            if (!headed) sheet.Heading(T("nudges.todo.now"));
            headed = true;
            var e = events[i];
            var left = (e.End - session.Clock.Hour + 24) % 24;
            var time = left >= 1 ? F("nudges.todo.hours", (int)Math.Round(left)) : F("nudges.todo.minutes", Math.Max(1, (int)Math.Round(left * 60)));
            sheet.Line(F("nudges.todo.event", T(e.Name), time, Distance(at, e.Where.X, e.Where.Y)),
                new Choice(T("menu.mark"), new SetWaypoint(Me, e.Where.X, e.Where.Y), Local: marked));
        }
    }

    private string Label(AreaTask task) => task.Kind == AreaTaskKind.Secret ? T("progressui.todo.secret") : T(task.Name);

    private string Distance(WorldPos at, double x, double y) => Away(Math.Sqrt((at.X - x) * (at.X - x) + (at.Y - y) * (at.Y - y)));

    internal static string Away(double metres) => metres < 950
        ? string.Format(Gde.Core.DutchCulture.Culture, "{0:0} m", Math.Round(metres / 10) * 10)
        : string.Format(Gde.Core.DutchCulture.Culture, "{0:0.0} km", metres / 1000);

    /// <summary>The open tasks closest to a spot, over all areas.</summary>
    private static IEnumerable<AreaTask> Nearest(GameSession session, PlayerId me, WorldPos at, int count, Func<double, double, bool>? revealed)
    {
        var province = session.PlaceCatalog.AreasOf(AreaLevel.Province);
        if (province.Length == 0) return [];
        return session.Exploration.TasksOf(province[0].Id)
            .Where(t => !session.Exploration.Done(me, t.Key) && !Found(session, me, t) && TodoFilter.Shows(t.Key, t.X, t.Y, revealed))
            .OrderBy(t => (t.X - at.X) * (t.X - at.X) + (t.Y - at.Y) * (t.Y - at.Y))
            .Take(count);
    }

    // what was found before areas were counted
    private static bool Found(GameSession session, PlayerId me, AreaTask task)
    {
        var slash = task.Key.IndexOf('/');
        var (set, id) = (task.Key[..slash], task.Key[(slash + 1)..]);
        return set == "game" ? session.Activities.Record(me, id) is { HasBest: true } : session.Activities.HasFound(me, set, id);
    }
}
