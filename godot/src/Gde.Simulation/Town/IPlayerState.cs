using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Town;

/// <summary>What a guest needs of a system to fill its own screens: the state of one player, out and in.</summary>
public interface IPlayerState
{
    string Key { get; }
    JsonNode? Describe(PlayerId player);
    void Mirror(PlayerId player, JsonNode? state);
}
