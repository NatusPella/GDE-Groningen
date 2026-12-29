using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Gde.Game.Map;
using Gde.Places;
using Gde.Progress;

namespace Gde.Game.Progress;

/// <summary>The album of recognisable places, the collections and the conquered areas of one player.</summary>
public sealed class CollectionPages(GameSession session, Func<TextKey, string> texts, Action marked, Action achievements) : Pages(texts)
{
    private const string Places = "herkenningspunten";
    private static readonly string[] Sets = ["eierballen", "kunstwerken", "uitkijkpunten", "wrakvondsten", "geheimen"];
    private string? _open;

    public override string Icon => "camera";
    public override string Title => T("progressui.album.title");

    public override IReadOnlyList<string> Tabs => [T("progressui.album.tab"), T("progressui.album.collections"), T("progressui.album.areas")];

    public override void Opened() => _open = null;

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var at = session.Simulation.Find(Me)?.Position ?? default;
        sheet.Line("", new Choice(T("progressui.album.achievements"), Local: achievements));
        // the pictures taken in photo mode (fotomodusui.js): they are ordinary files, the system shows them
        var folder = Gde.Game.Photo.PhotoMode.Folder;
        var photos = Directory.Exists(folder) ? Directory.GetFiles(folder, "gde-*.png").Length : 0;
        if (photos > 0) sheet.Line(F("progressui.photos", photos), new Choice(T("progressui.photos.view"), Local: () => Godot.OS.ShellOpen(folder)));
        switch (tab)
        {
            case 0: Album(sheet, at); break;
            case 1: Collections(sheet, at); break;
            default: Areas(sheet, at); break;
        }
        return sheet;
    }

    // the council policy shop sits on the conquered page, as in the JavaScript game
    private void Policies(Sheet sheet)
    {
        sheet.Heading(T("progressui.policy.title"));
        foreach (var policy in PolicySystem.Policies)
        {
            var line = F("progressui.policy.line", T(policy.Name), T(policy.Text));
            if (session.Economy.Policy.Has(Me, policy.Id)) sheet.Line(F("progressui.policy.bought", line));
            else sheet.Line(line, new Choice(F("progressui.policy.buy", policy.Price), new BuyPolicyCommand(Me, policy.Id)));
        }
    }

    // the last board after the story (prestige.js): the big collections together
    private void Prestige(Sheet sheet)
    {
        var steps = session.StoryContent.Steps.Where(s => !s.Optional && !s.Side).ToList();
        var eggs = session.Activities.Progress(Me, "eierballen");
        PrestigeRow[] rows =
        [
            new("story", steps.Count(s => session.Story.IsDone(Me, s.Id)), steps.Count),
            new("areas", session.Exploration.ConqueredBy(Me).Count, session.Exploration.AreaCount),
            new("fish", session.Activities.FishBook(Me).Count, session.Activities.Data.Fish.Species.Length),
            new("eggs", eggs.Item1, eggs.Item2),
        ];
        sheet.Heading(T("progressui.prestige.title"));
        if (rows.All(r => r.Complete)) sheet.Line(T("progressui.prestige.done"));
        foreach (var row in rows)
            sheet.Meter(row.Total > 0 ? (double)row.Done / row.Total : 0, F("progressui.category", T($"progressui.prestige.{row.Id}"), row.Done, row.Total));
    }

    private Choice? Mark(double x, double y) => new(T("menu.mark"), new SetWaypoint(Me, x, y), Local: marked);

    // the kind is the first part of the id: castle-4, church-20
    private void Album(Sheet sheet, WorldPos at)
    {
        if (!session.Activities.Data.Collections.TryGetValue(Places, out var album)) return;
        var (found, total) = session.Activities.Progress(Me, Places);
        sheet.Heading(F("progressui.album.total", found, total));
        foreach (var kind in album.Items.GroupBy(i => i.Id[..i.Id.LastIndexOf('-')]).OrderByDescending(g => g.Count()))
        {
            var seen = kind.Where(i => session.Activities.HasFound(Me, Places, i.Id)).ToList();
            var name = T("progressui.kind." + kind.Key);
            var choices = new List<Choice>();
            if (seen.Count > 0) choices.Add(new Choice(T("progressui.open"), Local: () => _open = _open == kind.Key ? null : kind.Key));
            var open = kind.Where(i => i is { X: not null, Y: not null } && !session.Activities.HasFound(Me, Places, i.Id))
                .MinBy(i => (i.X!.Value - at.X) * (i.X.Value - at.X) + (i.Y!.Value - at.Y) * (i.Y.Value - at.Y));
            if (open is not null && Mark(open.X!.Value, open.Y!.Value) is { } mark) choices.Add(mark);
            sheet.Meter((double)seen.Count / kind.Count(), F("progressui.category", name, seen.Count, kind.Count()), [.. choices]);
            if (_open == kind.Key)
                foreach (var item in seen) sheet.Line(F("progressui.album.entry", T($"activities.item.{Places}.{item.Id}")));
        }
    }

    private void Collections(Sheet sheet, WorldPos at)
    {
        Prestige(sheet);
        foreach (var set in Sets)
        {
            if (!session.Activities.Data.Collections.TryGetValue(set, out var collection)) continue;
            var (found, total) = session.Activities.Progress(Me, set);
            var choices = new List<Choice>();
            if (found > 0) choices.Add(new Choice(T("progressui.open"), Local: () => _open = _open == set ? null : set));
            // where a secret is stays a secret
            var open = set == "geheimen" ? null : collection.Items.Where(i => i is { X: not null, Y: not null } && !session.Activities.HasFound(Me, set, i.Id))
                .MinBy(i => (i.X!.Value - at.X) * (i.X.Value - at.X) + (i.Y!.Value - at.Y) * (i.Y.Value - at.Y));
            if (open is not null && Mark(open.X!.Value, open.Y!.Value) is { } mark) choices.Add(mark);
            sheet.Meter((double)found / Math.Max(1, total), F("progressui.category", T("activitiesui.set." + set), found, total), [.. choices]);
            if (_open != set) continue;
            if (set == "kunstwerken") ArtBooklet(sheet, collection, total - found);
            else
                foreach (var item in collection.Items)
                    if (session.Activities.HasFound(Me, set, item.Id)) sheet.Line(F("progressui.album.entry", T($"activities.item.{set}.{item.Id}")));
        }
    }

    // the booklet of the art route (artbooklet.js): what was discovered, by place and name, with a neutral line on it
    private void ArtBooklet(Sheet sheet, CollectionSet collection, int left)
    {
        if (left > 0) sheet.Line(F("progressui.art.left", left));
        foreach (var (item, name, place) in collection.Items.Where(i => session.Activities.HasFound(Me, "kunstwerken", i.Id))
                     .Select(i => (Item: i, Name: T($"activities.item.kunstwerken.{i.Id}"), Place: Town(i.X, i.Y)))
                     .OrderBy(s => s.Place, StringComparer.CurrentCulture).ThenBy(s => s.Name, StringComparer.CurrentCulture))
        {
            sheet.Heading(place.Length > 0 ? $"{name} ({place})" : name);
            sheet.Line(T($"activities.item.kunstwerken.{item.Id}.about"));
        }
    }

    private string Town(double? x, double? y) =>
        x is { } px && y is { } py && session.PlaceCatalog.TownNear(px, py) is { } town ? T(town.Name.Id) : "";

    private void Areas(Sheet sheet, WorldPos at)
    {
        var exploration = session.Exploration;
        sheet.Heading(T("progressui.areas.here"));
        foreach (var level in new[] { AreaLevel.Neighbourhood, AreaLevel.District, AreaLevel.Town, AreaLevel.Municipality, AreaLevel.Province })
        {
            if (session.PlaceCatalog.AreaAt(level, at.X, at.Y) is not { } area || exploration.TasksOf(area.Id) is not { Count: > 0 } tasks) continue;
            var line = F("progressui.areas.line", T(area.Name), exploration.DoneIn(Me, area.Id), tasks.Count);
            var next = tasks.Where(t => !exploration.Done(Me, t.Key) && t.Kind != AreaTaskKind.Secret)
                .OrderBy(t => (t.X - at.X) * (t.X - at.X) + (t.Y - at.Y) * (t.Y - at.Y)).FirstOrDefault();
            if (exploration.Conquered(Me, area.Id)) sheet.Line(F("progressui.areas.yours", line));
            else if (next is not null) sheet.Line(F("progressui.areas.next", line, T(next.Name)), Mark(next.X, next.Y)!);
            else sheet.Line(line);
        }
        sheet.Heading(T("areas.tab"));
        foreach (var area in session.PlaceCatalog.AreasOf(AreaLevel.Neighbourhood).ToArray()
            .Where(a => exploration.TasksOf(a.Id).Count > 0)
            .OrderBy(a => (a.X - at.X) * (a.X - at.X) + (a.Y - at.Y) * (a.Y - at.Y)).Take(8))
        {
            var done = exploration.DoneIn(Me, area.Id);
            var state = exploration.Conquered(Me, area.Id) ? "conquered" : done > 0 ? "busy" : "open";
            sheet.Line(F("areas.line", T(area.Name), T("areas.state." + state), done, exploration.TasksOf(area.Id).Count), Mark(area.X, area.Y)!);
        }
        var conquered = exploration.ConqueredBy(Me);
        sheet.Heading(F("progressui.areas.count", conquered.Count));
        foreach (var area in conquered.Select(session.PlaceCatalog.Area).OfType<Area>().OrderBy(a => a.Level).ThenBy(a => T(a.Name), StringComparer.Ordinal))
            sheet.Line(F("progressui.areas.title." + area.Level.ToString().ToLowerInvariant(), T(area.Name)));
        Policies(sheet);
    }
}
