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
/// What route B puts under "Spelen" and on "Nu": tiles per game, the nearest things to do.
/// </summary>
public partial class Main
{
    private const int NearShown = 3, AllShown = 4, UnknownShown = 7;

    private string Word(string key) => Translate(new TextKey(key));

    // the name on a tile: at most two words, so long ones have a short one next to them in the texts
    private string TileName(string key) => Word("tilename." + key) is var shorter && shorter != "tilename." + key ? shorter : Word(key);

    private void SpelenPages(UiSystems ui)
    {
        ui.Nearby = () =>
        {
            // what you know first; of what is still to be found one row, under the name of its place
            var jobs = JobTiles(_ => true).OrderBy(t => t.Far).ToList();
            var near = jobs.Where(t => t.Tile.Known).Take(NearShown - 1).ToList();
            near.AddRange(jobs.Where(t => !t.Tile.Known).Take(1));
            return [.. near.Select(t => new NearRow(t.Tile.Known ? t.Tile.Icon : "question", t.Tile.Known ? t.Tile.Name : t.Tile.Where,
                t.Tile.Known ? t.Tile.Where : Word("ui.spelen.unknown_near"), () => Mark(t.Job.Spot[0], t.Job.Spot[1])))];
        };
        _hud!.WireMenu();
        ui.Pages["alles"] = () => new TilePage(() =>
        {
            var jobs = JobTiles(_ => true).OrderBy(t => t.Far).ToList();
            return
            [
                ("play", Word("ui.spelen.known"),
                [
                    // "Wat kan ik doen" (todo.js): the story, what is close by and every activity
                    Plain("list-checks", Word("ui.tile.todo"), () => Screen(new Progress.TodoPages(_session, Translate, () => _hud!.Say("menu.marked")))),
                    .. jobs.Where(t => t.Tile.Known).Take(AllShown - 1).Select(t => t.Tile),
                ]),
                ("compass", Word("ui.spelen.near"), [.. jobs.Where(t => !t.Tile.Known).Select(t => t.Tile).DistinctBy(t => t.Where).Take(AllShown)]),
            ];
        }, Word, StoryBand(), 150);
        ui.Pages["vervoer"] = () => new TilePage(() =>
        [
            ("car", Word("ui.spelen.yours"),
            [
                Plain("car", Word("menu.transport.mine"), () => Screen(new TransportPages(_session.Economy.Catalog, _session.Economy.Garage, _session.Economy.Wallet,
                    _session.CraftData, _session.Simulation.Find, Translate, () => _hud!.Say("menu.marked")))),
                .. _hud!.Extra("eco.menu.freight").Select(open => Plain("truck", Word("ui.tile.freight"), () => Start(open))),
            ]),
            ("steering-wheel", Word("ui.spelen.drive"), Grid(JobTiles(j => j.Vehicle is not null))),
        ], Word, height: 210);
        ui.Pages["werk"] = () => new TilePage(() =>
        [
            ("briefcase", Word("ui.spelen.yours"),
            [
                Plain("briefcase", Word("ui.spelen.trades"), () => Screen(new WorkPages(_session.Economy.Catalog, _session.Economy.Career, _session.SideJobs, Translate,
                    () => _hud!.Say("menu.marked"), _session.Economy.Choices, _session.Gate, _session.PlaceCatalog, p => _session.Simulation.Find(p)?.Position ?? default))),
                .. _hud!.Extra("eco.menu.trade").Select(open => Plain("handshake", Word("ui.tile.trade"), () => Start(open))),
                .. _hud!.Extra("city.pet.menu").Select(open => Plain("horse", Word("ui.tile.pets"), () => Start(open))),
            ]),
            ("hammer", Word("ui.spelen.jobs"), Grid(JobTiles(j => j.Vehicle is null))),
        ], Word, height: 210);
        ui.Pages["sport"] = () => new TilePage(() => [("", "", SportTiles())], Word);
    }

    // what is known, then the nearest of what is not: a wall of question marks says no more than a few
    private static IReadOnlyList<GameTile> Grid(IEnumerable<(SideJobDef Job, GameTile Tile, double Far)> jobs)
    {
        var sorted = jobs.OrderBy(t => t.Far).Select(t => t.Tile).ToList();
        return [.. sorted.Where(t => t.Known), .. sorted.Where(t => !t.Known).DistinctBy(t => t.Where).Take(UnknownShown)];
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
            yield return (job, new GameTile(icon, name, known, level, Place(job.Spot[0], job.Spot[1], far), () => Detail(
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
        var tiles = new List<GameTile> { Plain("soccer-ball", Word("ui.spelen.football"), () => Screen(_careerPages)) };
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
            var tile = new GameTile(ActivityIcon(def.Id, def.Category), TileName(def.Title.Id), best.Length > 0, 0, Place(spot.X, spot.Y, far),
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

    // where to go and look: the name of the neighbourhood or town, else how far
    private string Place(double x, double y, double far) =>
        (_session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Neighbourhood, x, y) ?? _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Town, x, y))
            is { } area ? Word(area.Name.Id) : Far(far);

    private static string Far(double metres) => metres < 950
        ? $"{Math.Round(metres / 10) * 10:0} m"
        : (metres / 1000).ToString("0.0", Gde.Core.DutchCulture.Culture) + " km";

    // the map with the card of the trip open: taxi, train or bus to the next step
    private Control? TripKnob(double x, double y) =>
        !Gde.Atlas.MapSystem.OffersStoryTrip(_session.Simulation.Find(Me)?.Position ?? default, x, y) ? null
        : UiKit.Knob("map-trifold", Word("ui.story.travel"), () =>
        {
            Mark(x, y);
            _hud!.OpenMenu("kaart");
            _nav?.Map.OfferTripTo(x, y);
        });

    private void Mark(double x, double y)
    {
        Choose(new SetWaypoint(Me, x, y));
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

    // a sheet of another part inside the tile page
    private Control Screen(Pages pages)
    {
        pages.Me = Me;
        WhereYouStand();
        var page = new SheetPage(pages);
        page.Command += Choose;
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
        var step = _session.Story.CurrentStep(Me);
        var band = new PanelContainer { CustomMinimumSize = new Vector2(0, 165) };
        var back = UiTheme.Sheet(UiTheme.Ink, 0);
        back.SetContentMarginAll(UiTheme.Edge);
        band.AddThemeStyleboxOverride("panel", back);
        var view = new Control { ClipContents = true };
        band.AddChild(view);
        var picture = new TextureRect { Texture = Kit.Photo("vismarkt"), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
            StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered };
        view.AddChild(picture);
        picture.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var shade = new TextureRect
        {
            Texture = new GradientTexture2D { Gradient = new Gradient { Offsets = [0.3f, 1], Colors = [new Color(UiTheme.Ink, 0.94f), new Color(UiTheme.Ink, 0)] },
                Width = 256, Height = 8 },
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
        };
        view.AddChild(shade);
        shade.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var margin = new MarginContainer();
        foreach (var side in new[] { "margin_left", "margin_right" }) margin.AddThemeConstantOverride(side, 30);
        view.AddChild(margin);
        margin.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var row = UiTheme.Row(18);
        margin.AddChild(row);
        var words = UiTheme.Column(12);
        words.Alignment = BoxContainer.AlignmentMode.Center;
        words.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        var act = UiTheme.Row(12);
        act.AddChild(UiKit.Picture("book-open", 39, UiTheme.Paper));
        act.AddChild(UiTheme.Label(Word("ui.i.act"), UiTheme.TileSize, true, UiTheme.Paper));
        if (step is { Act: > 0 }) act.AddChild(UiKit.Pips(step.Act - 1, 5, step.Act - 1));
        words.AddChild(act);
        var title = UiTheme.Label(step is null ? Word("ui.part.verhaal") : Word(step.Title), UiTheme.HeadingSize, true, UiTheme.Paper);
        title.ClipText = true;
        title.TextOverrunBehavior = TextServer.OverrunBehavior.TrimWordEllipsis;
        words.AddChild(title);
        row.AddChild(words);
        row.AddChild(step?.Start is { } start
            ? Kit.Main("path", Word("ui.menu.route"), () => { Mark(start.X, start.Y); _hud!.SetMenu(false); })
            : Kit.Main("play", Word("ui.menu.resume"), () => _hud!.SetMenu(false)));
        row.AddChild(UiKit.Knob("book-open", Word("ui.spelen.missions"), () => _hud!.OpenMenu("spelen", "verhaal")));
        return band;
    }
}
