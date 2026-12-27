using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Server;

/// <summary>
/// What a host change carries beside the simulation, kept in the save so a restart is a resume: the room
/// code, the session and who owns which seat (hashes of the session tokens only).
/// </summary>
public sealed class ServerState : ISystem
{
    private readonly Dictionary<string, PlayerId> _seats = [];

    public string Key => "server.seats";

    public string Code { get; set; } = "";
    public string SessionId { get; set; } = "";
    /// <summary>Where the seats of the running session are; until then the loaded ones stand.</summary>
    public Func<HostSession>? Session { get; set; }

    public IReadOnlyDictionary<string, PlayerId> Seats => Session?.Invoke().Seats ?? _seats;
    public int NextPlayerId => Seats.Count == 0 ? 1 : Seats.Values.Max(p => p.Value) + 1;

    public void Tick(SimContext context) { }

    public JsonNode Save()
    {
        var seats = new JsonObject();
        foreach (var (hash, player) in Seats) seats[hash] = player.Value;
        return new JsonObject { ["code"] = Session?.Invoke().Password ?? Code, ["session"] = SessionId, ["seats"] = seats };
    }

    public void Load(JsonNode data)
    {
        Code = data["code"]!.GetValue<string>();
        SessionId = data["session"]!.GetValue<string>();
        _seats.Clear();
        foreach (var (hash, player) in data["seats"]!.AsObject()) _seats[hash] = new PlayerId(player!.GetValue<int>());
    }
}

/// <summary>
/// Gives the first player of an empty world a place; a LAN host has its own player for that. Others are
/// placed beside somebody by the host rules of the game.
/// </summary>
public sealed class StartPlace(WorldPos start) : ISystem
{
    public string Key => "server.start";

    public void Tick(SimContext context)
    {
        Player? waiting = null;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var p = players[i];
            if (!p.Connected) continue;
            if (p.Position != default) return;
            waiting ??= p;
        }
        if (waiting is not null) waiting.Position = start;
    }
}
