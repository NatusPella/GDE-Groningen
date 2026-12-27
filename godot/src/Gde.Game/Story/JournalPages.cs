using Gde.Core;
using Gde.Game.Business;
using Gde.Story;

namespace Gde.Game.Story;

/// <summary>The story so far: what is next, and the steps already done, newest first.</summary>
public sealed class JournalPages(StorySystem story, StoryContent content, Func<TextKey, string> texts) : Pages(texts)
{
    private const int Shown = 40;

    public override string Title => T("story.ui.journal");

    public override IReadOnlyList<string> Tabs => [T("story.ui.now"), T("story.ui.past")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (tab == 0)
        {
            if (story.CurrentStep(Me) is not { } step) sheet.Line(T("story.ui.end"));
            else Entry(sheet, step);
            return sheet;
        }
        var count = 0;
        for (var i = content.Steps.Length - 1; i >= 0 && count < Shown; i--)
            if (story.IsDone(Me, content.Steps[i].Id))
            {
                Entry(sheet, content.Steps[i]);
                if (content.Steps[i].Done is { } done) sheet.Line(T(done));
                count++;
            }
        if (count == 0) sheet.Line(T("story.ui.nothing"));
        return sheet;
    }

    private void Entry(Sheet sheet, StepDef step)
    {
        sheet.Heading(T(step.Title));
        if (step.Lead is { } lead) sheet.Line(T(lead));
    }
}

/// <summary>After a mission failed: try again, with light help, or leave it behind.</summary>
public sealed class FailPages(StorySystem story, StoryContent content, Func<TextKey, string> texts, Action<string, bool> retry, Action close)
    : Pages(texts)
{
    /// <summary>The mission that failed and why.</summary>
    public string Step { get; set; } = "";
    public TextKey? Reason { get; set; }

    public override string Title => T("story.ui.failed");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (content.IndexOf(Step) is var i && i >= 0) sheet.Heading(T(content.Steps[i].Title));
        if (Reason is { } reason) sheet.Line(T(reason));
        sheet.Line("", new Choice(T("story.ui.retry"), Local: () => retry(Step, false)));
        sheet.Line(T("story.ui.help.explain"), new Choice(T("story.ui.retry.help"), Local: () => retry(Step, true)));
        if (story.CanSkip(Me)) sheet.Line(T("story.ui.skip.explain"), new Choice(T("story.ui.skip"), new SkipStoryStep(Me), Local: close));
        sheet.Line("", new Choice(T("story.ui.later"), Local: close));
        return sheet;
    }
}
