using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Activities;
using Gde.Game.Business;
using Gde.Game.Menu;
using Gde.Game.Ui;
using Gde.SideJobs;
using Godot;

namespace Gde.Game;

/// <summary>
/// What route B puts under "Spelen" and on "Nu": tiles per game, the nearest things to do and the small pause sheet
/// during a job.
/// </summary>
public partial class Main
{
    private const int NearShown = 3, AllShown = 4, UnknownShown = 8;

    private string Word(string key) => Translate(new TextKey(key));

    // the name on a tile: at most two words, so long ones have a short one next to them in the texts
    private string TileName(string key) => Word("tilename." + key) is var shorter && shorter != "tilename." + key ? shorter : Word(key);

    private void SpelenPages(UiSystems ui)
    {
        ui.Nearby = () => [.. JobTiles(_ => true).OrderBy(t => t.Far).Take(NearShown).Select(t => new NearRow(t.Tile.Known ? t.Tile.Icon : "question",
            t.Tile.Known ? t.Tile.Name : Word("ui.tile.unknown"), t.Tile.Where, () => Mark(t.Job.Spot[0], t.Job.Spot[1])))];
        ui.Short = ShortPause;
        _hud!.WireMenu();
        ui.Pages["alles"] = () => new TilePage(() =>
        {
            var jobs = JobTiles(_ => true).OrderBy(t => t.Far).ToList();
            return
            [
                (Word("ui.spelen.known"),
                [
                    // "Wat kan ik doen" (todo.js): the story, what is close by and every activity
                    Plain("flag", Word("ui.tile.todo"), () => Sheet(new Progress.TodoPages(_session, Translate, () => _hud!.Say("menu.marked")))),
                    .. jobs.Where(t => t.Tile.Known).Take(AllShown).Select(t => t.Tile),
                ]),
                (Word("ui.spelen.near"), [.. jobs.Where(t => !t.Tile.Known).Take(AllShown * 2).Select(t => t.Tile)]),
            ];
        }, Word, StoryBand());
        ui.Pages["vervoer"] = () => new TilePage(() =>
        [
            (Word("ui.spelen.yours"),
            [
                Plain("car", Word("menu.transport.mine"), () => Sheet(new TransportPages(_session.Economy.Catalog, _session.Economy.Garage, _session.Economy.Wallet,
                    _session.CraftData, _session.Simulation.Find, Translate, () => _hud!.Say("menu.marked")))),
                .. _hud!.Extra("eco.menu.freight").Select(open => Plain("truck", Word("ui.tile.freight"), () => Start(open))),
            ]),
            (Word("ui.spelen.drive"), Grid(JobTiles(j => j.Vehicle is not null))),
        ], Word);
        ui.Pages["werk"] = () => new TilePage(() =>
        [
            (Word("ui.spelen.yours"),
            [
                Plain("briefcase", Word("ui.spelen.trades"), () => Sheet(new WorkPages(_session.Economy.Catalog, _session.Economy.Career, _session.SideJobs, Translate,
                    () => _hud!.Say("menu.marked"), _session.Economy.Choices))),
                .. _hud!.Extra("eco.menu.trade").Select(open => Plain("handshake", Word("ui.tile.trade"), () => Start(open))),
                .. _hud!.Extra("city.pet.menu").Select(open => Plain("horse", Word("ui.tile.pets"), () => Start(open))),
            ]),
            (Word("ui.spelen.jobs"), Grid(JobTiles(j => j.Vehicle is null))),
        ], Word);
        ui.Pages["sport"] = () => new TilePage(() => [("", SportTiles())], Word);
    }

    // what is known, then the nearest of what is not: a wall of question marks says no more than a few
    private static IReadOnlyList<GameTile> Grid(IEnumerable<(SideJobDef Job, GameTile Tile, double Far)> jobs)
    {
        var sorted = jobs.OrderBy(t => t.Far).Select(t => t.Tile).ToList();
        return [.. sorted.Where(t => t.Known), .. sorted.Where(t => !t.Known).Take(UnknownShown)];
    }

    private IEnumerable<(SideJobDef Job, GameTile Tile, double Far)> JobTiles(Func<SideJobDef, bool> wanted)
    {
        var economy = _session.Economy;
        foreach (var job in _session.SideJobs.Data.Jobs.Values)
        {
            if (!wanted(job)) continue;
            var (name, role) = economy.Catalog.Jobs.TryGetValue(job.Id, out var def)
                ? (TileName(def.Name), economy.Catalog.Career.JobTitles[Math.Clamp(economy.Career.JobLevel(Me, job.Id), 1, economy.Catalog.Career.JobTitles.Length) - 1])
                : (TileName($"economy.job.{job.Id}.name"), "");
            var far = Math.Sqrt(Math.Pow(job.Spot[0] - Focus.X, 2) + Math.Pow(job.Spot[1] - Focus.Y, 2));
            var known = _session.SideJobs.Rounds(Me, job.Id) > 0;
            var level = economy.Career.JobLevel(Me, job.Id);
            var icon = JobIcon(job);
            yield return (job, new GameTile(icon, name, known, level, Far(far), () => Detail(
                [known && role.Length > 0 ? Translate(new TextKey(role)) : "", Far(far), _session.SideJobs.Closed(Me, job.Id) is { } why ? Translate(why) : ""],
                job.Spot[0], job.Spot[1])), far);
        }
    }

    private static string JobIcon(SideJobDef job) => job.Vehicle switch
    {
        "taxi" => "taxi",
        "stadsbus" or "midibus" => "bus",
        "rondvaartboot" or "watertaxi" or "kajuitboot" or "statig" => "boat",
        "fatbike" or "transportfiets" => "bicycle",
        "trekker" => "tractor",
        "klusbus" => "hammer",
        null => job.Kind switch { "rhythm" => "music-notes", "watch" => "eye", "field" => "tractor", _ => "briefcase" },
        _ => "truck",
    };

    private IReadOnlyList<GameTile> SportTiles()
    {
        var tiles = new List<GameTile> { Plain("soccer-ball", Word("ui.spelen.football"), () => Sheet(_careerPages)) };
        var unknown = new List<(GameTile Tile, double Far)>();
        var activities = _session.Activities;
        var done = new HashSet<string>();
        foreach (var spot in ActivitySpots.All(activities.Data))
        {
            var def = spot.Definition;
            if (!done.Add(def.Id)) continue;
            var far = Math.Sqrt(Math.Pow(spot.X - Focus.X, 2) + Math.Pow(spot.Y - Focus.Y, 2));
            var best = activities.Record(Me, def.Id) is { HasBest: true } record
                ? string.Format(Word("menu.best"), ActivityFormat.Score(def, record.Best)) : "";
            var tile = new GameTile(ActivityIcon(def.Id, def.Category), TileName(def.Title.Id), best.Length > 0, 0, Far(far),
                () => Detail([Translate(def.Goal), best, Far(far)], spot.X, spot.Y));
            if (tile.Known) tiles.Add(tile);
            else unknown.Add((tile, far));
        }
        return [.. tiles, .. unknown.OrderBy(t => t.Far).Take(UnknownShown).Select(t => t.Tile)];
    }

    // one sign per activity: a row of the same flags says nothing
    private static string ActivityIcon(string id, string category) => id switch
    {
        "regatta" or "skutsje" => "sailboat",
        "fierljep-duel" => "person-simple-run",
        "koe" => "cow",
        _ => category switch
        {
            "field" => "crosshair", "golf" => "golf", "football" => "soccer-ball", "padel" => "racquet", "skate" => "sneaker",
            "fair" => "ticket", "race" => "flag-checkered", "walk" => "person-simple-walk", "water" => "swimming-pool",
            "climb" => "mountains", "fishing" => "fish", "music" => "music-notes", "food" => "fork-knife",
            "drift" => "steering-wheel", "flight" => "airplane", _ => "flag",
        },
    };

    private static GameTile Plain(string icon, string name, Func<Control> detail) => new(icon, name, true, 0, "", detail);

    private static string Far(double metres) => metres < 950
        ? $"{Math.Round(metres / 10) * 10:0} m"
        : (metres / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")) + " km";

    private void Mark(double x, double y)
    {
        Send(new SetWaypoint(Me, x, y));
        _hud!.Say("menu.marked");
    }

    private Control Detail(IEnumerable<string> lines, double x, double y)
    {
        var column = UiTheme.Column(12);
        foreach (var line in lines)
            if (line.Length > 0) column.AddChild(UiTheme.Label(line, UiTheme.ButtonSize));
        var route = UiTheme.Button(Word("ui.spelen.route"), () => Mark(x, y), true);
        route.Icon = Icons.Get("map-pin", 26);
        route.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        column.AddChild(route);
        return column;
    }

    private Control Sheet(Pages pages)
    {
        pages.Me = Me;
        WhereYouStand();
        var page = new SheetPage(pages);
        page.Command += Send;
        return page;
    }

    // a screen that lives outside the menu: one large button to it
    private Control Start(Action open)
    {
        var button = UiTheme.Button(Word("ui.spelen.open"), () => { _hud!.SetMenu(false); open(); }, true);
        button.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        var column = UiTheme.Column();
        column.AddChild(button);
        return column;
    }

    /// <summary>The story above the games, with its way in.</summary>
    private Control StoryBand()
    {
        var band = new PanelContainer();
        var style = UiTheme.Sheet(UiTheme.Green, 0);
        style.SetContentMarginAll(16);
        band.AddThemeStyleboxOverride("panel", style);
        var row = UiTheme.Row(16);
        band.AddChild(row);
        row.AddChild(Icons.Picture("book-open", 40, UiTheme.Paper));
        var step = _session.Story.CurrentStep(Me);
        var title = UiTheme.Label(step is null ? Word("ui.part.verhaal") : Word(step.Title), UiTheme.HeadingSize, true, UiTheme.Paper);
        title.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        row.AddChild(title);
        var resume = UiTheme.Button(Word("ui.menu.resume"), () => _hud!.SetMenu(false), true);
        resume.AddToGroup(PauseMenu.Primary);
        row.AddChild(resume);
        row.AddChild(UiTheme.Button(Word("ui.spelen.missions"), () => _hud!.OpenMenu("spelen", "verhaal")));
        return band;
    }

    /// <summary>During a job Esc opens a small sheet instead of the whole menu; null when there is none.</summary>
    private ShortPause? ShortPause()
    {
        var view = new SideJobView();
        if (!_session.SideJobs.Describe(Me, view)) return null;
        var name = _session.Economy.Catalog.Jobs.TryGetValue(view.Job, out var def) ? def.Name : $"economy.job.{view.Job}.name";
        var job = _session.SideJobs.Data.Jobs[view.Job];
        return new ShortPause(JobIcon(job), Word(name), view.Goal is { } goal ? Translate(goal) : "", () => Send(new StopJobCommand(Me)));
    }
}
