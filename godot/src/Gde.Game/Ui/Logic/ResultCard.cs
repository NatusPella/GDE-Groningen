using Gde.Core;
using Gde.Story;

namespace Gde.Ui;

/// <summary>
/// The cards at the start and the end of a step: an errand is not a mission, and a card says which step it was, what
/// came of it and where to go next. Pure; the game gives the texts and the goal. Local to one player.
/// </summary>
public static class ResultCard
{
    /// <summary>A step with only walking and talking and no money: its card is small and short.</summary>
    public static bool Talk(StepDef step) => step.Reward == 0 && step.Kind == StepKind.Activity
        && step.Stages.All(s => s.Kind is StageKind.Scene or StageKind.Goto or StageKind.Choice);

    /// <summary>Whether the finish camera fits: a mission that ends on foot or behind the wheel, with no film after it.</summary>
    public static bool EndsWithoutFilm(StepDef step) => step.Kind == StepKind.Mission && step.Outro.Length == 0
        && step.Cues.All(c => c.When != CueWhen.After) && step.Stages.Length > 0 && step.Stages[^1].Kind != StageKind.Scene;

    /// <summary>A step with no film and no done line at its end: somebody waves or cheers instead.</summary>
    public static bool EndsSilently(StepDef step) => step.Outro.Length == 0 && step.Done is null && step.Stages.Length > 0
        && step.Stages[^1].Kind != StageKind.Scene && step.Cues.All(c => c.When != CueWhen.After);

    public static BigMoment Result(StepDef step, StepCompleted done, Func<string, string> text, string? choice, StepDef? next, double? nextMetres)
    {
        var mission = step.Kind == StepKind.Mission;
        var card = new BigMoment(MomentKind.Passed, new("ui.moment.passed.head"), new("ui.moment.passed.line"), text(step.Title), done.Reward)
        {
            SmallKey = new(mission ? "ui.moment.passed.small" : "ui.moment.errand.small"),
            Brief = Talk(step),
        };
        if (card.Brief) return card;
        var lines = new List<string>(4);
        if ((done.Done?.Id ?? step.Done) is { } said) lines.Add(text(said));
        if (choice is not null) lines.Add(string.Format(text("ui.moment.choice"), choice));
        if (done.Seconds > 0)
        {
            var clock = TimeSpan.FromSeconds(Math.Round(done.Seconds));
            var line = string.Format(text("story.ui.stats.time"), $"{(int)clock.TotalMinutes}:{clock.Seconds:00}");
            if (done.Hurt >= 1) line += "   " + string.Format(text("story.ui.stats.hurt"), (int)Math.Min(100, Math.Round(done.Hurt)));
            lines.Add(line);
        }
        if (next is not null)
            lines.Add(nextMetres is { } m ? string.Format(text("ui.moment.next.far"), text(next.Title), Far(m)) : string.Format(text("ui.moment.next"), text(next.Title)));
        return (card with { Lines = [.. lines] }).AsOutcomeOf(step);
    }

    public static BigMoment Start(StepDef step, Func<string, string> text)
    {
        var mission = step.Kind == StepKind.Mission;
        // only what nothing else says: the goal bar names the step and its stage, the phone tells the lead
        var first = step.Stages.FirstOrDefault();
        var why = mission && first?.Card?.Goal is { } goal && (first.Label is not { } label || text(goal) != text(label)) ? text(goal) : null;
        return new BigMoment(MomentKind.Started, new("ui.moment.started.head"), new("ui.moment.started.line"), text(step.Title), step.Reward)
        {
            SmallKey = new(mission ? "ui.moment.started.small" : "ui.moment.started.errand"),
            Brief = !mission,
            Lines = why is null ? [] : [why],
        };
    }

    /// <summary>A distance as a card says it.</summary>
    public static string Far(double metres) => metres < 950 ? $"{Math.Round(metres / 10) * 10:0} m"
        : (metres / 1000).ToString("0.0", DutchCulture.Culture) + " km";
}
