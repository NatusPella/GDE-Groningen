using Gde.Atlas;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Gde.Game.Story;
using Gde.Game.Ui;
using Gde.Places;
using Gde.Progress;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>Spelen, Album and the diary: achievements with rings, the neighbourhoods, the diary with pictures and the photos.</summary>
public partial class Main
{
    private const int CardsShown = 10, Chapters = 8;
    private static readonly string[] Pictures = ["vismarkt", "duif", "kermis", "rondvaart", "luchtfoto", "ringrace", "achtervolging"];
    private int _albumTab, _journalTab = -1;
    private string? _category;
    // Alles, Bijna binnen, Behaald (game/js/achievementsui.js)
    private int _achievementFilter;
    private static readonly string[] Filters = ["all", "near", "done"];
    private const double Near = 0.5;

    private Control AlbumView(Action redraw)
    {
        var page = UiTheme.Column(21);
        var fresh = _session.Progress.Overview(Me).Any(a => a.Fresh);
        page.AddChild(Menu.Kit.Head([.. new[] { ("medal", "ui.i.album.achievements"), ("map-pin", "ui.i.album.areas"), ("note-pencil", "ui.i.album.diary"), ("camera", "ui.i.album.photos") }
            .Select((c, i) => (c.Item1, Word(c.Item2), _albumTab == i, i == 0 && fresh, (Action)(() => { _albumTab = i; redraw(); })))]));
        var body = _albumTab switch { 0 => Achievements(redraw), 1 => Areas(), 2 => Diary(redraw), _ => Photos() };
        body.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        page.AddChild(body);
        return page;
    }

    private static string CategoryIcon(string id) => id switch
    {
        "missies" or "missions" => "medal", "tevoet" => "person-simple-walk", "nahetverhaal" => "flag-checkered", "rijden" or "driving" => "car", "politie" or "police" => "siren",
        "verkennen" or "explore" => "compass", "spoor" or "rail" => "train", "sociaal" or "social" => "handshake", "verzamelen" or "collect" => "shopping-bag",
        "duif" or "pigeon" => "bird", "bijbaan" or "jobs" => "briefcase", "boerderij" or "farm" => "tractor", "sport" => "soccer-ball", _ => "star",
    };

    private Control Achievements(Action redraw)
    {
        var catalog = _session.ProgressCatalog;
        var all = _session.Progress.Overview(Me).ToList();
        var categories = catalog.Categories.Where(c => all.Any(a => a.Definition.Category == c.Id)).ToList();
        var open = categories.Any(c => c.Id == _category) ? _category! : categories.FirstOrDefault()?.Id;
        var column = UiTheme.Column(21);
        // two even rows, no lonely last ring
        var rings = new GridContainer { Columns = (categories.Count + 1) / 2, SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter };
        rings.AddThemeConstantOverride("h_separation", 6);
        rings.AddThemeConstantOverride("v_separation", 12);
        foreach (var category in categories)
        {
            var mine = all.Where(a => a.Definition.Category == category.Id).ToList();
            var ring = Menu.Kit.Ringed((double)mine.Count(a => a.Unlocked) / mine.Count, 84, CategoryIcon(category.Id));
            var button = new Button { CustomMinimumSize = new Vector2(132, 144) };
            var inside = UiTheme.Column(6);
            inside.Alignment = BoxContainer.AlignmentMode.Center;
            inside.MouseFilter = Control.MouseFilterEnum.Ignore;
            ring.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
            ring.MouseFilter = Control.MouseFilterEnum.Ignore;
            inside.AddChild(ring);
            var name = UiTheme.Label(Word(category.Name.Id), UiTheme.HelpSize, true);
            name.HorizontalAlignment = HorizontalAlignment.Center;
            name.MouseFilter = Control.MouseFilterEnum.Ignore;
            inside.AddChild(name);
            button.AddChild(inside);
            inside.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
            var box = category.Id == open ? UiTheme.Chosen(0) : UiTheme.Sheet(UiTheme.Paper, 0);
            if (category.Id != open) box.SetBorderWidthAll(0);
            UiTheme.State(button, "normal", box);
            var id = category.Id;
            button.Pressed += () => { _category = id; redraw(); };
            if (mine.Any(a => a.Fresh)) UiKit.Pin(button, UiKit.Dot(21), 21, -3);
            rings.AddChild(button);
        }
        var filters = UiTheme.Row(18);
        for (var i = 0; i < Filters.Length; i++)
        {
            var wanted = i;
            var knob = UiKit.Knob(i == _achievementFilter ? "check" : "list", Word("progressui.filter." + Filters[i]), () => { _achievementFilter = wanted; redraw(); });
            filters.AddChild(knob);
        }
        column.AddChild(filters);
        // the rings choose a category; the other two filters look across all of them
        if (_achievementFilter == 0) column.AddChild(rings);

        static double Ratio(AchievementStatus a) => a.Goal > 0 ? a.Current / a.Goal : 0;
        var cards = new List<Control>();
        foreach (var a in all.Where(a => _achievementFilter switch { 1 => !a.Unlocked && !a.Definition.Hidden && a.Goal > 1 && Ratio(a) >= Near, 2 => a.Unlocked, _ => a.Definition.Category == open }).OrderByDescending(a => a.Fresh).ThenByDescending(a => a.Unlocked)
                     .ThenByDescending(a => a.Goal > 0 ? a.Current / a.Goal : 0).Take(CardsShown))
        {
            var def = a.Definition;
            var button = a.Unlocked
                ? UiKit.Tile("medal", Word(def.Title.Id), () => { }, a.Fresh ? TileState.Current : TileState.Normal, textSize: UiTheme.TextSize, dot: a.Fresh)
                : UiKit.Tile(CategoryIcon(def.Category), def.Hidden ? "?" : Word(def.Title.Id), () => { }, TileState.Unknown,
                    !def.Hidden && a.Goal > 1 ? Said("ui.i.of", Math.Floor(a.Current), a.Goal) : "", textSize: UiTheme.HelpSize);
            // what it asks, without filling the page with words
            button.TooltipText = def.Hidden && !a.Unlocked ? Word("progressui.secret") : $"{Word(def.Title.Id)}: {Word($"progress.ach.{def.Id}.description")}";
            button.CustomMinimumSize = new Vector2(0, 189);
            cards.Add(button);
        }
        var grid = Menu.Kit.Grid(5, cards);
        column.AddChild(grid);
        // seen once they were on screen
        if (all.Any(a => a.Fresh)) column.TreeExiting += () => Choose(new MarkAchievementsSeenCommand(Me));
        return column;
    }

    private Control Areas()
    {
        var exploration = _session.Exploration;
        var at = _session.Simulation.Find(Me)?.Position ?? default;
        var rows = new List<Control>();
        foreach (var level in new[] { AreaLevel.Neighbourhood, AreaLevel.District, AreaLevel.Town, AreaLevel.Municipality, AreaLevel.Province })
        {
            if (_session.PlaceCatalog.AreaAt(level, at.X, at.Y) is not { } area || exploration.TasksOf(area.Id) is not { Count: > 0 } tasks) continue;
            var next = tasks.Where(t => !exploration.Done(Me, t.Key) && t.Kind != AreaTaskKind.Secret)
                .OrderBy(t => (t.X - at.X) * (t.X - at.X) + (t.Y - at.Y) * (t.Y - at.Y)).FirstOrDefault();
            rows.Add(UiKit.RowButton(exploration.Conquered(Me, area.Id) ? "check-circle" : "map-pin", Word(area.Name.Id),
                Said("ui.i.of", exploration.DoneIn(Me, area.Id), tasks.Count), () => { if (next is not null) Mark(next.X, next.Y); },
                exploration.Conquered(Me, area.Id) ? TileState.Current : TileState.Normal));
        }
        var column = UiTheme.Column(18);
        column.AddChild(UiKit.Caption("flag", Said("progressui.areas.count", exploration.ConqueredBy(Me).Count)));
        column.AddChild(Menu.Kit.Grid(2, rows));
        column.AddChild(UiKit.Caption("bank", Word("progressui.policy.title")));
        var policies = new HFlowContainer();
        policies.AddThemeConstantOverride("h_separation", 18);
        policies.AddThemeConstantOverride("v_separation", 18);
        foreach (var policy in PolicySystem.Policies)
        {
            var bought = _session.Economy.Policy.Has(Me, policy.Id);
            var button = UiKit.Knob(bought ? "check" : "coins", bought ? Word(policy.Name.Id) : $"{Word(policy.Name.Id)} {Said("ui.i.money", policy.Price)}",
                () => { if (!bought) Choose(new BuyPolicyCommand(Me, policy.Id)); });
            button.TooltipText = Word(policy.Text.Id);
            policies.AddChild(button);
        }
        column.AddChild(policies);
        return column;
    }

    // the chapters as cards with a picture; one opens into what happened in it
    private Control Diary(Action redraw)
    {
        bool Done(string step) => _session.Story.IsDone(Me, step);
        var parts = Gde.Story.Diary.Parts(_talk.Diary, Done, _session.Story.CurrentStep(Me)?.Id).ToList();
        var cards = parts.AsEnumerable().Reverse().Take(Chapters).Select((part, i) =>
        {
            var index = parts.Count - 1 - i;
            var card = new Button { CustomMinimumSize = new Vector2(0, 270) };
            var inside = UiTheme.Column(6);
            inside.MouseFilter = Control.MouseFilterEnum.Ignore;
            card.AddChild(inside);
            inside.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
            (inside.OffsetLeft, inside.OffsetTop, inside.OffsetRight, inside.OffsetBottom) = (6, 6, -6, -9);
            inside.AddChild(new TextureRect { Texture = Menu.Kit.Photo(Pictures[index % Pictures.Length]), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
                StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered, SizeFlagsVertical = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore });
            foreach (var (text, size) in new[] { (Word(part.Title), UiTheme.TileSize), (part.Date is { } date ? Word(date) : "", UiTheme.HelpSize) })
            {
                if (text.Length == 0) continue;
                var label = UiTheme.Label(text, size, size == UiTheme.TileSize);
                label.HorizontalAlignment = HorizontalAlignment.Center;
                label.TextOverrunBehavior = TextServer.OverrunBehavior.TrimWordEllipsis;
                label.MouseFilter = Control.MouseFilterEnum.Ignore;
                inside.AddChild(label);
            }
            card.Pressed += () => { _journalTab = 1; Open(_journal); };
            return (Control)card;
        }).ToList();
        var column = UiTheme.Column(18);
        column.AddChild(cards.Count > 0 ? Menu.Kit.Grid(3, cards) : Empty("note-pencil", Word("story.ui.nothing")));
        var more = UiTheme.Row(18);
        foreach (var (tab, icon, key) in new[] { (0, "flag", "story.ui.now"), (3, "question", "story.ui.clues"), (5, "scroll", "story.ui.sides") })
            more.AddChild(UiKit.Knob(icon, Word(key), () => { _journalTab = tab; Open(_journal); }));
        column.AddChild(more);
        return column;
    }

    // the diary as a sheet of its own: chips for its tabs, the text below
    private Control JournalView(Action redraw)
    {
        var tab = Math.Max(0, _journalTab);
        var page = UiTheme.Column(18);
        page.AddChild(Menu.Kit.Head([.. _journal.Tabs.Select((name, i) => ("", name, i == tab, false, (Action)(() => { _journalTab = i; redraw(); })))]));
        page.AddChild(Rows(_journal, tab));
        return page;
    }

    // the rows of one tab, as they are: for what is mostly reading
    private SheetList Rows(Pages pages, int tab)
    {
        pages.Me = Me;
        var list = new SheetList(pages);
        list.Command += Choose;
        list.Tab = tab;
        return list;
    }

    private Control Photos()
    {
        var at = _session.Simulation.Find(Me)?.Position ?? default;
        var activities = _session.Activities;
        var cards = new List<Control>();
        void Card(string icon, string name, int found, int total, IEnumerable<Gde.Activities.CollectionItem>? open)
        {
            var next = open?.Where(i => i is { X: not null, Y: not null }).MinBy(i => (i.X!.Value - at.X) * (i.X.Value - at.X) + (i.Y!.Value - at.Y) * (i.Y.Value - at.Y));
            var button = UiKit.Tile(icon, name, () => { if (next is not null) Mark(next.X!.Value, next.Y!.Value); }, found > 0 ? TileState.Normal : TileState.Unknown,
                Said("ui.i.of", found, total), iconSize: 48, textSize: UiTheme.TextSize);
            button.CustomMinimumSize = new Vector2(0, 180);
            cards.Add(button);
        }
        if (activities.Data.Collections.TryGetValue("herkenningspunten", out var album))
            foreach (var kind in album.Items.GroupBy(i => i.Id[..i.Id.LastIndexOf('-')]).OrderByDescending(g => g.Count()).Take(10))
                Card("camera", Word("progressui.kind." + kind.Key), kind.Count(i => activities.HasFound(Me, "herkenningspunten", i.Id)), kind.Count(),
                    kind.Where(i => !activities.HasFound(Me, "herkenningspunten", i.Id)));
        foreach (var set in new[] { "eierballen", "kunstwerken", "uitkijkpunten", "wrakvondsten", "geheimen" })
        {
            if (!activities.Data.Collections.TryGetValue(set, out var collection)) continue;
            var (found, total) = activities.Progress(Me, set);
            // where a secret is stays a secret
            Card(set == "geheimen" ? "question" : "star", Word("activitiesui.set." + set), found, total,
                set == "geheimen" ? null : collection.Items.Where(i => !activities.HasFound(Me, set, i.Id)));
        }
        return Menu.Kit.Grid(5, cards);
    }
}
