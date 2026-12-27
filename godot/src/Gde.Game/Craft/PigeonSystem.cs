using System.Text.Json.Nodes;
using Gde.Core;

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

    public string Key => "craft.pigeon";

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
            if (hx * hx + hy * hy <= Range * Range) continue;
            var far = Range / Math.Sqrt(hx * hx + hy * hy);
            (bird.X, bird.Y, bird.Heading) = (bird.HomeX + hx * far, bird.HomeY + hy * far, Math.Atan2(-hy, -hx));
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && Of(left.Player) is { } bird) _pigeons.Remove(bird);
    }

    // a flight is not kept: after loading you stand where you whistled
    public JsonNode Save() => new JsonObject();

    public void Load(JsonNode data) => _pigeons.Clear();
}
