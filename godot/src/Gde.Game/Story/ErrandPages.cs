using Gde.Core;
using Gde.Game.Business;
using Gde.Story;

namespace Gde.Game.Story;

/// <summary>The optional steps the player has come by, and back to the main story.</summary>
public sealed class ErrandPages(StorySystem story, StoryContent content, Func<TextKey, string> texts, Action chosen) : Pages(texts)
{
    public override string Title => T("ui.story.errands");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line("", new Choice(T("ui.story.main"), new PickStoryStep(Me, null), Local: chosen));
        var steps = content.Steps;
        var reached = story.CurrentStep(Me) is { } current ? content.IndexOf(current.Id) : steps.Length;
        for (var i = 0; i < Math.Min(reached + 1, steps.Length); i++)
        {
            var step = steps[i];
            if (step.Optional && !step.Side) sheet.Line("", new Choice(T(step.Title), new PickStoryStep(Me, step.Id), Local: chosen));
        }
        if (sheet.Rows.Count == 1) sheet.Line(T("ui.story.errands_none"));
        return sheet;
    }
}
