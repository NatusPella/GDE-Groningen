using Gde.Core;
using Gde.Game.Business;
using Gde.Progress;
using Gde.Story;

namespace Gde.Game.Progress;

/// <summary>The card "Waar waren we?" after picking a saved game up again; the player's own, only when playing alone.</summary>
public sealed class RecapPages(Recap card, Func<TextKey, string> texts) : Pages(texts)
{
    /// <summary>The card for where this player is in the story; null when there is nothing to say.</summary>
    public static Recap? For(StorySystem story, StoryContent content, DiaryData diary, PlayerId player, Func<TextKey, string> texts)
    {
        if (story.CurrentStep(player) is not { } step) return null;
        var last = content.Steps.LastOrDefault(s => !s.Optional && !s.Side && story.IsDone(player, s.Id));
        if (last is null) return null;   // a game that has only just begun
        var part = diary.Parts.FirstOrDefault(p => p.Steps.Contains(step.Id));
        return RecapCard.Build(part?.Why is { } why ? texts(new TextKey(why)) : null, texts(new TextKey(last.Title)),
            texts(new TextKey(step.Lead ?? step.Title)));
    }

    public override string Icon => "flag";
    public override string Title => T("progressui.recap.title");
    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (card.Why.Length > 0) { sheet.Heading(T("progressui.recap.why")); sheet.Line(card.Why); }
        if (card.Last.Length > 0) { sheet.Heading(T("progressui.recap.last")); sheet.Line(card.Last); }
        sheet.Heading(T("progressui.recap.now"));
        sheet.Line(card.Now);
        return sheet;
    }
}
