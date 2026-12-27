using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Saving;

/// <summary>
/// A system whose <c>Load</c> would end what is under way for others: it takes over the share of one player and leaves
/// everybody else and the running world alone. Used when a guest brings their own progress into a session.
/// </summary>
public interface IAdoptsPlayer
{
    /// <param name="share">That player's part of this system's save.</param>
    void Adopt(PlayerId player, JsonObject share);
}
