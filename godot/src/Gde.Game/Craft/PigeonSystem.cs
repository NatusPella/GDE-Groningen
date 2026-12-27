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

    /// <summary>The pigeon spots of game/js/pigeonspots.js that stand in the city.</summary>
    public static readonly (double X, double Y)[] Spots = [(-46.3, 899), (1036.85, 1530.47)];

    private readonly List<Pigeon> _pigeons = [];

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
                context.Publish(new CraftNotice(stop.Player, new TextKey("craft.pigeon.score"), bird.Score));
                break;
            case PigeonControl c when Of(c.Player) is { } flying:
                (flying.Turn, flying.Climb) = (Math.Clamp(c.Turn, -1, 1), Math.Clamp(c.Climb, -1, 1));
                if (!c.Drop || flying.Cooldown > 0) return;
                flying.Cooldown = DropEvery;
                // what falls keeps the speed of the bird
                var ahead = flying.Speed * Math.Sqrt(2 * flying.Altitude / 9.8);
                if (flying.Altitude > 40 || !Hits(flying.X + Math.Cos(flying.Heading) * ahead, flying.Y + Math.Sin(flying.Heading) * ahead)) return;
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
            // diving gathers speed
            bird.Speed += ((bird.Climb < 0 ? 22 : bird.Climb > 0 ? 9 : Cruise) - bird.Speed) * Math.Min(1, dt * 0.9);
            bird.Altitude = Math.Clamp(bird.Altitude + bird.Climb * (bird.Climb > 0 ? 5 : 11) * dt, 1.2, MaxAltitude);
            bird.X += Math.Cos(bird.Heading) * bird.Speed * dt;
            bird.Y += Math.Sin(bird.Heading) * bird.Speed * dt;
            // a pigeon stays near home: the world is only loaded round whoever whistled
            var (hx, hy) = (bird.X - bird.HomeX, bird.Y - bird.HomeY);
            Watch(bird, context);
            if (hx * hx + hy * hy <= Range * Range) continue;
            var far = Range / Math.Sqrt(hx * hx + hy * hy);
            (bird.X, bird.Y, bird.Heading) = (bird.HomeX + hx * far, bird.HomeY + hy * far, Math.Atan2(-hy, -hx));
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

    // a flight is not kept: after loading you stand where you whistled
    public JsonNode Save() => new JsonObject();

    public void Load(JsonNode data) => _pigeons.Clear();
}
