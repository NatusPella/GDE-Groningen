using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Rules = Gde.Police.MuggingRules;

namespace Gde.Police;

/// <summary>What a mugging needs to know of the rest of the game. Asked while ticking: must not allocate.</summary>
public interface IMuggingSurroundings
{
    /// <summary>Id of the neighbourhood at this spot, or null.</summary>
    string? Area(WorldPos where);
    /// <summary>0 by day, 1 at night.</summary>
    double Night { get; }
    /// <summary>On foot, outside, not busy, not wanted and on their feet.</summary>
    bool CanBeMugged(PlayerId player);
    bool Clear(WorldPos from, WorldPos to);
}

public sealed record MuggingWarned(PlayerId Player, string Area) : IEvent;
public sealed record WalletSnatched(PlayerId Player, long Amount) : IEvent;
public sealed record WalletReturned(PlayerId Player, long Amount) : IEvent;
public sealed record WalletGone(PlayerId Player, long Amount) : IEvent;
/// <summary>Where the thief is now, a few times a second: all a screen needs, also that of a guest.</summary>
public sealed record ThiefSeen(PlayerId Player, WorldPos Where, double Heading, double Speed, bool Fleeing) : IEvent;
public sealed record ThiefLeft(PlayerId Player) : IEvent;

/// <summary>Muggings, per player: each has their own thief, pause and warnings.</summary>
public sealed class MuggingSystem(IWallet wallet, IMuggingSurroundings surroundings) : ISystem
{
    private enum Phase { Calm, Approach, Chase }

    private sealed class Victim
    {
        public Phase Phase;
        public double Since = 1e9, Age, Time, Heading;
        public long Lost, Refund;
        public bool Forced;
        public WorldPos Thief;
        public readonly HashSet<string> Warned = [], Conquered = [];
    }

    private const int SeenEvery = 6;
    private static readonly TextKey Stolen = new("city.mugging.money"), Back = new("city.mugging.money_back");
    private static readonly double[] Turns = [0, 0.6, -0.6, 1.3, -1.3, 2.2, -2.2];

    private readonly Dictionary<PlayerId, Victim> _victims = [];

    public string Key => "muggings";

    public bool Conquered(PlayerId player, string area) => _victims.TryGetValue(player, out var v) && v.Conquered.Contains(area);

    public bool Chasing(PlayerId player) => _victims.TryGetValue(player, out var v) && v.Phase == Phase.Chase;

    /// <summary>Sends a thief at the next tick, whatever the chance says (tests).</summary>
    public void Force(PlayerId player) => VictimOf(player).Forced = true;

    private Victim VictimOf(PlayerId player)
    {
        if (!_victims.TryGetValue(player, out var v)) _victims[player] = v = new Victim();
        return v;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is Gde.Economy.AreaConquered conquered) VictimOf(conquered.Player).Conquered.Add(conquered.Area);
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            var v = VictimOf(player.Id);
            if (v.Refund > 0)
            {
                wallet.Earn(player.Id, v.Refund, Back, context);
                v.Refund = 0;
            }
            if (!player.Connected)
            {
                // leaving in the middle of a chase costs nothing
                if (v.Phase != Phase.Calm) Abort(player.Id, v, context);
                continue;
            }
            v.Since += context.Delta;
            v.Age += context.Delta;
            switch (v.Phase)
            {
                case Phase.Calm: Watch(player, v, context); break;
                case Phase.Approach: Approach(player, v, context); break;
                default: Chase(player, v, context); break;
            }
        }
    }

    private void Watch(Player player, Victim v, SimContext context)
    {
        var forced = v.Forced;
        // once a second is enough to look around
        if (!forced && (context.Tick + player.Id.Value) % 30 != 0) return;
        var night = surroundings.Night;
        if (night <= 0)
        {
            if (v.Warned.Count > 0) v.Warned.Clear();
            if (!forced) return;
        }
        var area = surroundings.Area(player.Position);
        var level = Rules.Level(area, night, area is not null && v.Conquered.Contains(area));
        var free = surroundings.CanBeMugged(player.Id);
        if (level >= Rules.WarnFrom && v.Age > 20 && free && v.Warned.Add(area!)) context.Publish(new MuggingWarned(player.Id, area!));
        if (!forced && (level <= 0 || !free || v.Since < Rules.Cooldown || v.Age < Rules.FirstGrace
                        || context.Random.NextDouble() >= level * Rules.HazardPerSecond)) return;
        if (!free || wallet.Balance(player.Id) < Rules.MinMoney) return;
        for (var tries = 0; tries < 14; tries++)
        {
            var angle = context.Random.NextDouble() * Math.Tau;
            var distance = Rules.SpawnMin + context.Random.NextDouble() * (Rules.SpawnMax - Rules.SpawnMin);
            var at = new WorldPos(player.Position.X + Math.Cos(angle) * distance, player.Position.Y + Math.Sin(angle) * distance, player.Position.Height);
            if (!surroundings.Clear(player.Position, at)) continue;
            (v.Phase, v.Thief, v.Time, v.Forced) = (Phase.Approach, at, 0, false);
            return;
        }
    }

    private void Approach(Player player, Victim v, SimContext context)
    {
        v.Time += context.Delta;
        if (!surroundings.CanBeMugged(player.Id) || v.Time > Rules.ApproachSeconds)
        {
            Abort(player.Id, v, context);
            return;
        }
        var (dx, dy) = (player.Position.X - v.Thief.X, player.Position.Y - v.Thief.Y);
        var distance = Math.Sqrt(dx * dx + dy * dy);
        v.Heading = Math.Atan2(dy, dx);
        if (distance > Rules.SnatchReach)
        {
            var step = Math.Min(distance, Rules.ApproachSpeed * context.Delta);
            v.Thief = new WorldPos(v.Thief.X + dx / distance * step, v.Thief.Y + dy / distance * step, player.Position.Height);
            Show(player.Id, v, Rules.ApproachSpeed, context);
            return;
        }
        var lost = Rules.Stolen(wallet.Balance(player.Id));
        if (lost <= 0 || !wallet.TrySpend(player.Id, lost, Stolen, context))
        {
            Abort(player.Id, v, context);
            return;
        }
        (v.Phase, v.Lost, v.Time) = (Phase.Chase, lost, 0);
        context.Publish(new WalletSnatched(player.Id, lost));
    }

    private void Chase(Player player, Victim v, SimContext context)
    {
        v.Time += context.Delta;
        var (dx, dy) = (v.Thief.X - player.Position.X, v.Thief.Y - player.Position.Y);
        var distance = Math.Sqrt(dx * dx + dy * dy);
        if (v.Time >= Rules.CatchGrace && distance <= Rules.CatchReach)
        {
            wallet.Earn(player.Id, v.Lost, Back, context);
            context.Publish(new WalletReturned(player.Id, v.Lost));
            Done(player.Id, v, context);
            return;
        }
        if (distance >= Rules.GiveUpDistance || v.Time >= Rules.GiveUpAfter)
        {
            context.Publish(new WalletGone(player.Id, v.Lost));
            Done(player.Id, v, context);
            return;
        }
        // away from the victim, along the first direction without a wall
        var away = Math.Atan2(dy, dx);
        var reach = Rules.FleeSpeed * context.Delta;
        foreach (var turn in Turns)
        {
            var heading = away + turn;
            var ahead = new WorldPos(v.Thief.X + Math.Cos(heading), v.Thief.Y + Math.Sin(heading), v.Thief.Height);
            if (!surroundings.Clear(v.Thief, ahead)) continue;
            v.Heading = heading;
            v.Thief = new WorldPos(v.Thief.X + Math.Cos(heading) * reach, v.Thief.Y + Math.Sin(heading) * reach, player.Position.Height);
            Show(player.Id, v, Rules.FleeSpeed, context);
            return;
        }
        Show(player.Id, v, 0, context);
    }

    private static void Show(PlayerId player, Victim v, double speed, SimContext context)
    {
        if (context.Tick % SeenEvery == 0) context.Publish(new ThiefSeen(player, v.Thief, v.Heading, speed, v.Phase == Phase.Chase));
    }

    private void Abort(PlayerId player, Victim v, SimContext context)
    {
        if (v.Phase == Phase.Chase) wallet.Earn(player, v.Lost, Back, context);
        Done(player, v, context);
    }

    private static void Done(PlayerId player, Victim v, SimContext context)
    {
        (v.Phase, v.Lost, v.Since, v.Forced) = (Phase.Calm, 0, 0, false);
        context.Publish(new ThiefLeft(player));
    }

    public void Reset() => _victims.Clear();

    /// <summary>A save during a chase keeps the stolen money: it comes back after loading (savegame.js).</summary>
    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, v) in _victims)
            players[id.Value.ToString()] = new JsonObject
            {
                ["since"] = v.Since,
                ["age"] = v.Age,
                ["inflight"] = v.Lost + v.Refund,
                ["conquered"] = new JsonArray([.. v.Conquered.Order().Select(a => (JsonNode)a!)]),
            };
        return new JsonObject { ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        _victims.Clear();
        foreach (var (id, node) in (data["players"] as JsonObject ?? []))
        {
            var v = VictimOf(new PlayerId(int.Parse(id)));
            if (node is null) continue;
            (v.Since, v.Age, v.Refund) = (node["since"].Num(), node["age"].Num(), node["inflight"].Long());
            foreach (var area in node["conquered"].Items()) v.Conquered.Add(area.Text());
        }
    }
}
