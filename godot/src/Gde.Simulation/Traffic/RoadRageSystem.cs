using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Traffic;

/// <summary>How often drivers get angry: 0 off, 0.5 little, 1 normal, 1.8 often (game/js/roadragerules.js).</summary>
public sealed record SetRoadRage(PlayerId Player, double Level) : ICommand;

/// <summary>A driver got out; <paramref name="Armed"/> names a household thing in their hand, or null.</summary>
public sealed record RageStarted(PlayerId Player, long Car, string? Armed) : IEvent;

/// <summary>What the angry driver shouts.</summary>
public sealed record RageSaid(PlayerId Player, TextKey Line) : IEvent;

/// <summary>The driver gave up; <paramref name="Paid"/> is what they leave behind for the bumper.</summary>
public sealed record RageEnded(PlayerId Player, long Paid) : IEvent;

/// <summary>
/// Road rage: after a hard bump or long honking a made-up driver may get out, shout and give a small shove. Never the last bit of
/// health, nothing bleeds, no weapons beyond a clog or a broom. Who floors them gets a few euros for the bumper. Also counts near
/// misses, which fill the nitro. Per player; the driver is part of the world.
/// </summary>
public sealed class RoadRageSystem(TrafficSystem traffic, VehicleSystem vehicles, IWallet wallet) : ISystem
{
    public const double Grace = 45, Cooldown = 70, CrashSpeed = 4.5, CrashChance = 0.2, HornChance = 0.12, ArmedShare = 0.3;
    private const double WalkSpeed = 3.4, ReturnSpeed = 2.6, Reach = 1.3, HitEvery = 1.4, GiveUpAfter = 16, GiveUpDistance = 32;
    private const double StepOutSeconds = 0.9;
    private const double MercyHealth = 25, MeleeReach = 2.2, HornSeconds = 1.2, MissSpeed = 10, MissGap = 1.5;
    private const int PaidPerDay = 3;

    public sealed class Rage
    {
        public required PlayerId Player;
        public required long Car;
        public string? Armed;
        public WorldPos Position, Door;
        public double Heading, Time, NextHit, Health = 40;
        public bool Leaving, Shouting;
    }

    private sealed class Driver
    {
        public double Level = 1, Since = Cooldown, Horn;
        public bool Horned;
        public int Day, Paid;
        public long Missed;
    }

    private readonly Dictionary<int, Driver> _drivers = [];
    private readonly List<Rage> _rages = [];
    private readonly Queue<IEvent> _inbox = new();
    private double _time;

    public string Key => "traffic.rage";
    public IReadOnlyList<Rage> Rages => _rages;

    /// <summary>Health of a player, to leave them the last bit; combat fills this in.</summary>
    public Func<PlayerId, double> Health { get; init; } = _ => 100;

    private Driver Of(PlayerId player)
    {
        if (!_drivers.TryGetValue(player.Value, out var driver)) _drivers[player.Value] = driver = new Driver();
        return driver;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is SetRoadRage set && double.IsFinite(set.Level)) Of(set.Player).Level = Math.Clamp(set.Level, 0, 1.8);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is VehicleImpact or MeleeSwung) _inbox.Enqueue(happened);
        if (happened is PlayerLeft left) Forget(left.Player);
    }

    // apart, so that the closure is only made when a player leaves
    private void Forget(PlayerId player) => _rages.RemoveAll(r => r.Player == player);

    public void Tick(SimContext context)
    {
        _time += context.Delta;
        while (_inbox.TryDequeue(out var happened))
        {
            if (happened is VehicleImpact hit) Crash(hit, context);
            else if (happened is MeleeSwung swing) Struck(swing, context);
        }
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            var driver = Of(players[i].Id);
            driver.Since += context.Delta;
            if (vehicles.VehicleOf(players[i].Id) is { } v && v.Driver == players[i].Id)
            {
                Honk(v, driver, players[i].Id, context);
                Miss(v, driver, players[i].Id, context);
            }
            else (driver.Horn, driver.Horned) = (0, false);
        }
        for (var i = _rages.Count - 1; i >= 0; i--)
            if (Step(_rages[i], context))
            {
                traffic.Hold(_rages[i].Car, 1);
                _rages.RemoveAt(i);
            }
    }

    private bool Nearest(Vehicle v, double reach, bool slow, out VehicleView found)
    {
        found = default;
        var best = reach * reach;
        foreach (var car in traffic.Vehicles)
        {
            if (car.Kind != VehicleKind.Car || (slow && car.Speed > 3)) continue;
            double dx = car.Position.X - v.X, dy = car.Position.Y - v.Y;
            if (dx * dx + dy * dy < best) (best, found) = (dx * dx + dy * dy, car);
        }
        return found.Id != 0;
    }

    private void Crash(VehicleImpact hit, SimContext context)
    {
        if (vehicles.Find(hit.Vehicle) is not { Driver: { } player } v || !Nearest(v, 6.5, false, out var car)) return;
        var closing = hit.Strength * 14;
        var level = Of(player).Level;
        if (closing < CrashSpeed || level <= 0) return;
        Try(player, car, Math.Min(0.9, CrashChance * level * (0.7 + Math.Min(closing, 14) / 14)), context);
    }

    // one chance per long press on the horn behind a car that stands
    private void Honk(Vehicle v, Driver driver, PlayerId player, SimContext context)
    {
        if (!v.Input.Horn)
        {
            (driver.Horn, driver.Horned) = (0, false);
            return;
        }
        driver.Horn += context.Delta;
        if (driver.Horned || driver.Horn < HornSeconds || driver.Level <= 0 || !Nearest(v, 9, true, out var car)) return;
        driver.Horned = true;
        Try(player, car, Math.Min(0.9, HornChance * driver.Level), context);
    }

    // passing close and fast, without touching
    private void Miss(Vehicle v, Driver driver, PlayerId player, SimContext context)
    {
        if (v.Speed < MissSpeed) return;
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
        foreach (var car in traffic.Vehicles)
        {
            if (car.Kind != VehicleKind.Car || car.Id == driver.Missed) continue;
            double dx = car.Position.X - v.X, dy = car.Position.Y - v.Y, along = dx * c + dy * s, side = Math.Abs(-dx * s + dy * c);
            if (Math.Abs(along) > 1.5 || side < v.Spec.Radius + 0.9 || side > v.Spec.Radius + 0.9 + MissGap) continue;
            driver.Missed = car.Id;
            context.Publish(new NearMiss(player, v.Id));
            return;
        }
    }

    private void Try(PlayerId player, VehicleView car, double chance, SimContext context)
    {
        var driver = Of(player);
        if (_time < Grace || driver.Since < Cooldown || Angry(player) || context.Random.NextDouble() >= chance) return;
        var armed = context.Random.NextDouble() < Math.Min(0.8, ArmedShare * driver.Level)
            ? new[] { "klomp", "klomp", "klomp", "bezem", "bezem", "bezem", "fietspomp", "fietspomp", "waterpistool", "waterpistool" }[context.Random.Below(10)] : null;
        driver.Since = 0;
        Start(player, car, armed, context);
    }

    private bool Angry(PlayerId player)
    {
        foreach (var rage in _rages)
            if (rage.Player == player) return true;
        return false;
    }

    /// <summary>The driver of this car gets out, angry at this player.</summary>
    public void Start(PlayerId player, VehicleView car, string? armed, SimContext context)
    {
        if (!traffic.Hold(car.Id, 60)) return;
        var door = new WorldPos(car.Position.X + Math.Sin(car.Heading) * 1.4, car.Position.Y - Math.Cos(car.Heading) * 1.4, car.Position.Height);
        _rages.Add(new Rage { Player = player, Car = car.Id, Armed = armed, Position = door, Door = door });
        context.Publish(new RageStarted(player, car.Id, armed));
        Say(player, armed is null ? "out" : "armed", context);
    }

    private static void Say(PlayerId player, string kind, SimContext context) =>
        context.Publish(new RageSaid(player, new TextKey($"rage.{kind}.{1 + context.Random.Below(3)}")));

    private void Struck(MeleeSwung swing, SimContext context)
    {
        if (context.Find(swing.Player) is not { } player) return;
        foreach (var rage in _rages)
        {
            double dx = rage.Position.X - player.Position.X, dy = rage.Position.Y - player.Position.Y;
            if (rage.Leaving || dx * dx + dy * dy > MeleeReach * MeleeReach || Math.Abs(CombatMath.AngleBetween(Math.Atan2(dy, dx), swing.Aim)) > 1.2) continue;
            rage.Health -= swing.Weapon == "fists" ? 15 : 30;
            if (rage.Health > 14) return;
            rage.Leaving = true;
            var driver = Of(rage.Player);
            var day = context.Clock?.Day ?? 0;
            if (driver.Day != day) (driver.Day, driver.Paid) = (day, 0);
            long paid = 0;
            if (rage.Player == swing.Player && driver.Paid < PaidPerDay)
            {
                driver.Paid++;
                paid = 20 + context.Random.Below(5) * 5 + (rage.Armed is null ? 0 : 20);
                wallet.Earn(rage.Player, paid, new TextKey("rage.paid"), context);
            }
            Say(rage.Player, "yield", context);
            context.Publish(new RageEnded(rage.Player, paid));
            context.Publish(new Gde.Progress.AchievementEarned(rage.Player, "zelfverdediging"));
            return;
        }
    }

    // true when the driver is back in the car, or everything is gone
    private bool Step(Rage rage, SimContext context)
    {
        if (context.Find(rage.Player) is not { Connected: true } player) return true;
        rage.Time += context.Delta;
        if (!traffic.Hold(rage.Car, 2)) return true;
        // still getting out of the car
        if (rage.Time < StepOutSeconds) return false;
        var to = rage.Leaving ? rage.Door : player.Position;
        double dx = to.X - rage.Position.X, dy = to.Y - rage.Position.Y, distance = Math.Sqrt(dx * dx + dy * dy);
        if (!rage.Leaving && (rage.Time >= GiveUpAfter || distance >= GiveUpDistance))
        {
            rage.Leaving = true;
            Say(rage.Player, "back", context);
            context.Publish(new RageEnded(rage.Player, 0));
            return false;
        }
        // somebody in a car is out of reach: the driver stands by it and bangs on the bonnet
        var sitting = !rage.Leaving && vehicles.VehicleOf(rage.Player) is not null;
        var reach = rage.Leaving ? 0.3 : sitting ? 2.4 : Reach;
        rage.Shouting = !rage.Leaving && distance <= reach;
        if (distance > 1e-6) rage.Heading = Math.Atan2(dy, dx);
        if (distance > reach)
        {
            var step = Math.Min(distance - reach, (rage.Leaving ? ReturnSpeed : WalkSpeed) * context.Delta);
            rage.Position = new WorldPos(rage.Position.X + dx / distance * step, rage.Position.Y + dy / distance * step, rage.Position.Height);
            return false;
        }
        if (rage.Leaving) return true;
        if (rage.Time < rage.NextHit) return false;
        rage.NextHit = rage.Time + HitEvery;
        var damage = Math.Min(rage.Armed is null ? 3 : 5, Math.Max(0, Math.Floor(Health(rage.Player) - MercyHealth)));
        if (!sitting && damage > 0) context.Publish(new DamagePlayer(rage.Player, damage, DamageKind.Melee));
        Say(rage.Player, "hit", context);
        return false;
    }

    public void Reset()
    {
        _rages.Clear();
        _inbox.Clear();
        _drivers.Clear();
    }

    public JsonNode Save()
    {
        var rows = new JsonArray();
        foreach (var (player, driver) in _drivers) rows.Add(new JsonArray(player, driver.Level));
        return rows;
    }

    public void Load(JsonNode data)
    {
        foreach (var row in data.Items()) Of(new PlayerId(row.At(0).Int())).Level = row.At(1).Num();
    }
}
