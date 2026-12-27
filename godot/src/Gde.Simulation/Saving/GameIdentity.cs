using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Saving;

/// <summary>Which game this is, kept in its saves, so that one game never autosaves over another.</summary>
public sealed class GameIdentity : ISystem
{
    private string? _id;

    public string Key => "game.identity";
    public string Id => _id ??= Guid.NewGuid().ToString("N");

    /// <summary>From here on this is a game of its own.</summary>
    public void Renew() => _id = null;

    /// <summary>The identity a saved state holds, or null.</summary>
    public static string? Of(JsonObject state) =>
        state["systems"]?["game.identity"]?["id"] is JsonValue v && v.TryGetValue(out string? id) ? id : null;

    public void Tick(SimContext context) { }

    public JsonNode? Save() => _id is null ? null : new JsonObject { ["id"] = _id };

    public void Load(JsonNode data) => _id = data["id"] is JsonValue v && v.TryGetValue(out string? id) ? id : null;

    public void Reset() => _id = null;
}
