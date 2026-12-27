using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Moves;

/// <summary>A player picks the colour the others see them in, from the fixed set of game/js/coopidentiteit.js.</summary>
public sealed record SetColourCommand(PlayerId Player, int Colour) : ICommand;

public sealed class ColourSystem : ISystem
{
    /// <summary>Red, green, blue as 0xRRGGBB; the text of number n is colour.n.</summary>
    public static readonly int[] Colours = [0x4fb3ff, 0x5bd6a0, 0xf2b134, 0xff9a62, 0xff7ab8, 0xb78cff, 0xe86a6a, 0x6fd3e0];

    private readonly Dictionary<PlayerId, int> _chosen = [];

    public string Key => "multiplayer.colour";

    /// <summary>The chosen number, or one that follows from the seat.</summary>
    public int Of(PlayerId player) => _chosen.TryGetValue(player, out var c) ? c : (player.Value - 1 + Colours.Length * 2) % Colours.Length;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is SetColourCommand { Colour: var c } set && c >= 0 && c < Colours.Length) _chosen[set.Player] = c;
    }

    public void Tick(SimContext context) { }

    public void Reset() => _chosen.Clear();

    public JsonNode Save()
    {
        var saved = new JsonObject();
        foreach (var (player, colour) in _chosen) saved[player.Value.ToString(CultureInfo.InvariantCulture)] = colour;
        return saved;
    }

    public void Load(JsonNode data)
    {
        _chosen.Clear();
        if (data is not JsonObject players) return;
        foreach (var (key, value) in players)
            if (int.TryParse(key, CultureInfo.InvariantCulture, out var id) && value is JsonValue v && int.TryParse(v.ToJsonString(), out var c)
                && c >= 0 && c < Colours.Length)
                _chosen[new PlayerId(id)] = c;
    }
}
