using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Wardrobe;
using Sim = Gde.Core.Simulation;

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

/// <summary>
/// The game as it was before anybody played. "Nieuw spel" goes back to it, so that a game started after another one
/// (by way of "Hoofdmenu") begins with the starting money and nothing of the old one.
/// </summary>
public sealed class FreshStart(Sim simulation)
{
    // as text, so that loading it reads the numbers as from a file
    private readonly string _state = simulation.Save().ToJsonString();

    public void Apply(PlayerId player, string name)
    {
        simulation.Load(JsonNode.Parse(_state)!.AsObject());
        simulation.Join(player, name);
    }
}
