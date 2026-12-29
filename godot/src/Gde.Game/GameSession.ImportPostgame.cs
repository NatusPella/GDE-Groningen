using Gde.Activities;
using Gde.Core;
using Gde.Saving;

namespace Gde.Game;

/// <summary>
/// The challenges after the story of an old game (save.postgame, import level 6). What counts here is which medal
/// tiers already paid out (#1469), so that no prize is paid twice. The invitation and hint flags of the old guide and
/// the upgrades of the snack wagon have no place here and stay in the export kept in the save.
/// </summary>
public sealed partial class GameSession
{
    // the id of an old challenge and the activities that are that challenge here
    private static readonly (string Old, string[] Here)[] OldChallenges =
    [
        ("bruggen", ["bruggenrace", "bruggen"]), ("fierljep", ["fierljep-duel"]), ("skutsje", ["skutsje"]), ("koe", ["koe"]),
    ];

    private void TakeOverPostgame(PlayerId player, ImportedGame game)
    {
        var postgame = game.Unmodelled["postgame"];
        if (Whole(At(postgame, "v")) != 1) return;
        var paid = At(postgame, "betaald");
        var cleared = Strings(At(postgame, "cleared")).ToHashSet();
        foreach (var (old, here) in OldChallenges)
        {
            game.Achievements.Challenges.TryGetValue(old, out var record);
            // a save from before "betaald" has been paid at least its best medal of every cleared challenge (postgame.js)
            var tier = paid is not null ? Whole(At(paid, old)) : cleared.Contains(old) ? record?.Medal ?? 0 : 0;
            foreach (var id in here)
            {
                Activities.ImportPaid(player, id, tier);
                // the race against Jelle had another name in the old game than its activity here
                if (record?.Best is { } best && id == "bruggenrace") Activities.ImportRecord(player, id, Difficulty.Normal, best, record.Medal, record.Runs);
            }
        }
    }
}
