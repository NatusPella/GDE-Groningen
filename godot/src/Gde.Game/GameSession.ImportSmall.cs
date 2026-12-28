using Gde.Core;
using Gde.Saving;

namespace Gde.Game;

/// <summary>
/// The small parts of an old game (import level 5): the order of the cars at home, the discovered vehicles, the
/// records of the pigeon and where you come back. The heard moments of the day are read by the audio from the kept
/// export; reward ids of the old network game stay in that export, the simulation pays a reward once by itself.
/// </summary>
public sealed partial class GameSession
{
    private void TakeOverSmall(PlayerId player, ImportedGame game, int before, SimContext context)
    {
        var save = game.Unmodelled;
        foreach (var key in Strings(At(game.Personal["garageOntdekt"], "keys"))) Economy.Garage.Discover(player, key);
        HomeLife.ImportFront(player, Strings(At(save["thuis"], "front")));
        var pigeon = save["duif"];
        Craft.Pigeons.Import(player, Whole(At(pigeon, "best")), Whole(At(pigeon, "total")));

        // the old game continues at home, except in the middle of a mission or a job; only on the first import, so
        // that somebody who has played on since is not moved
        if (before == 0 && Word(save["ctx"]) is "home" or "free" && context.Find(player) is { } who)
            who.Position = new WorldPos(HomeStart.DoorX, HomeStart.DoorY);
    }
}
