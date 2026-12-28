using Gde.Activities;
using Gde.Core;
using Gde.Game.Business;
using Gde.Story;

namespace Gde.Game.Menu;

/// <summary>
/// Overzicht: what asks for attention, what was played last, the challenges after the story with the end board, Jelle's
/// slices, what everybody in the session is doing and the keepsakes. Everything is this player's own.
/// </summary>
public sealed class OverviewPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    private const int LongUnsaved = 20;

    public override string Icon => "flag";
    public override string Title => T("overview.title");
    public override IReadOnlyList<string> Tabs => [T("overview.tab.now"), T("overview.tab.after"), T("overview.tab.board"), T("overview.tab.together"), T("overview.tab.keepsakes")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        switch (tab)
        {
            case 0: Now(sheet); break;
            case 1: After(sheet); break;
            case 2: Board(sheet); break;
            case 3: Together(sheet); break;
            default: Kept(sheet); break;
        }
        return sheet;
    }

    private void Now(Sheet sheet)
    {
        var stars = session.Police.Status(Me).Stars;
        sheet.Line(F("overview.status", session.Economy.Wallet.Balance(Me), (int)Math.Ceiling(100 * session.Combat.View(Me).Health / session.CombatCatalog.Rules.MaxHealth),
            stars == 0 ? T("overview.wanted.none") : F("overview.wanted", stars)));
        sheet.Heading(T("overview.attention"));
        var calm = true;
        var events = session.Services.Catalog.Events;
        for (var i = 0; i < events.Count; i++)
        {
            if (!Gde.Services.AgendaRules.IsActive(events[i], session.Clock.Day, session.Clock.Hour)) continue;
            sheet.Line(F("overview.event", T(events[i].Kind.Name)));
            calm = false;
            break;
        }
        if (session.Phone.Unread(Me) is > 0 and var unread) { sheet.Line(F("overview.unread", unread)); calm = false; }
        var saved = session.Saves.List().Where(s => s.SavedAt != default).Select(s => s.SavedAt).DefaultIfEmpty().Max();
        if (saved != default && (DateTimeOffset.UtcNow - saved).TotalMinutes is var minutes and >= LongUnsaved) { sheet.Line(F("overview.unsaved", (int)minutes)); calm = false; }
        if (calm) sheet.Line(T("overview.calm"));
        sheet.Heading(T("overview.recent"));
        var recent = session.Recent.Of(Me);
        if (recent.Count == 0) sheet.Line(T("overview.recent.none"));
        foreach (var id in recent) sheet.Line(T($"activities.{id}.title"));
    }

    /// <summary>The challenges that open after the story, one line per kind; done once any of them has a medal.</summary>
    public IEnumerable<(string Activity, bool Done)> Challenges(PlayerId player) =>
        session.Activities.Data.All.Where(d => d.AfterStory).GroupBy(d => d.Rules)
            .Select(g => (g.First().Id, g.Any(d => Enum.GetValues<Difficulty>().Any(level => session.Activities.Record(player, d.Id, level) is { Medal: > 0 }))));

    private IEnumerable<(string Set, int Found, int Count)> Collections(PlayerId player) =>
        session.Activities.Data.Collections.Keys.Select(set => { var (found, total) = session.Activities.Progress(player, set); return (set, found, total); });

    private void After(Sheet sheet)
    {
        if (!session.StoryCompleted(Me)) sheet.Line(T("overview.after.locked"));
        var all = Challenges(Me).ToList();
        var collections = Collections(Me).Where(c => c.Count > 0).ToList();
        if (session.StoryCompleted(Me) && all.All(c => c.Done) && collections.All(c => c.Found >= c.Count))
        {
            sheet.Heading(T("overview.grunn"));
            sheet.Line(T("overview.grunn.line"));
        }
        sheet.Line(F("overview.after.count", all.Count(c => c.Done), all.Count));
        foreach (var (id, done) in all) sheet.Line($"{T($"activities.{id}.title")} · {T(done ? "overview.after.done" : "overview.after.open")}");
        sheet.Heading(T("overview.collections"));
        foreach (var (set, found, count) in collections) sheet.Meter((double)found / count, $"{T("activitiesui.set." + set)} {found}/{count}");
    }

    private void Board(Sheet sheet)
    {
        var any = false;
        foreach (var (slice, state) in Keepsakes.Board(step => session.Story.IsDone(Me, step), session.Story.CurrentStep(Me)?.Id))
        {
            any = true;
            sheet.Heading($"{T($"slice.{slice.Number}.name")} · {T($"slice.state.{state.ToString().ToLowerInvariant()}")}");
            sheet.Line(T($"slice.{slice.Number}.{(state == SliceState.Open ? "open" : "ended")}"));
        }
        if (!any) sheet.Line(T("overview.board.none"));
    }

    private void Together(Sheet sheet)
    {
        var others = session.Simulation.Players.Count(p => p.Connected);
        if (others < 2)
        {
            sheet.Line(T("overview.together.alone"));
            sheet.Line(T("overview.together.can"));
            return;
        }
        foreach (var player in session.Simulation.Players)
        {
            if (!player.Connected) continue;
            var doing = session.Story.MissionOf(player.Id) is { } run ? T(run.Step.Title)
                : session.Activities.ActivityOf(player.Id) is { } activity ? T($"activities.{activity}.title")
                : T("overview.together.free");
            var group = session.Groups.GroupOf(player.Id);
            sheet.Line($"{player.Name} · {doing}" + (group == 0 ? "" : " · " + F("overview.together.group", group)));
        }
        sheet.Line(T("overview.together.can"));
    }

    private void Kept(Sheet sheet)
    {
        var have = Keepsakes.Souvenirs.Where(s => session.Story.IsDone(Me, s.Step)).ToList();
        sheet.Line(F("overview.keepsakes.count", have.Count, Keepsakes.Souvenirs.Length));
        foreach (var (step, kind) in have)
        {
            sheet.Heading($"{T($"keepsake.{step}.name")} · {T($"keepsake.kind.{kind.ToString().ToLowerInvariant()}")}");
            sheet.Line(T($"keepsake.{step}.line"));
        }
    }
}
