using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Phone;

/// <summary>Have a taxi come (game/js/telefoondienstlive.js).</summary>
public sealed record CallTaxi(PlayerId Player) : ICommand;

/// <summary>Start or stop the round of the neighbourhood watch.</summary>
public sealed record WatchRound(PlayerId Player, bool Start) : ICommand;

/// <summary>The taxi is at the door: the player picks where to go.</summary>
public sealed record TaxiArrived(PlayerId Player) : IEvent;

/// <summary>The next spot of the round; the player's own screen puts the waypoint there.</summary>
public sealed record WatchSpot(PlayerId Player, double X, double Y, int Number, int Of) : IEvent;

public sealed record PhoneNotice(PlayerId Player, TextKey Text, long Value = 0) : IEvent;

/// <summary>
/// The services behind the phone contacts, per player: the taxi (fee by distance, a wait) and the round of the
/// neighbourhood watch (five spots in a quarter of an hour, paid per spot).
/// </summary>
public sealed class PhoneServices(IWallet wallet, Func<PlayerId, TextKey?> block) : ISystem
{
    public const int Spots = 5;
    public const long SpotPay = 12, QuickBonus = 25;
    public const int Reports = 12, Rules = 5;
    private const double RoundSeconds = 900, Reach = 15, BaseFare = 6, FarePerKm = 2, TaxiSpeed = 11, MinWait = 8, MaxWait = 90;
    private const double DefaultRank = 2500;

    private sealed class Round
    {
        public WorldPos[] At = [];
        public int Next;
        public double Left;
    }

    private readonly Dictionary<PlayerId, double> _taxi = [];
    private readonly Dictionary<PlayerId, Round> _rounds = [];

    public string Key => "phone.services";

    /// <summary>Metres from a spot to the nearest taxi rank.</summary>
    public Func<WorldPos, double>? RankDistance { get; set; }

    /// <summary>Whether a spot of the round can be stood on.</summary>
    public Func<double, double, bool> Walkable { get; set; } = (_, _) => true;

    public static long Fare(double metres) => (long)Math.Round(BaseFare + Math.Max(0, metres) / 1000 * FarePerKm);
    public static double Wait(double metres) => Math.Round(Math.Clamp(metres / TaxiSpeed, MinWait, MaxWait));

    public double Metres(WorldPos at) => RankDistance?.Invoke(at) ?? DefaultRank;
    public double? TaxiIn(PlayerId player) => _taxi.TryGetValue(player, out var left) ? left : null;
    public int? RoundAt(PlayerId player) => _rounds.TryGetValue(player, out var r) ? r.Next : null;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case CallTaxi call:
                if (context.Find(call.Player) is not { } caller || _taxi.ContainsKey(call.Player)) return;
                if (block(call.Player) is { } why)
                {
                    context.Publish(new PhoneNotice(call.Player, why));
                    return;
                }
                var metres = Metres(caller.Position);
                if (!wallet.TrySpend(call.Player, Fare(metres), new TextKey("phone.taxi.reason"), context))
                {
                    context.Publish(new PhoneNotice(call.Player, new TextKey("phone.no_money")));
                    return;
                }
                _taxi[call.Player] = Wait(metres);
                context.Publish(new PhoneNotice(call.Player, new TextKey("phone.taxi.coming"), (long)Wait(metres)));
                break;
            case WatchRound watch:
                if (!watch.Start)
                {
                    if (_rounds.Remove(watch.Player)) context.Publish(new PhoneNotice(watch.Player, new TextKey("phone.watch.stopped")));
                }
                else if (context.Find(watch.Player) is { } walker && !_rounds.ContainsKey(watch.Player))
                {
                    var round = new Round { At = Route(walker.Position, context.Tick), Left = RoundSeconds };
                    _rounds[watch.Player] = round;
                    Announce(watch.Player, round, context);
                }
                break;
        }
    }

    // five spots in a ring round where the round starts
    private WorldPos[] Route(WorldPos from, long seed)
    {
        var random = new DeterministicRandom((ulong)seed + 1);
        var spots = new WorldPos[Spots];
        for (var i = 0; i < Spots; i++)
            for (var attempt = 0; attempt < 12; attempt++)
            {
                var angle = (i + random.Below(100) / 200.0) * Math.Tau / Spots + attempt * 0.4;
                var radius = 220 + random.Below(200) - attempt * 12;
                spots[i] = new WorldPos(from.X + Math.Cos(angle) * radius, from.Y + Math.Sin(angle) * radius);
                if (Walkable(spots[i].X, spots[i].Y)) break;
            }
        return spots;
    }

    private static void Announce(PlayerId player, Round round, SimContext context) =>
        context.Publish(new WatchSpot(player, round.At[round.Next].X, round.At[round.Next].Y, round.Next + 1, Spots));

    public void Tick(SimContext context)
    {
        for (var i = 0; i < context.Players.Count; i++)
        {
            var player = context.Players[i];
            if (_taxi.TryGetValue(player.Id, out var left))
            {
                // it waits round the corner while the player is busy
                if (left > context.Delta || block(player.Id) is not null) _taxi[player.Id] = Math.Max(0, left - context.Delta);
                else
                {
                    _taxi.Remove(player.Id);
                    context.Publish(new TaxiArrived(player.Id));
                }
            }
            if (!_rounds.TryGetValue(player.Id, out var round)) continue;
            if ((round.Left -= context.Delta) <= 0)
            {
                _rounds.Remove(player.Id);
                context.Publish(new PhoneNotice(player.Id, new TextKey("phone.watch.late")));
                continue;
            }
            var at = round.At[round.Next];
            if (Math.Abs(player.Position.X - at.X) > Reach || Math.Abs(player.Position.Y - at.Y) > Reach) continue;
            wallet.Earn(player.Id, SpotPay, new TextKey("phone.watch.reason"), context);
            // what was "seen" there, strictly by the book (overlastronde.js)
            var report = (int)(Math.Abs((long)at.X * 31 + (long)at.Y) % Reports);
            context.Publish(new PhoneNotice(player.Id, new TextKey($"phone.watch.report.{report}")));
            if (++round.Next < Spots) Announce(player.Id, round, context);
            else
            {
                _rounds.Remove(player.Id);
                var quick = round.Left > RoundSeconds * 0.4;
                if (quick) wallet.Earn(player.Id, QuickBonus, new TextKey("phone.watch.reason"), context);
                context.Publish(new PhoneNotice(player.Id, new TextKey($"phone.watch.rule.{report % Rules}")));
                context.Publish(new PhoneNotice(player.Id, new TextKey(quick ? "phone.watch.done_quick" : "phone.watch.done"), Spots * SpotPay + (quick ? QuickBonus : 0)));
            }
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) Forget(left.Player);
    }

    private void Forget(PlayerId player)
    {
        _taxi.Remove(player);
        _rounds.Remove(player);
    }

    public JsonNode Save()
    {
        var taxi = new JsonArray();
        foreach (var (player, left) in _taxi) taxi.Add(new JsonArray(player.Value, left));
        var rounds = new JsonArray();
        foreach (var (player, r) in _rounds)
            rounds.Add(new JsonArray(player.Value, r.Next, r.Left, new JsonArray([.. r.At.Select(p => (JsonNode)new JsonArray(p.X, p.Y))])));
        return new JsonObject { ["taxi"] = taxi, ["rounds"] = rounds };
    }

    public void Load(JsonNode data)
    {
        _taxi.Clear();
        _rounds.Clear();
        foreach (var n in data["taxi"].Items()) _taxi[new PlayerId(n[0].Int())] = n[1].Num();
        foreach (var n in data["rounds"].Items())
            _rounds[new PlayerId(n[0].Int())] = new Round
            {
                Next = n[1].Int(), Left = n[2].Num(),
                At = [.. n[3].Items().Select(p => new WorldPos(p[0].Num(), p[1].Num()))],
            };
    }
}
