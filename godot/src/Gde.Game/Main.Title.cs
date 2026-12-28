using Gde.Core;
using Gde.Ui;
using Gde.Game.Ui;
using Gde.Places;
using Gde.Saving;
using Gde.Story;
using Gde.Transit;
using Godot;

namespace Gde.Game;

/// <summary>What the title screen, the loading screen and the small pause sheet need from the game.</summary>
public partial class Main
{
    // the Martinitoren (menuachtergrond.js)
    private const double TowerX = 213.81, TowerY = 9.9, TowerReach = 600;

    private bool _booted, _toTitle;
    private double _titleClock;
    private FreshStart? _fresh;

    // "Nieuw spel": the game as it was at the start, at home, also after another game
    private void StartFreshGame()
    {
        _fresh!.Apply(Me, "speler");
        AfterLoad();
        _wakeInside = false;
        (_walkX, _walkY, _walkZ) = (HomeStart.WalkX, HomeStart.WalkY, _session.World.GroundHeight(HomeStart.WalkX, HomeStart.WalkY));
        _heading = Math.PI / 2 - HomeStart.WalkAngle;
        _cameraYaw = AlongHomeFront;
        _walker.Rotation = new Vector3(0, (float)_heading, 0);
        Send(new MoveCommand(Me, Focus, HomeStart.WalkAngle));
    }

    /// <summary>"Hoofdmenu": keeps the game and takes only this player out of a session, then shows the title screen.</summary>
    public void ToTitle()
    {
        if (_hud is null) return;
        _hud.SetMenu(false);
        _sheet?.Close();
        _counter.Close();
        // as when closing: a host saves the world before handing it on, a guest first gets the own game back
        var guest = Guest;
        if (!guest) SaveNow();
        if (_lan is { Online: true }) _lan.Leave();
        if (guest) SaveNow();
        // a running film would lie over the title screen; "Doorgaan" plays it again
        _director?.Reset();
        _dialogue?.Reset();
        _toTitle = true;
    }

    private void SetupTitle(Hud hud)
    {
        hud.StepOf = StepOf;
        hud.Session = RunningSession;
    }

    // the story of that slot, read on the side: the running game is not touched
    private string? StepOf(int slot)
    {
        if (_session.Saves.Load(slot).Document?.State["systems"]?["story"] is not { } state) return null;
        try
        {
            var story = new StorySystem(_session.StoryContent, _session.Economy.Wallet, null!);
            story.Load(state);
            return story.CurrentStep(Me) is { } step ? T(step.Title) : null;
        }
        catch (Exception e)
        {
            GD.PushWarning($"title: the story of slot {slot} cannot be read: {e.Message}");
            return null;
        }
    }

    // behind the menu the camera circles the tower (menuPose); far from it, around where the player stands
    private void TitleCamera(double delta)
    {
        // once out of the session, and after the screens are the own player's again
        if (_toTitle && !Online && !_guestEntered && _hud is not null)
        {
            _toTitle = false;
            _hud.ShowTitle();
            _audio?.PlayTheme();
        }
        if (_hud?.Title is not { } title || !_ready) return;
        title.ShowWorld();
        _titleClock += delta;
        var near = Math.Abs(FocusX - TowerX) < TowerReach && Math.Abs(FocusY - TowerY) < TowerReach;
        var (cx, cy) = near ? (TowerX, TowerY) : (FocusX, FocusY);
        var t = _titleClock;
        var angle = 0.9 + t * 0.021;
        var radius = 150 + 18 * Math.Sin(t * 0.031);
        var ground = (float)_session.World.Terrain!.TerrainHeight(cx, cy);
        var px = cx + Math.Cos(angle) * radius;
        var py = cy + Math.Sin(angle) * radius;
        var (fx, fy) = ((cx - px) / radius, (cy - py) / radius);
        _camera.Fov = 52;
        _camera.Position = new Vector3((float)(px - _originX), ground + (float)(74 + 6 * Math.Sin(t * 0.047 + 1)), (float)(py - _originY));
        _camera.LookAt(new Vector3((float)(cx + fy * 38 - _originX), ground + 38, (float)(cy - fx * 38 - _originY)));
    }

    private PauseSession? RunningSession() => Running() is { } running ? running with { Place = PlaceName(FocusX, FocusY) } : null;

    private string? TownName(double x, double y) => _session.PlaceCatalog.TownNear(x, y) is { } town ? T(town.Name) : null;

    // the neighbourhood or village: "Groningen" alone says nothing
    private string? PlaceName(double x, double y)
    {
        var area = _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Neighbourhood, x, y)
            ?? _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.District, x, y);
        var name = area is null ? null : T(area.Name);
        if (name is not null && !name.StartsWith("Verspreide", StringComparison.Ordinal) && !name.StartsWith("Buitengebied", StringComparison.Ordinal)) return name;
        return _session.PlaceCatalog.TownNear(x, y) is { } town && T(town.Name) != "Groningen" ? T(town.Name) : null;
    }

    private static string JobSign(string job) =>
        job.Contains("taxi") ? "taxi" : job.Contains("bus") ? "bus" : job.Contains("pizza") ? "pizza"
        : job.Contains("post") || job.Contains("bezorg") || job.Contains("koerier") ? "package" : "tas";

    private static string GameSign(string id) =>
        id.StartsWith("golf", StringComparison.Ordinal) ? "golf" : id.StartsWith("padel", StringComparison.Ordinal) ? "racquet"
        : id.StartsWith("fish", StringComparison.Ordinal) ? "fish-simple" : id.StartsWith("regatta", StringComparison.Ordinal) ? "sailboat" : "todo";

    // the halts of the run this player drives: up to two behind, the next and a few further on
    private (string[] Names, int Next)? Halts()
    {
        if (_session.Trains is not { } trains || !trains.TryCab(Me, out var leg, out var along, out _)) return null;
        var calls = leg.Calls.Where(c => c.Station >= 0).ToList();
        var next = calls.FindIndex(c => c.Along > along + 5);
        if (next < 0) return null;
        var from = Math.Max(0, next - 2);
        var shown = calls.Skip(from).Take(6).Select(c => trains.Plan.Stations[c.Station].Name).ToArray();
        return (shown, next - from);
    }

    private PauseSession? Running()
    {
        if (_sideJobs?.Controller is { Working: true } job)
            return new(JobSign(job.View.Job), new("title.sheet.job"), job.NameOf(job.View.Job), new("title.sheet.job.note"), null,
                new("title.sheet.work"), "tas", () => _hud!.OpenMenu("spelen", "werk"), _driving, () => Send(new Gde.Economy.StopJobCommand(Me)))
            { Look = Looks.Job(job.View.Job) };
        if (_session.Trains?.Driving(Me) is { } speed)
            return new("trein", new("title.sheet.train"), T("title.sheet.train.title"), new("title.sheet.train.note"),
                Math.Abs(speed) < 2 ? null : new("title.sheet.train.why"),
                new("title.sheet.map"), "kaart", () => _nav!.OpenMap(), true, () => Send(new LeaveTrainCommand(Me)))
            { Halts = Halts() };
        if (_session.Activities.ActivityOf(Me) is { } id)
        {
            var football = id.StartsWith("football", StringComparison.Ordinal);
            var title = _session.Activities.RunOf(Me) is not null && _session.Activities.Data.Find(id)?.Title is { } name ? T(name) : T("title.sheet.game");
            return new(football ? "voetbal" : GameSign(id), new(football ? "title.sheet.football" : "title.sheet.game"), title,
                new(football ? "title.sheet.football.note" : "title.sheet.game.note"), null,
                new("title.sheet.activities"), "todo", () => _hud!.OpenMenu("spelen", "sport"), _driving, () => Send(new Gde.Activities.QuitActivity(Me)))
            { Look = Looks.Game(id) };
        }
        return null;
    }
}
