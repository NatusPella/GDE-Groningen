using Gde.Core;
using Gde.Game.Business;
using Gde.Progress;

namespace Gde.Game.Menu;

/// <summary>Zomerprogramma: the four lists, how far this player is and what comes next.</summary>
public sealed class PlaylistPages(PlaylistSystem lists, Func<PlayerId, string, bool> unlocked, Func<string, string?> achievement,
    Func<TextKey, string> texts) : Pages(texts)
{
    public override string Icon => "flag";
    public override string Title => T("playlist.title");
    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line(F("playlist.intro", PlaylistSystem.Reward));
        foreach (var list in PlaylistSystem.All)
        {
            var count = lists.Count(Me, list);
            sheet.Meter((double)count / list.Items.Length, F("playlist.row", T($"playlist.{list.Id}.name"), count, list.Items.Length));
            var next = Array.Find(list.Items, i => !unlocked(Me, i));
            if (next is not null && achievement(next) is { } name) sheet.Line(F("playlist.next", name));
        }
        return sheet;
    }
}
