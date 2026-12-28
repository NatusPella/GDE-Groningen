using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Progress;

namespace Gde.Game.Craft;

/// <summary>Whistle a pigeon at one of its spots, or become yourself again.</summary>
public sealed record PigeonMode(PlayerId Player, bool Start) : ICommand;

/// <summary>Turn, climb and dive, -1 to 1, and whether to drop something now.</summary>
public sealed record PigeonControl(PlayerId Player, double Turn, double Climb, bool Drop) : ICommand;

public sealed class Pigeon
{
    public PlayerId Player;
    public double X, Y, Altitude = 8, Heading, Speed = 11, Turn, Climb, Cooldown;
    public double HomeX, HomeY;
    public int Score;
    /// <summary>Seconds a gull is still after the fries, and seconds it has been outdived.</summary>
    public double Chased, Outran;
    /// <summary>On its feet: it walks and pecks instead of flying.</summary>
    public bool Grounded;
    /// <summary>Fries pecked up on this flight.</summary>
    public int Fries;
    /// <summary>Droppings let go on this flight and where the last one landed, so every screen can draw it.</summary>
    public int Drops;
    public double DropX, DropY;
    /// <summary>How long the bird has been at each target.</summary>
    public readonly Dictionary<string, double> Hold = [];
    /// <summary>The perch achievements already announced on this flight, one bit each.</summary>
    public int Seen;
}

/// <summary>
/// Pigeon mode (game/js/pigeonmode.js, compact): you stay where you whistled, your eyes are in the bird. A hit on
/// somebody counts and several in a row count double. No harm done, only laundry.
/// </summary>
public sealed class PigeonSystem : ISystem
{
    public const double SpotReach = 4, MaxAltitude = 120;
    private const double DropEvery = 0.6, Cruise = 11, Range = 600;

    /// <summary>The pigeon spots of game/js/pigeonspots.js: Vismarkt (where the fries are fed), Grote Markt, Martinitoren,
    /// Noorderplantsoen, the station and the loft of the allotments.</summary>
    public static readonly (double X, double Y)[] Spots =
        [(0.29, 233.33), (213.81, 9.9), (205.43, 49.3), (-511.17, -570.16), (-46.3, 899), (1036.85, 1530.47)];
    /// <summary>The loft stands at the last spot.</summary>
    public static (double X, double Y) Loft => Spots[^1];
    /// <summary>The spot with the fries.</summary>
    public static (double X, double Y) Feeder => Spots[0];
    private const double LandHeight = 1.3, WalkSpeed = 1.6, PeckReach = 8, BumpHeight = 10, SpotHold = 0.6;
    /// <summary>Whether a building stands here.</summary>
    public Func<double, double, bool> Blocked { get; set; } = (_, _) => false;

    /// <summary>The targets of the story stage this player is on, and the signal reaching one sends.</summary>
    public Func<PlayerId, (string Signal, IReadOnlyList<PigeonTarget> Targets)?> Targets { get; set; } = _ => null;

    private readonly List<Pigeon> _pigeons = [];
    // best flight and all points together, per player (game/js/pigeonmode.js)
    private readonly Dictionary<PlayerId, (int Best, int Total)> _records = [];

    public (int Best, int Total) Record(PlayerId player) => _records.GetValueOrDefault(player);

    /// <summary>The records of an old game: the higher number counts.</summary>
    public void Import(PlayerId player, int best, int total)
    {
        if (best <= 0 && total <= 0) return;
        var had = Record(player);
        _records[player] = (Math.Max(had.Best, best), Math.Max(had.Total, total));
    }

    /// <summary>Whether somebody walks within reach of a spot.</summary>
    public Func<double, double, bool> Hits { get; set; } = (_, _) => false;

    /// <summary>"bus", "boot", "auto" or null for what drives under a spot.</summary>
    public Func<double, double, string?> Rides { get; set; } = (_, _) => null;

    public string Key => "craft.pigeon";

    // the roofs and places a pigeon of the game can rest on (game/js/pigeonmode.js): where, how near and how high
    private static readonly (string Id, double X, double Y, double Reach, double Low, double High)[] Perches =
    [
        ("duif_martini", 213.81, 9.9, 25, 55, MaxAltitude),
        ("duif_forum", 332.07, 70.47, 40, 12, 55),
        ("duif_station", -50.8, 983.09, 50, 3, 30),
        ("duif_aakerk", -203.35, 337.74, 25, 12, 55),
        ("duif_loft", 261.5, -210.93, 8, 0, 8),
    ];
    private const double RideHeight = 4, FriesReach = 60, ChaseSeconds = 12, OutdiveSeconds = 3, DiveSpeed = 18;
    private const double VismarktX = 0.29, VismarktY = 233.33;
    private const int BusBit = 5, BoatBit = 6, CarBit = 7, GullBit = 8;
    public Pigeon? Of(PlayerId player)
    {
        foreach (var p in _pigeons)
            if (p.Player == player) return p;
        return null;
    }

    /// <summary>A guest shows the bird the host has for this player.</summary>
    public void Mirror(PlayerId player, Pigeon? state)
    {
        _pigeons.RemoveAll(x => x.Player == player);
        if (state is not null) _pigeons.Add(state);
    }

    public static bool AtSpot(double x, double y) => Spots.Any(s => Math.Abs(s.X - x) <= SpotReach && Math.Abs(s.Y - y) <= SpotReach);

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case PigeonMode { Start: true } start:
                if (context.Find(start.Player) is not { } player || Of(start.Player) is not null || !AtSpot(player.Position.X, player.Position.Y)) return;
                _pigeons.Add(new Pigeon { Player = start.Player, X = player.Position.X, Y = player.Position.Y, HomeX = player.Position.X, HomeY = player.Position.Y, Heading = player.Heading });
                context.Publish(new CraftNotice(start.Player, new TextKey("craft.pigeon.keys")));
                break;
            case PigeonMode stop when Of(stop.Player) is { } bird:
                _pigeons.Remove(bird);
                var (best, total) = Record(stop.Player);
                if (bird.Score > 0) _records[stop.Player] = (Math.Max(best, bird.Score), total + bird.Score);
                context.Publish(new CraftNotice(stop.Player, new TextKey(bird.Score > best && best > 0 ? "craft.pigeon.record" : "craft.pigeon.score"), bird.Score));
                break;
            case PigeonControl c when Of(c.Player) is { } flying:
                (flying.Turn, flying.Climb) = (Math.Clamp(c.Turn, -1, 1), Math.Clamp(c.Climb, -1, 1));
                if (!c.Drop || flying.Cooldown > 0) return;
                flying.Cooldown = DropEvery;
                // on its feet the same key pecks
                if (flying.Grounded)
                {
                    if (Math.Abs(flying.X - Feeder.X) > PeckReach || Math.Abs(flying.Y - Feeder.Y) > PeckReach) return;
                    flying.Fries++;
                    context.Publish(new CraftNotice(c.Player, new TextKey("craft.pigeon.peck"), flying.Fries));
                    return;
                }
                // what falls keeps the speed of the bird
                var ahead = flying.Speed * Math.Sqrt(2 * flying.Altitude / 9.8);
                if (flying.Altitude > 40) return;
                var (lx, ly) = (flying.X + Math.Cos(flying.Heading) * ahead, flying.Y + Math.Sin(flying.Heading) * ahead);
                (flying.DropX, flying.DropY) = (lx, ly);
                flying.Drops++;
                if (!Hits(lx, ly)) return;
                flying.Score += 10;
                context.Publish(new CraftNotice(c.Player, new TextKey("craft.pigeon.hit"), flying.Score));
                break;
        }
    }

    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        foreach (var bird in _pigeons)
        {
            bird.Cooldown = Math.Max(0, bird.Cooldown - dt);
            bird.Heading += bird.Turn * 1.8 * dt;
            if (bird.Grounded && bird.Climb > 0) (bird.Grounded, bird.Speed) = (false, Cruise);
            // diving gathers speed; a bird on its feet walks while the climb key is down the other way
            bird.Speed = bird.Grounded ? bird.Climb < 0 ? WalkSpeed : 0
                : bird.Speed + ((bird.Climb < 0 ? 22 : bird.Climb > 0 ? 9 : Cruise) - bird.Speed) * Math.Min(1, dt * 0.9);
            if (!bird.Grounded) bird.Altitude = Math.Clamp(bird.Altitude + bird.Climb * (bird.Climb > 0 ? 5 : 11) * dt, 1.2, MaxAltitude);
            // diving all the way down is landing
            if (!bird.Grounded && bird.Climb < 0 && bird.Altitude <= LandHeight && !Blocked(bird.X, bird.Y))
                (bird.Grounded, bird.Speed, bird.Altitude) = (true, 0, 1.2);
            var (nx, ny) = (bird.X + Math.Cos(bird.Heading) * bird.Speed * dt, bird.Y + Math.Sin(bird.Heading) * bird.Speed * dt);
            // a low pigeon bumps off a wall and turns round
            if (bird.Speed > 0 && bird.Altitude < BumpHeight && Blocked(nx, ny))
            {
                bird.Heading += Math.PI;
                if (!bird.Grounded) context.Publish(new CraftNotice(bird.Player, new TextKey("craft.pigeon.bonk")));
            }
            else (bird.X, bird.Y) = (nx, ny);
            Spot(bird, context);
            // a pigeon stays near home: the world is only loaded round whoever whistled
            var (hx, hy) = (bird.X - bird.HomeX, bird.Y - bird.HomeY);
            Watch(bird, context);
            if (hx * hx + hy * hy <= Range * Range) continue;
            var far = Range / Math.Sqrt(hx * hx + hy * hy);
            (bird.X, bird.Y, bird.Heading) = (bird.HomeX + hx * far, bird.HomeY + hy * far, Math.Atan2(-hy, -hx));
        }
    }

    // hanging at a target of the story for a moment counts as reaching it
    private void Spot(Pigeon bird, SimContext context)
    {
        if (Targets(bird.Player) is not { } job) return;
        foreach (var t in job.Targets)
        {
            var near = Math.Abs(bird.X - t.X) <= t.Reach && Math.Abs(bird.Y - t.Y) <= t.Reach && bird.Altitude >= t.Low && bird.Altitude <= t.High;
            var held = near ? bird.Hold.GetValueOrDefault(t.Id) + context.Delta : 0;
            bird.Hold[t.Id] = held;
            if (held < SpotHold || held - context.Delta >= SpotHold) continue;
            context.Publish(new Gde.Story.StorySignal(bird.Player, job.Signal, 1, t.Id, new WorldPos(t.X, t.Y)));
        }
    }

    private void Watch(Pigeon bird, SimContext context)
    {
        for (var i = 0; i < Perches.Length; i++)
        {
            var (id, x, y, reach, low, high) = Perches[i];
            if (Math.Abs(bird.X - x) <= reach && Math.Abs(bird.Y - y) <= reach && bird.Altitude >= low && bird.Altitude <= high)
                Earn(bird, i, id, context);
        }
        if (bird.Altitude >= RideHeight) { Chase(bird, context); return; }
        // the ride is only looked up four times a second: it walks every vehicle
        if (context.Tick % 15 == 0 && Rides(bird.X, bird.Y) is { } ride)
            Earn(bird, ride == "bus" ? BusBit : ride == "boot" ? BoatBit : CarBit, "duif_" + ride, context);
        if (bird.Chased <= 0 && (bird.Seen & 1 << GullBit) == 0 && Math.Abs(bird.X - VismarktX) < FriesReach && Math.Abs(bird.Y - VismarktY) < FriesReach)
        {
            (bird.Chased, bird.Outran) = (ChaseSeconds, 0);
            context.Publish(new CraftNotice(bird.Player, new TextKey("craft.pigeon.gull")));
        }
        Chase(bird, context);
    }

    private static void Chase(Pigeon bird, SimContext context)
    {
        if (bird.Chased <= 0) return;
        bird.Chased -= context.Delta;
        if (bird.Speed > DiveSpeed) bird.Outran += context.Delta;
        if (bird.Outran >= OutdiveSeconds)
        {
            bird.Chased = 0;
            Earn(bird, GullBit, "duif_meeuw", context);
        }
        else if (bird.Chased <= 0) context.Publish(new CraftNotice(bird.Player, new TextKey("craft.pigeon.robbed")));
    }

    private static void Earn(Pigeon bird, int bit, string id, SimContext context)
    {
        if ((bird.Seen & 1 << bit) != 0) return;
        bird.Seen |= 1 << bit;
        context.Publish(new AchievementEarned(bird.Player, id));
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && Of(left.Player) is { } bird) _pigeons.Remove(bird);
    }

    // a flight is not kept: after loading you stand where you whistled. The records are.
    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, (best, total)) in _records.OrderBy(r => r.Key.Value))
            players[id.Value.ToString(System.Globalization.CultureInfo.InvariantCulture)] = new JsonArray(best, total);
        return new JsonObject { ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        _pigeons.Clear();
        _records.Clear();
        foreach (var (id, node) in data["players"] as JsonObject ?? [])
            if (int.TryParse(id, out var player) && node is JsonArray { Count: 2 } r)
                _records[new PlayerId(player)] = (r[0]!.GetValue<int>(), r[1]!.GetValue<int>());
    }

    public void Reset()
    {
        _pigeons.Clear();
        _records.Clear();
    }
}
