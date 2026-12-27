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

        var money = session.Economy.Wallet.Balance(Me);
        if (session.SavingsGoalOf(Me) is { } goal)
        {
            sheet.Heading(T("savings.title"));
            sheet.Meter(goal.Share(money), F("savings.line", T(goal.Name), goal.Price, goal.Missing(money)));
            sheet.Line(T($"savings.where.{goal.Kind}"));
        }

        sheet.Heading(T("progressui.todo.near"));
        foreach (var task in Nearest(session, Me, at, Shown))
            sheet.Line(F("progressui.todo.task", Label(task), Distance(at, task.X, task.Y)),
                new Choice(T("menu.mark"), new SetWaypoint(Me, task.X, task.Y), Local: marked));

        if (session.PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, at.X, at.Y) is { } area && session.Exploration.TasksOf(area.Id) is { Count: > 0 } tasks)
            sheet.Line(F("progressui.areas.line", T(area.Name), session.Exploration.DoneIn(Me, area.Id), tasks.Count));

        sheet.Heading(T("progressui.todo.all"));
        var all = _activities.Build(0);
        foreach (var row in all.Rows) sheet.Line(row.Text, [.. row.Choices]);
        return sheet;
    }

    private string Label(AreaTask task) => task.Kind == AreaTaskKind.Secret ? T("progressui.todo.secret") : T(task.Name);

    private string Distance(WorldPos at, double x, double y) => Away(Math.Sqrt((at.X - x) * (at.X - x) + (at.Y - y) * (at.Y - y)));

    internal static string Away(double metres) => metres < 950
        ? string.Format(System.Globalization.CultureInfo.GetCultureInfo("nl-NL"), "{0:0} m", Math.Round(metres / 10) * 10)
        : string.Format(System.Globalization.CultureInfo.GetCultureInfo("nl-NL"), "{0:0.0} km", metres / 1000);

    /// <summary>The open tasks closest to a spot, over all areas.</summary>
    private static IEnumerable<AreaTask> Nearest(GameSession session, PlayerId me, WorldPos at, int count)
    {
        var province = session.PlaceCatalog.AreasOf(AreaLevel.Province);
        if (province.Length == 0) return [];
        return session.Exploration.TasksOf(province[0].Id)
            .Where(t => !session.Exploration.Done(me, t.Key) && !Found(session, me, t))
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
