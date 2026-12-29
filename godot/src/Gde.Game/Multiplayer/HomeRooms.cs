using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>Somebody asks another into their own home; asking again after a no is free.</summary>
public sealed record InviteHomeCommand(PlayerId Player, PlayerId To) : ICommand;

public sealed record HomeInvited(PlayerId Player, PlayerId From) : IEvent;

/// <summary>
/// Who may come into whose home. Coming in at somebody else's needs their invitation; no host has a say in it
/// (ADR 0069). An invitation lasts until either of the two leaves the session. Where somebody stands inside is
/// HomePresenceSystem's.
/// </summary>
public sealed class HomeRoomSystem : ISystem
{
    /// <summary>The room of a safehouse: this and then its area.</summary>
    public const string SafeRoom = "safe:";

    // owner and guest
    private readonly HashSet<(int Owner, int Guest)> _invited = [];

    public string Key => "multiplayer.homerooms";

    /// <summary>May this player walk into the home of the owner: their own or invited.</summary>
    public bool MayEnter(PlayerId player, int owner) => owner == player.Value || _invited.Contains((owner, player.Value));

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not InviteHomeCommand invite || invite.To == invite.Player) return;
        if (context.Find(invite.Player) is not { Connected: true } || context.Find(invite.To) is not { Connected: true }) return;
        _invited.Add((invite.Player.Value, invite.To.Value));
        context.Publish(new HomeInvited(invite.To, invite.Player));
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) Forget(left.Player.Value);
        else if (happened is PlayerVotedOut voted) Forget(voted.Player.Value);
    }

    // apart, so that the lambda costs nothing on the events that are none of its business
    private void Forget(int gone) => _invited.RemoveWhere(i => i.Owner == gone || i.Guest == gone);

    // for the player who takes the session over (and for a joiner)
    public JsonNode? Save() => _invited.Count == 0 ? null : new JsonObject
    {
        ["invited"] = new JsonArray([.. _invited.Order().Select(i => (JsonNode)new JsonArray(i.Owner, i.Guest))]),
    };

    public void Load(JsonNode data)
    {
        foreach (var invite in data["invited"] as JsonArray ?? [])
            _invited.Add((invite![0]!.GetValue<int>(), invite[1]!.GetValue<int>()));
    }

    public void Reset() => _invited.Clear();

    /// <summary>The picture for a guest, who runs no systems.</summary>
    public void Capture(RecordWriter records)
    {
        foreach (var (owner, guest) in _invited) records.Begin((long)owner << 32 | (uint)guest);
    }

    public void MirrorClear() => Reset();

    public void Mirror(long id) => _invited.Add(((int)(id >> 32), (int)id));
}

internal sealed class HomeRoomSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.homerooms";

    public string Key => Key_;

    public void Capture(RecordWriter records) => session.HomeRooms.Capture(records);
}
