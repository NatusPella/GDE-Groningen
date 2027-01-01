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
    private (StoryRun? Run, int Stage, string? Step, PolicePhase Phase, int Stars, string? Pushed, string Progress, Gde.Game.SideJobs.SideJobGoal? Shift, bool Brief, string Travel, string Elsewhere) _goalKey;
    private GoalView? _goalView;
    private string _progress = "";
    private Gde.Game.SideJobs.SideJobGoal? _shift;
    private readonly StepBrief _brief = new();

    private string _travel = "";

    /// <summary>The line that offers the trip to a far goal; empty when there is none.</summary>
    public void Travel(string line) => _travel = line;

    /// <summary>The goal key: the reason of the current step shows again.</summary>
    public void Brief() => _brief.Recall();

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

    /// <summary>The banner of a failed mission has still to be seen.</summary>
    public bool FailurePending => _moments.FailurePending;

    /// <summary>The player is put somewhere else: what was about the old place goes.</summary>
    public void Jumped() => _moments.Jumped();

    /// <summary>For the test runs: a popup without the event that brings it.</summary>
    public void Show(BigMoment moment) => _moments.Add(moment);

    /// <summary>For the test runs: every two panels that lie over each other, and what lies over the player.</summary>
    public string Overlaps()
    {
        var panels = new List<(string Name, ScreenPanel At)>();
        foreach (var node in GetTree().GetNodesInGroup(UiZones.Panels).Concat(GetTree().GetNodesInGroup(UiZones.Yields)).Concat(_moment.GetChildren()))
            if (node is Godot.Control part && UiZones.Visible(part) && !UiZones.Waiting(part)
                && (part is Gde.Game.Map.Minimap map ? map.Footprint : part.GetGlobalRect()) is var at && at.HasArea())
                panels.Add(($"{part.GetType().Name}({(int)at.Position.X},{(int)at.Position.Y} {(int)at.Size.X}x{(int)at.Size.Y})",
                    new ScreenPanel(at.Position.X, at.Position.Y, at.Size.X, at.Size.Y)));
        var view = _moment.Size;
        var player = Overlap.Player(view.X, view.Y);
        var found = panels.Where(p => p.At.Over(player)).Select(p => p.Name + " over the player").ToList();
        for (var i = 0; i < panels.Count; i++)
        for (var j = i + 1; j < panels.Count; j++)
            if (panels[i].At.Over(panels[j].At)) found.Add($"{panels[i].Name} x {panels[j].Name}");
        return $"{panels.Count} panels on {view.X}x{view.Y}: {(found.Count == 0 ? "clear" : string.Join("; ", found))}";
    }

    /// <summary>Where on screen the thing to use is; null puts the key hint low in the middle.</summary>
    public void PromptAt(Godot.Vector2? at) => _view.PromptAt(at);

    private void ShowGoal(in HudInput input, double delta)
    {
        var story = _systems?.Story;
        var run = story?.MissionOf(_systems!.Player) ?? story?.ActivityOf(_systems!.Player);
        var step = story?.CurrentStep(_systems!.Player);
        // the pushed text carries the distance, which changes all the time: only used without a story
        var shift = run is null ? _shift : null;
        var pushed = run is null && step is null ? input.ObjectiveText : null;
        _brief.Tick(run?.Step.Id ?? step?.Id, delta, !_view.Visible);
        // every fact has one owner: the lead that the phone or the recap card shows is not in the goal bar as well
        var elsewhere = GetTree().GetFirstNodeInGroup(Phone.PhoneCard.Group) is Phone.PhoneCard card ? card.Said : "";
        if (_moments.Current is { Kind: MomentKind.Recap } recap) elsewhere += _texts[recap.Line];
        var key = (run, run?.Stage ?? 0, step?.Title, input.Phase, input.Stars, pushed, run is null ? "" : _progress, shift, _brief.Showing, _travel, elsewhere);
        if (key != _goalKey)
        {
            _goalKey = key;
            _elsewhere = elsewhere;
            _goalView = GoalFor(run, step, input, pushed, shift);
            // not over the police or a shift: only under the goal of the story
            if (_travel.Length > 0 && input.Stars == 0 && shift is null && _goalView is { } view)
                _goalView = view with { Sub = view.Sub.Length > 0 ? view.Sub + "\n" + _travel : _travel };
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
            var title = T(stage.Label ?? run.Step.Title);
            if (_brief.Showing && Why(run.Step) is { } why)
            {
                // the title of the step over what to do now: why comes first
                sub = why + (title == T(run.Step.Title) ? "" : "\n" + title) + (sub.Length > 0 ? "\n" + sub : "");
                title = T(run.Step.Title);
            }
            return new GoalView(HudIcon.Mission, title, sub, done, total, run.Step.Id);
        }
        if (shift is not null)
        {
            var (done, total) = HudText.Dots(shift.Done, shift.Total);
            return new GoalView(HudIcon.Goal, shift.Title, "", done, total);
        }
        if (step is not null) return new GoalView(HudIcon.Story, T(step.Title), _brief.Showing ? Why(step) ?? "" : "");
        var lines = HudText.GoalLines(pushed ?? "");
        if (lines.Length > 0) return new GoalView(HudIcon.Goal, lines[^1], "");
        return input.Objective is { } objective ? new GoalView(HudIcon.Goal, _texts[objective]) : null;
    }

    private string _elsewhere = "";

    // the first sentence of the lead, with who says it
    private string? Why(StepDef step) => step.Lead is { } lead && StepBrief.FirstSentence(T(lead)) is var first && !_elsewhere.Contains(first, StringComparison.Ordinal)
        ? (step.LeadSpeaker is { } who ? T(who) + ": " : "") + first : null;

    private string T(string key) => _texts[new TextKey(key)];
}
