using Gde.Core;
using Gde.Game.Business;
using Gde.Story;

namespace Gde.Game.Story;

/// <summary>
/// The story diary of one player: what is next with the card of the running mission, every step done, the people met,
/// what is known and the chapters.
/// </summary>
public sealed class JournalPages(StorySystem story, StoryContent content, TalkContent talk, Func<BriefStage?> card, Action replay,
    Func<TextKey, string> texts, SideStories? sides = null,
    SideSightings? sightings = null) : Pages(texts)
{
    private string? _person;

    public override string Icon => "book-open";
    public override string Title => T("story.ui.journal");

    public override IReadOnlyList<string> Tabs =>
        [T("story.ui.now"), T("story.ui.past"), T("story.ui.people"), T("story.ui.clues"), T("story.ui.chapters"), T("story.ui.sides")];

    public override void Opened() => _person = null;

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        switch (tab)
        {
            case 0: Now(sheet); break;
            case 1: Past(sheet); break;
            case 2: People(sheet); break;
            case 3: Clues(sheet); break;
            case 4: Chapters(sheet); break;
            default: Sides(sheet); break;
        }
        if (sheet.Rows.Count == 0) sheet.Line(T("story.ui.nothing"));
        return sheet;
    }

    private bool Done(string step) => story.IsDone(Me, step);

    private void Now(Sheet sheet)
    {
        if (story.CurrentStep(Me) is not { } step)
        {
            sheet.Line(T("story.ui.end"));
            return;
        }
        Entry(sheet, step);
        if (card() is { } running)
            foreach (var (label, text) in new[] { ("story.ui.goal", running.Goal), ("story.ui.pressure", running.Pressure), ("story.ui.outcome", running.Outcome) })
                if (text is not null) sheet.Line(F(label, T(text)));
    }

    // newest first, under the chapter it belongs to
    private void Past(Sheet sheet)
    {
        string? chapter = null;
        for (var i = content.Steps.Length - 1; i >= 0; i--)
        {
            var step = content.Steps[i];
            if (step.Side || !Done(step.Id)) continue;
            var part = Array.Find(talk.Diary.Parts, p => p.Steps.Contains(step.Id));
            if (part is not null && part.Id != chapter)
            {
                chapter = part.Id;
                sheet.Heading(T(part.Title));
            }
            Entry(sheet, step);
            if (step.Done is { } said) sheet.Line(T(said));
        }
    }

    private void People(Sheet sheet)
    {
        var known = Diary.Known(talk.Diary, content, Done);
        if (known.Find(c => c.Id == _person) is { } who)
        {
            sheet.Line("", new Choice(T("story.ui.back"), Local: () => _person = null));
            sheet.Heading(T(who.Name));
            sheet.Portrait(who.Id);
            foreach (var text in new[] { who.Role, who.Bio, Diary.Relation(who, Done) })
                if (text is not null) sheet.Line(T(text));
            if (who.Quote is { } quote) sheet.Line(F("story.ui.quote", T(quote)));
            foreach (var fact in Diary.Facts(who, Done)) sheet.Line(F("story.ui.fact", T(fact.Label), T(fact.Text)));
            return;
        }
        foreach (var c in known)
            sheet.Line(c.Role is { } role ? F("story.ui.fact", T(c.Name), T(role)) : T(c.Name),
                new Choice(T("story.ui.more"), Local: () => _person = c.Id));
        var strangers = talk.Diary.Characters.Length - known.Count;
        if (strangers > 0) sheet.Line(F("story.ui.strangers", strangers));
    }

    private void Clues(Sheet sheet)
    {
        foreach (var clue in Diary.Clues(talk.Diary, Done).Reverse())
        {
            sheet.Heading(T(clue.Title));
            sheet.Line(T(clue.Text));
        }
    }

    private void Chapters(Sheet sheet)
    {
        foreach (var part in Diary.Parts(talk.Diary, Done, story.CurrentStep(Me)?.Id))
        {
            sheet.Heading(part.Date is { } date ? F("story.ui.fact", T(part.Title), T(date)) : T(part.Title));
            if (part.Why is { } why) sheet.Line(T(why));
            foreach (var line in part.Recap)
                if (line.After is null || Done(line.After)) sheet.Line(T(line.Text));
        }
        if (Done("M00")) sheet.Line(T("story.ui.opening"), new Choice(T("story.ui.replay"), Local: replay));
    }

    // the side stories: what each finished one left behind, and where the others begin
    private void Sides(Sheet sheet)
    {
        if (sides is null) return;
        var open = 0;
        var number = 0;
        foreach (var side in sides.All)
        {
            if (content.IndexOf(side.Id) is var i && i < 0) continue;
            var step = content.Steps[i];
            number++;
            if (!Done(side.Id))
            {
                open++;
                // an empty place in the list until you have been near
                if (sightings is not null && !sightings.Known(Me, side.Id, Done)) sheet.Line(F("story.ui.sides.empty", number));
                else sheet.Line(F("story.ui.sides.numbered", number,
                    step.Lead is { } lead ? F("story.ui.fact", T(step.Title), T(lead)) : T(step.Title)));
                continue;
            }
            sheet.Heading(F("story.ui.sides.numbered", number, T(step.Title)));
            if (side.Arc is { } arc) sheet.Line(F("story.ui.fact", T(arc), side.ArcIndex.ToString()));
            sheet.Line(F("story.ui.fact", T(side.Kind), T(side.Keepsake)));
            foreach (var text in new[] { side.Note, side.Twist, side.Heart, side.Message }) sheet.Line(T(text));
        }
        if (open > 0) sheet.Line(F("story.ui.sides.open", open));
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
    /// <summary>The setting that lets the game offer help.</summary>
    public Func<bool> OfferHelp { get; set; } = () => true;

    public override string Title => T("story.ui.failed");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (content.IndexOf(Step) is var i && i >= 0) sheet.Heading(T(content.Steps[i].Title));
        sheet.Line(T(Reason ?? new TextKey("story.ui.failed.noreason")));
        // a failed mission costs no money and no progress (missionstats.js FAIL_LOSS_LINE)
        sheet.Line(T("story.ui.failed.loss"));
        if (StepTips.For(Step, story.Failures(Me, Step)) is { } tip) sheet.Line(T(tip));
        // the first button has the focus, so one key tries again; after two failures that one is the help
        var again = new Choice(T("story.ui.retry"), Local: () => retry(Step, false));
        var helped = new Choice(T("story.ui.retry.help"), Local: () => retry(Step, true));
        if (Gde.Game.Feedback.Retry.OfferHelp(story.Failures(Me, Step), OfferHelp()))
        {
            sheet.Line(T("story.ui.help.offer"), helped);
            sheet.Line("", again);
        }
        else
        {
            sheet.Line(T("story.ui.retry.key"), again);
            sheet.Line(T("story.ui.help.explain"), helped);
        }
        if (story.CanSkip(Me)) sheet.Line(T("story.ui.skip.explain"), new Choice(T("story.ui.skip"), new SkipStoryStep(Me), Local: close));
        sheet.Line("", new Choice(T("story.ui.later"), Local: close));
        return sheet;
    }
}
