using Gde.Business;
using Gde.Core;

namespace Gde.Game.Business;

/// <summary>Start a contest against each other; open to every player.</summary>
public sealed class ContestPages(Func<TextKey, string> texts) : Pages(texts)
{
    public override string Title => T("contest.title");
    public override string Icon => "trophy";
    public override IReadOnlyList<string> Tabs => [T("contest.title")];

    /// <summary>The last word of a running contest, from its events: a guest has no more than that.</summary>
    public string? Standing { get; set; }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (Standing is { } now) sheet.Line(now);
        sheet.Line(T("contest.harvest"), new Choice(T("contest.start"), new StartContest(Me, false)));
        sheet.Line(T("contest.league"), new Choice(T("contest.start"), new StartContest(Me, true)));
        return sheet;
    }
}
