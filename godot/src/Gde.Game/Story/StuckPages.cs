using Gde.Core;
using Gde.Game.Business;
using Gde.Story;

namespace Gde.Game.Story;

/// <summary>"Zit je vast?": to the goal, past the step, or nothing at all.</summary>
public sealed class StuckPages(PlayerId me, Func<TextKey, string> texts, Action bring, Action free, Action no, Action close) : Pages(texts)
{
    /// <summary>Whether the offer is to skip the step; else to be taken to its goal.</summary>
    public bool Skip { get; set; }

    public override string Title => T("story.stuck.title");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        // "no" first, so it has the focus: nothing moves by accident
        sheet.Line(T("story.stuck.explain"), new Choice(T("story.stuck.no"), Local: () => { no(); close(); }));
        sheet.Line("", Skip
            ? new Choice(T("story.ui.skip"), new SkipStoryStep(me), Local: close)
            : new Choice(T("story.stuck.bring"), Local: () => { bring(); close(); }));
        // the plain help of the menu entry: out of a wall or a ditch, to the closest road
        sheet.Line("", new Choice(T("story.stuck.free"), Local: () => { free(); close(); }));
        return sheet;
    }
}
