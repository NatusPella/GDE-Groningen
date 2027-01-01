using Gde.Activities;
using Gde.Core;
using Gde.Game.Privacy;
using Gde.Story;
using Godot;
using System.Linq;

namespace Gde.Game;

/// <summary>What the play statistics hear of the game (docs/TELEMETRIE.md): only what this player did, ids only.</summary>
public partial class Main
{
    private void SetupPlayReport()
    {
        var (session, me) = (_session, Me);
        GameTelemetry.Texts = _texts;
        GameTelemetry.AtTitle = () => IsInstanceValid(_hud) && _hud!.Title is not null && _loading is null;
        GameTelemetry.Playing = () => IsInstanceValid(this) && _ready && _hud is { MenuOpen: false, Title: null } && !(_director?.Filming ?? false)
            && Godot.DisplayServer.WindowIsFocused();
        GameTelemetry.Step = () => session.Story.CurrentStep(me)?.Id;
        GameTelemetry.Game = () => session.Identity.Id;
        GameTelemetry.Group = () => (_lan is { Online: true }, Math.Max(1, session.Simulation.Players.Count(p => p.Connected)));
        GameTelemetry.Quality = () => IsInstanceValid(this) ? _atmosphere.Quality.ToString().ToLowerInvariant() : null;
        // deferred: the loaded game is on screen then
        var hud = _hud!;
        hud.GameLoaded += () => Callable.From(() =>
        {
            if (hud.LoadStarted is { } start) GameTelemetry.SaveLoaded(start);
        }).CallDeferred();
    }

    private void ReportPlay(IEvent happened)
    {
        switch (happened)
        {
            case StageStarted { Stage: 0 } s when s.Player == Me: ReportStep("started", s.Step); break;
            case StepCompleted s when s.Player == Me: ReportStep("completed", s.Step); break;
            case MissionFailed s when s.Player == Me: ReportStep("failed", s.Step); break;
            case ActivityStarted a when a.Player == Me: GameTelemetry.Track("activity_started", ("activity", a.Activity)); break;
            case ActivityFinished a when a.Player == Me: GameTelemetry.Track("activity_finished", ("activity", a.Activity)); break;
        }
    }

    // the story can announce the start of a step twice; a new try after a failure counts again
    private string? _reportedStart;

    private void ReportStep(string what, string step)
    {
        if (what == "started" && step == _reportedStart) return;
        _reportedStart = what == "started" ? step : null;
        var name = _session.StoryWorld.Sides.Find(step) is null ? "step_" + what
            : what == "completed" ? "side_story_finished" : "side_story_" + what;
        GameTelemetry.Track(name, ("step", step));
    }

    private void ReportCommand(ICommand command)
    {
        if (command is SkipStoryStep skip && skip.Player == Me && _session.Story.CanSkip(Me))
            GameTelemetry.Track("step_skipped", ("step", _session.Story.CurrentStep(Me)?.Id));
    }
}
