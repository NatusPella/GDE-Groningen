using Gde.Core;
using Gde.Police;
using Gde.Story;
using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// What the goal bar says: the police while they are after you (route B), else a mission of this player,
/// else the shift of a side job, else the next step of the story. A guest has no story of its own and shows what the game pushes.
/// </summary>
public partial class Hud
{
    private (StoryRun? Run, int Stage, string? Step, PolicePhase Phase, int Stars, string? Pushed, string Progress, Gde.Game.SideJobs.SideJobGoal? Shift) _goalKey;
    private GoalView? _goalView;
    private string _progress = "";
    private Gde.Game.SideJobs.SideJobGoal? _shift;

    /// <summary>What the running mission counts: how far, how long still and what the damage costs.</summary>
    public void Progress(string text) => _progress = text;

    /// <summary>
    /// The wheel takes the whole screen; a vote, an arrest or loading only hold the big moments back.
    /// </summary>
    public void Busy(bool wheel, bool other)
    {
        _view.Modulate = wheel ? Godot.Colors.Transparent : Godot.Colors.White;
        _moment.Blocked = wheel || other;
    }

    /// <summary>The player is put somewhere else: what was about the old place goes.</summary>
    public void Jumped() => _moments.Jumped();

    /// <summary>The world is there: nothing says it is still loading.</summary>
    public void Loaded() => _model.Notices.Drop("ui.loading");

    /// <summary>Where on screen the thing to use is; null puts the key hint low in the middle.</summary>
    public void PromptAt(Godot.Vector2? at) => _view.PromptAt(at);

    private void ShowGoal(in HudInput input)
    {
        var story = _systems?.Story;
        var run = story?.MissionOf(_systems!.Player) ?? story?.ActivityOf(_systems!.Player);
        var step = story?.CurrentStep(_systems!.Player);
        // the pushed text carries the distance, which changes all the time: only used without a story
        var shift = run is null ? _shift : null;
        var pushed = run is null && step is null ? input.ObjectiveText : null;
        var key = (run, run?.Stage ?? 0, step?.Title, input.Phase, input.Stars, pushed, run is null ? "" : _progress, shift);
        if (key != _goalKey)
        {
            _goalKey = key;
            _goalView = GoalFor(run, step, input, pushed, shift);
        }
        _view.SetGoal(_goalView);
    }

    private GoalView? GoalFor(StoryRun? run, StepDef? step, in HudInput input, string? pushed, Gde.Game.SideJobs.SideJobGoal? shift)
    {
        if (input.Stars > 0)
            return new GoalView(HudIcon.Police, T(input.Phase == PolicePhase.Search ? "hud.police.hide" : "hud.police.shake"));
        if (run is not null)
        {
            var stage = run.Current;
            var sub = _progress;
            if (stage is { Kind: StageKind.Choice, Question: { } question })
                sub += (sub.Length > 0 ? "\n" : "") + T(question) + string.Concat(stage.Options.Select((o, i) => $"\n{i + 1}. {T(o.Label)}"));
            var (done, total) = HudText.Dots(run.Stage, run.Step.Stages.Length);
            return new GoalView(HudIcon.Mission, T(stage.Label ?? run.Step.Title), sub, done, total);
        }
        if (shift is not null)
        {
            var (done, total) = HudText.Dots(shift.Done, shift.Total);
            return new GoalView(HudIcon.Goal, shift.Title, "", done, total);
        }
        if (step is not null) return new GoalView(HudIcon.Story, T(step.Title));
        var lines = HudText.GoalLines(pushed ?? "");
        if (lines.Length > 0) return new GoalView(HudIcon.Goal, lines[^1], "");
        return input.Objective is { } objective ? new GoalView(HudIcon.Goal, _texts[objective]) : null;
    }

    private string T(string key) => _texts[new TextKey(key)];
}
