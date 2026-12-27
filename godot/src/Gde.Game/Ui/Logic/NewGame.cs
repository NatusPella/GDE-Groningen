using Gde.Combat;
using Gde.Core;
using Gde.Wardrobe;

namespace Gde.Ui;

/// <summary>
/// The choices of a new game (newgamesetupui.js): difficulty, the flat, and who to play and how they look. All start at the
/// standard, so starting at once is fine. Per player, so in multiplayer everyone chooses for themselves.
/// </summary>
public sealed class NewGame(PlayerId player, WardrobeCatalog catalog)
{
    public Difficulty Difficulty { get; set; } = Difficulty.Standaard;

    /// <summary>The flat to rent (startwoning.js); the ids of <see cref="Homes"/>.</summary>
    public string Home { get; private set; } = Homes[0];
    public static readonly string[] Homes = ["toren", "galerij", "hoek", "dak"];
    public void NextHome() => Home = Homes[(Array.IndexOf(Homes, Home) + 1) % Homes.Length];

    /// <summary>Who to play and how they look: the character creator.</summary>
    public Creator Creator { get; } = new(catalog);

    /// <summary>What has to go to the simulation; an untouched look sends nothing, as when the creator is skipped.</summary>
    public IEnumerable<ICommand> Commands() => Creator.Commands(player);
}
