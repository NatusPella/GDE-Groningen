using Gde.Core;
using Gde.Game.Characters;
using Gde.Story;
using Gde.Ui;

namespace Gde.Game;

/// <summary>The start and result cards of this player's steps (Ui/Logic/ResultCard.cs); everybody sees their own.</summary>
public partial class Main
{
    // what this player chose in the running step, for the result card
    private string? _choice;

    private BigMoment? StepCard(IEvent happened)
    {
        var content = _session.StoryContent;
        switch (happened)
        {
            case StageStarted started when content.IndexOf(started.Step) is >= 0 and var i:
                // an errand starts by itself; only a step with something to say gets a card
                var card = ResultCard.Start(content.Steps[i], T);
                return card.Lines.Length == 0 ? null : card;
            case StepCompleted done when content.IndexOf(done.Step) is >= 0 and var at:
                var next = _session.Story.CurrentStep(Me);
                var area = next?.Start ?? next?.Stages.FirstOrDefault(s => s.At is not null)?.At;
                var choice = _choice;
                _choice = null;
                return ResultCard.Result(content.Steps[at], done, T, choice, next,
                    area is null ? null : Focus.DistanceTo(new WorldPos(area.X, area.Y)));
            // the banner of a failure says which mission it was
            case MissionFailed lost when content.IndexOf(lost.Step) is >= 0 and var which:
                var failed = BigMoment.Of(MomentKind.Failed, T(content.Steps[which].Title)).AsOutcomeOf(content.Steps[which]);
                return lost.Reason is { } why ? failed with { Line = why } : failed;
            default:
                return null;
        }
    }

    // the figures answer: a clap and a wave at a silent end, a clap at a choice. No words and no voice.
    private void React(IEvent happened)
    {
        if (happened is StepCompleted done && done.Player == Me && _session.StoryContent.IndexOf(done.Step) is >= 0 and var i
            && ResultCard.EndsSilently(_session.StoryContent.Steps[i]))
            _stage?.React(i % 2 == 0 ? CharacterAction.Wave : CharacterAction.Clap, 4);
        if (happened is ChoiceMade chosen && chosen.Player == Me) _stage?.React(CharacterAction.Clap, 2);
    }

    private void RememberChoice(IEvent happened)
    {
        if (happened is MissionFailed failed && failed.Player == Me) _choice = null;
        if (happened is not ChoiceMade chosen || chosen.Player != Me) return;
        foreach (var step in _session.StoryContent.Steps)
            foreach (var stage in step.Stages)
                foreach (var option in stage.Options)
                    if (option.Reply == chosen.Reply.Id)
                    {
                        _choice = T(option.Label);
                        return;
                    }
    }
}
