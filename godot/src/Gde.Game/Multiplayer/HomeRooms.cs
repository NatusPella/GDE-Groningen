using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>Somebody asks another into their own home; asking again after a no is free.</summary>
public sealed record InviteHomeCommand(PlayerId Player, PlayerId To) : ICommand;

/// <summary>Walking into a home with a room of its own: Owner is whose home it is, 0 for a home of the story.</summary>
public sealed record EnterHomeRoom(PlayerId Player, int Owner, string Home) : ICommand;

public sealed record LeaveHomeRoom(PlayerId Player) : ICommand;

/// <summary>Where somebody stands inside that room, in the metres of its plan.</summary>
public sealed record MoveHomeRoom(PlayerId Player, double X, double Z, double Heading, double Speed) : ICommand;

public sealed record HomeInvited(PlayerId Player, PlayerId From) : IEvent;

/// <summary>A home room: Owner 0 is a home of the story, the same room for every visitor.</summary>
public readonly record struct HomeRoomKey(int Owner, string Home);

public readonly record struct HomeRoomPose(double X, double Z, double Heading, double Speed);

/// <summary>
/// Who is inside which home and who may come in. The room of a home is drawn over the street (HomeRoomView), so
/// this is what tells the others that somebody is not in the street and where they stand in the room. Coming in at
/// somebody else's needs their invitation; no host has a say in it (ADR 0069). An invitation lasts until either of
/// the two leaves the session.
/// </summary>
public sealed class HomeRoomSystem : ISystem
{
    public const int MaxHomeName = 40;
    /// <summary>The room of a safehouse: this and then its area.</summary>
    public const string SafeRoom = "safe:";
    private const double Reach = 100;

    private sealed class Inside
    {
        public HomeRoomKey Room;
        public HomeRoomPose Pose;
    }

    private readonly Dictionary<int, Inside> _inside = [];
    // owner and guest
    private readonly HashSet<(int Owner, int Guest)> _invited = [];

    /// <summary>Whether this player bought the safehouse of an area: nobody else has a room there.</summary>
    public Func<PlayerId, string, bool> OwnsSafehouse { get; set; } = (_, _) => true;

    private bool Exists(EnterHomeRoom enter) => !enter.Home.StartsWith(SafeRoom, StringComparison.Ordinal)
        || enter.Owner != 0 && OwnsSafehouse(new PlayerId(enter.Owner), enter.Home[SafeRoom.Length..]);

    public string Key => "multiplayer.homerooms";

    public HomeRoomKey? RoomOf(PlayerId player) => _inside.TryGetValue(player.Value, out var at) ? at.Room : null;

    public bool TryGetPose(PlayerId player, out HomeRoomPose pose)
    {
        pose = _inside.TryGetValue(player.Value, out var at) ? at.Pose : default;
        return at is not null;
    }

    /// <summary>May this player walk into the home of the owner: their own, a home of the story, or invited.</summary>
    public bool MayEnter(PlayerId player, int owner) => owner == 0 || owner == player.Value || _invited.Contains((owner, player.Value));

    public void Handle(ICommand command, SimContext context)
    {
        if (context.Find(command.Player) is not { Connected: true }) return;
        switch (command)
        {
            case InviteHomeCommand invite when invite.To != invite.Player && context.Find(invite.To) is { Connected: true }:
                _invited.Add((invite.Player.Value, invite.To.Value));
                context.Publish(new HomeInvited(invite.To, invite.Player));
                break;
            case EnterHomeRoom enter when enter.Home is { Length: > 0 and <= MaxHomeName } && MayEnter(enter.Player, enter.Owner) && Exists(enter):
                _inside[enter.Player.Value] = new Inside { Room = new HomeRoomKey(enter.Owner, enter.Home) };
                break;
            case LeaveHomeRoom: _inside.Remove(command.Player.Value); break;
            case MoveHomeRoom move when _inside.TryGetValue(move.Player.Value, out var at):
                if (Math.Abs(move.X) > Reach || Math.Abs(move.Z) > Reach) return;
                at.Pose = new HomeRoomPose(move.X, move.Z, move.Heading, Math.Clamp(move.Speed, 0, 10));
                break;
        }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) Forget(left.Player.Value);
        else if (happened is PlayerVotedOut voted) Forget(voted.Player.Value);
    }

    // apart from On: the lambda would make every event allocate
    private void Forget(int gone)
    {
        _inside.Remove(gone);
        _invited.RemoveWhere(i => i.Owner == gone || i.Guest == gone);
    }

    // for the player who takes the session over (and for a joiner): without it a visitor would be put out
    public JsonNode? Save() => _inside.Count == 0 && _invited.Count == 0 ? null : new JsonObject
    {
        ["rooms"] = new JsonArray([.. _inside.OrderBy(p => p.Key).Select(p => (JsonNode)new JsonArray(p.Key, p.Value.Room.Owner, p.Value.Room.Home))]),
        ["invited"] = new JsonArray([.. _invited.Order().Select(i => (JsonNode)new JsonArray(i.Owner, i.Guest))]),
    };

    public void Load(JsonNode data)
    {
        foreach (var room in data["rooms"] as JsonArray ?? [])
            _inside[room![0]!.GetValue<int>()] = new Inside { Room = new HomeRoomKey(room[1]!.GetValue<int>(), room[2]!.GetValue<string>()) };
        foreach (var invite in data["invited"] as JsonArray ?? [])
            _invited.Add((invite![0]!.GetValue<int>(), invite[1]!.GetValue<int>()));
    }

    public void Reset()
    {
        _inside.Clear();
        _invited.Clear();
    }

    /// <summary>The picture for a guest, who runs no systems.</summary>
    public void Capture(RecordWriter records)
    {
        foreach (var (player, at) in _inside)
        {
            var w = records.Begin(player);
            w.I32(at.Room.Owner);
            w.String(at.Room.Home);
            w.F32((float)at.Pose.X);
            w.F32((float)at.Pose.Z);
            w.F32((float)at.Pose.Heading);
            w.F32((float)at.Pose.Speed);
        }
        foreach (var (owner, guest) in _invited) records.Begin((long)owner << 32 | (uint)guest);
    }

    public void MirrorClear() => Reset();

    public void Mirror(long id, ReadOnlySpan<byte> data)
    {
        if (id >> 32 != 0)
        {
            _invited.Add(((int)(id >> 32), (int)id));
            return;
        }
        var r = new PacketReader(data);
        var owner = r.I32();
        var home = r.String();
        _inside[(int)id] = new Inside { Room = new HomeRoomKey(owner, home), Pose = new HomeRoomPose(r.F32(), r.F32(), r.F32(), r.F32()) };
    }
}

internal sealed class HomeRoomSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.homerooms";

    public string Key => Key_;

    public void Capture(RecordWriter records) => session.HomeRooms.Capture(records);
}
