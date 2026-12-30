using Gde.Core;
using Gde.Game.Business;
using Gde.Story;
using Gde.Ui;
using Choice = Gde.Game.Business.Choice;

namespace Gde.Game.Story;

/// <summary>The optional steps the player has come by and still has to do, nearest first, and back to the main story.</summary>
public sealed class ErrandPages(StorySystem story, StoryContent content, Func<TextKey, string> texts, Action chosen, Func<WorldPos> from) : Pages(texts)
{
    private bool _all;

    public override string Title => T("ui.story.errands");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line("", new Choice(T("ui.story.main"), new PickStoryStep(Me, null), Local: chosen));
        var reached = story.CurrentStep(Me) is { } current ? content.IndexOf(current.Id) : content.Steps.Length;
        var errands = ErrandList.Of(content.Steps, reached, id => story.IsDone(Me, id), from());
        var shown = _all ? errands.Count : Math.Min(ErrandList.Short, errands.Count);
        for (var i = 0; i < shown; i++)
        {
            var (step, metres) = errands[i];
            var label = T(step.Title);
            if (metres is { } m) label += " · " + ResultCard.Far(m);
            if (step.Reward > 0) label += " · " + UiFormat.Money(step.Reward);
            sheet.Line("", new Choice(label, new PickStoryStep(Me, step.Id), Local: chosen));
        }
        if (shown < errands.Count) sheet.Line("", new Choice(string.Format(T("ui.story.errands_more"), errands.Count - shown), Local: () => _all = true));
        if (errands.Count == 0) sheet.Line(T("ui.story.errands_none"));
        return sheet;
    }
}
