using Gde.Core;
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

    private string? _loadingPlace;
    private bool _resumed;
    private double _titleClock;

    private void SetupTitle(Hud hud)
    {
        hud.StepOf = StepOf;
        hud.Session = RunningSession;
        hud.GameLoaded += () =>
        {
            _resumed = true;
            var at = _session.Simulation.Find(Me)?.Position ?? default;
            _loadingPlace = _session.PlaceCatalog.TownNear(at.X, at.Y) is { } town ? T(town.Name) : null;
        };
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

    private PauseSession? RunningSession()
    {
        if (_sideJobs?.Controller is { Working: true } job)
            return new("tas", new("title.sheet.job"), job.NameOf(job.View.Job), new("title.sheet.job.note"), null,
                new("title.sheet.work"), "tas", () => _hud!.OpenMenu("spelen", "werk"), _driving, () => Send(new Gde.Economy.StopJobCommand(Me)));
        if (_session.Trains?.Driving(Me) is { } speed)
            return new("trein", new("title.sheet.train"), T("title.sheet.train.title"), new("title.sheet.train.note"),
                Math.Abs(speed) < 2 ? null : new("title.sheet.train.why"),
                new("title.sheet.map"), "kaart", () => _nav!.OpenMap(), true, () => Send(new LeaveTrainCommand(Me)));
        if (_session.Activities.ActivityOf(Me) is { } id)
        {
            var football = id.StartsWith("football", StringComparison.Ordinal);
            var title = _session.Activities.RunOf(Me) is not null && _session.Activities.Data.Find(id)?.Title is { } name ? T(name) : T("title.sheet.game");
            return new(football ? "voetbal" : "todo", new(football ? "title.sheet.football" : "title.sheet.game"), title,
                new(football ? "title.sheet.football.note" : "title.sheet.game.note"), null,
                new("title.sheet.activities"), "todo", () => _hud!.OpenMenu("spelen", "sport"), _driving, () => Send(new Gde.Activities.QuitActivity(Me)));
        }
        return null;
    }
}
