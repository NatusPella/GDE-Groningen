using Gde.Combat;
using Gde.Core;
using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Moves;

/// <summary>The player's own game reports a landing; how much it hurts is decided by the world.</summary>
public sealed record HardLanding(PlayerId Player, double Speed) : ICommand;

/// <summary>A driver asks to be set loose: the vehicle goes to the closest road.</summary>
public sealed record FreeVehicle(PlayerId Player) : ICommand;

/// <summary>
/// Fall damage, exhaustion after a long swim (game/js/player.js) and setting a wedged vehicle loose. Health is
/// kept by combat: this publishes <see cref="DamagePlayer"/> for a fall and <see cref="PlayerSwimming"/> for the water.
/// Nothing here is saved.
/// </summary>
public sealed class WalkerHazardSystem(TerrainWorld ground, VehicleSystem vehicles) : ISystem
{
    public const double FallHurtSpeed = 8.5, HurtPerMetrePerSecond = 9, ExhaustedAfter = 150;
    private const double MaxFallSpeed = 60, FreeCooldown = 10;

    private readonly Dictionary<int, double> _swimming = [], _freed = [];
    private double _now;

    public string Key => "player.hazards";

    public static double FallDamage(double speed) =>
        double.IsFinite(speed) && speed > FallHurtSpeed ? Math.Min(100, (Math.Min(speed, MaxFallSpeed) - FallHurtSpeed) * HurtPerMetrePerSecond) : 0;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case HardLanding landing when FallDamage(landing.Speed) is > 0 and var damage:
                context.Publish(new DamagePlayer(landing.Player, damage, DamageKind.Fall));
                break;
            case FreeVehicle free:
                Free(free.Player);
                break;
        }
    }

    public void Tick(SimContext context)
    {
        _now += context.Delta;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var p = players[i];
            var at = p.Position;
            // in the water: deep, at the surface (not on a bridge over it) and not in a boat
            if (!p.Connected || vehicles.VehicleOf(p.Id) is not null || !ground.IsDeepWater(at.X, at.Y)
                || at.Height > ground.WaterLevel(at.X, at.Y) + 0.3
                // far under the surface only in the museum (#1976)
                || at.Height < ground.WaterLevel(at.X, at.Y) - 2 && Gde.Interiors.MuseumInside.Covers(at.X, at.Y))
            {
                if (_swimming.Remove(p.Id.Value)) context.Publish(new PlayerLeftWater(p.Id));
                continue;
            }
            if (!_swimming.TryGetValue(p.Id.Value, out var was)) context.Publish(new PlayerSwimming(p.Id, false));
            var now = _swimming[p.Id.Value] = was + context.Delta;
            // once, so that a tick does not allocate; combat takes the health from here on
            if (was <= ExhaustedAfter && now > ExhaustedAfter) context.Publish(new PlayerSwimming(p.Id, true));
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _swimming.Remove(left.Player.Value);
        // starts over, without a second splash for somebody who goes down in the water
        if (happened is PlayerKnockedDown down && _swimming.ContainsKey(down.Player.Value)) _swimming[down.Player.Value] = 0;
    }

    public void Reset()
    {
        _swimming.Clear();
        _freed.Clear();
        _now = 0;
    }

    private void Free(PlayerId player)
    {
        if (vehicles.VehicleOf(player) is not { } v || v.Driver != player || v.Wrecked || Math.Abs(v.Speed) > 2
            || v.Spec.Flies || v.Spec.Family == VehicleFamily.Boat) return;
        if (_freed.TryGetValue(player.Value, out var until) && _now < until) return;
        if (!ground.NearestRoad(v.X, v.Y, out var spot, out var heading)) return;
        _freed[player.Value] = _now + FreeCooldown;
        // the direction closest to the one it already had
        if (Math.Cos(heading - v.Heading) < 0) heading += Math.PI;
        (v.X, v.Y, v.Z, v.Heading) = (spot.X, spot.Y, spot.Height, heading);
        (v.Speed, v.DriftX, v.DriftY, v.Spin, v.VerticalSpeed) = (0, 0, 0, 0, 0);
    }
}
