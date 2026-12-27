using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;

namespace Gde.Server;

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
    public IReadOnlyDictionary<string, PlayerId> Seats => _seats;
    public int NextPlayerId => _seats.Count == 0 ? 1 : _seats.Values.Max(p => p.Value) + 1;

    public void Tick(SimContext context) { }

    /// <summary>Notes the seat of every welcome that goes out; Gde.Net does not show its seats otherwise.</summary>
    public ITransport Watch(ITransport transport) => new Watched(this, transport);

    private void Sent(ReadOnlySpan<byte> data)
    {
        if (!Protocol.TryOpen(data, out var type, out var r) || type != PacketType.Welcome || (RejectReason)r.Byte() != RejectReason.None) return;
        r.U32();
        r.U32();
        var player = r.Player();
        var token = r.String(64);
        if (!r.Failed && token.Length > 0) _seats[Protocol.HashToken(token)] = player;
    }

    public JsonNode Save()
    {
        var seats = new JsonObject();
        foreach (var (hash, player) in _seats) seats[hash] = player.Value;
        return new JsonObject { ["code"] = Code, ["session"] = SessionId, ["seats"] = seats };
    }

    public void Load(JsonNode data)
    {
        Code = data["code"]!.GetValue<string>();
        SessionId = data["session"]!.GetValue<string>();
        _seats.Clear();
        foreach (var (hash, player) in data["seats"]!.AsObject()) _seats[hash] = new PlayerId(player!.GetValue<int>());
    }

    private sealed class Watched(ServerState state, ITransport inner) : ITransport
    {
        public bool IsOpen => inner.IsOpen;
        public int Buffered => inner.Buffered;

        public bool Send(ReadOnlySpan<byte> data)
        {
            state.Sent(data);
            return inner.Send(data);
        }

        public bool TryReceive(out byte[] data) => inner.TryReceive(out data);
        public void Close() => inner.Close();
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
