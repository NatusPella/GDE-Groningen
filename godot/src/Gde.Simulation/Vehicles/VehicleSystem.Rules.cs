using Gde.Core;
using Gde.Police;

namespace Gde.Vehicles;

/// <summary>A word for one player about their vehicle; <paramref name="Number"/> fills the {0} of the text.</summary>
public sealed record VehicleNotice(PlayerId Player, TextKey Text, long Number = 0) : IEvent;

/// <summary>The alarm of a car goes off.</summary>
public sealed record VehicleAlarm(EntityId Vehicle, WorldPos Where) : IEvent;

/// <summary>
/// How the street answers to how you drive and park: a parked car is locked and may have an alarm
/// (game/js/autoslot.js), a kilometre without a dent is noticed (schadevrij.js), the police say something about a
/// smoking engine (motorpolice.js) and wrecks are cleared away (wrakopruim.js). Lock, alarm and wrecks belong to
/// the world and are the same for everybody; the word and the count are the driver's own.
/// </summary>
public sealed partial class VehicleSystem
{
    public const int MostWrecks = 12;
    private const double JiggleSeconds = 1.2, JiggleValidSeconds = 6, AlarmSeconds = 8, AlarmNoise = 12;
    private const double CleanStretch = 1000, SmokeHealth = 55, SermonSeconds = 90;

    private static readonly TextKey[] CleanTexts =
        [new("vehicle.msg.clean_km_1"), new("vehicle.msg.clean_km_2"), new("vehicle.msg.clean_km_3")];
    private static readonly TextKey[] Sermons =
        [new("vehicle.msg.smoke_1"), new("vehicle.msg.smoke_2"), new("vehicle.msg.smoke_3")];

    // whose hand is at which lock, and when the police last spoke to whom; neither is saved
    private readonly Dictionary<PlayerId, (EntityId Vehicle, long Tick)> _jiggling = [];
    private readonly Dictionary<PlayerId, long> _sermons = [];
    private int _sermonText;

    /// <summary>Whether a police officer on foot or in a unit is at a spot; parked police cars are seen here already.</summary>
    public Func<double, double, bool>? PoliceNear { get; set; }

    /// <summary>One press at a locked door: true when it gives way.</summary>
    private bool PickLock(Vehicle v, Player player, SimContext context)
    {
        var since = _jiggling.TryGetValue(player.Id, out var at) && at.Vehicle == v.Id
            ? (context.Tick - at.Tick) * Simulation.TickSeconds : double.MaxValue;
        if (since < 0 || since > JiggleValidSeconds)
        {
            _jiggling[player.Id] = (v.Id, context.Tick);
            Refuse(player.Id, "locked", context);
            return false;
        }
        if (since < JiggleSeconds) { Refuse(player.Id, "lock_busy", context); return false; }
        _jiggling.Remove(player.Id);
        v.Locked = false;
        // a slow old car has an alarm one time in ten, a fast one every other time
        var chance = Math.Clamp(0.1 + (v.Spec.TopSpeed - 25) / 70, 0.1, 0.5);
        if (context.Random.NextDouble() < chance) SoundAlarm(v, player.Id, context);
        return true;
    }

    private static void SoundAlarm(Vehicle v, PlayerId thief, SimContext context)
    {
        v.AlarmLeft = AlarmSeconds;
        context.Publish(new VehicleAlarm(v.Id, v.Position));
        context.Publish(new VehicleNotice(thief, new TextKey("vehicle.msg.alarm")));
        context.Publish(new Gde.Pedestrians.PedestrianDisturbance(Gde.Pedestrians.DisturbanceKind.Theft, v.Position, AlarmNoise));
    }

    // the horn in pulses and the hazard lights, then quiet again
    private static void Alarm(Vehicle v, bool manned, double dt)
    {
        if (v.AlarmLeft <= 0) return;
        v.AlarmLeft = v.Wrecked ? 0 : Math.Max(0, v.AlarmLeft - dt);
        v.Hazards = v.AlarmLeft > 0;
        if (!manned) v.Input.Horn = v.AlarmLeft > 0 && (int)(v.AlarmLeft * 2.5) % 2 == 0;
    }

    private void CleanDriving(Vehicle v, PlayerId driver, SimContext context)
    {
        if (v.Spec.Flies || v.Spec.Family is VehicleFamily.Boat or VehicleFamily.Trailer) return;
        if (v.CleanDriver != driver || v.Health < v.CleanHealth - 0.5) v.CleanMetres = 0;
        (v.CleanDriver, v.CleanHealth) = (driver, v.Health);
        var speed = Math.Abs(v.Speed);
        if (!(speed < 80)) return;
        var before = (long)(v.CleanMetres / CleanStretch);
        v.CleanMetres += speed * context.Delta;
        var now = (long)(v.CleanMetres / CleanStretch);
        if (now > before) context.Publish(new VehicleNotice(driver, CleanTexts[(now - 1) % CleanTexts.Length], now));
    }

    // once per smoking engine and at most once in a while per driver: a word, no star and no fine
    private void Sermon(Vehicle v, PlayerId driver, SimContext context)
    {
        if (v.Health > SmokeHealth) { v.Preached = false; return; }
        if (v.Preached || v.Wrecked || v.Spec.Flies || v.Spec.TwoWheeled || v.Spec.Family == VehicleFamily.Boat) return;
        if (_sermons.TryGetValue(driver, out var last) && context.Tick >= last && (context.Tick - last) * Simulation.TickSeconds < SermonSeconds) return;
        if (!Police(v.X, v.Y)) return;
        v.Preached = true;
        _sermons[driver] = context.Tick;
        context.Publish(new PoliceNotice(driver, Sermons[_sermonText++ % Sermons.Length]));
    }

    private bool Police(double x, double y)
    {
        const double reach = 22;
        if (PoliceNear?.Invoke(x, y) == true) return true;
        for (var i = 0; i < _vehicles.Count; i++)
        {
            var c = _vehicles[i];
            if (c.Spec.Id == "politie" && c.StolenBy is null && c.Driver is null && !c.Wrecked
                && (c.X - x) * (c.X - x) + (c.Y - y) * (c.Y - y) <= reach * reach) return true;
        }
        return false;
    }

    /// <summary>
    /// A wreck off the street that sank is gone; of the others on land the farthest from everybody goes once there
    /// are more than <see cref="MostWrecks"/>. A bought, lent or mission vehicle always stays.
    /// </summary>
    private void ClearWrecks(SimContext context)
    {
        var count = 0;
        for (var i = _vehicles.Count - 1; i >= 0; i--)
        {
            if (i >= _vehicles.Count || !Litter(_vehicles[i])) continue;
            if (_vehicles[i].Sink == SinkPhase.Sunk) Remove(_vehicles[i].Id);
            else count++;
        }
        for (; count > MostWrecks; count--)
        {
            Vehicle? far = null;
            var distance = -1.0;
            foreach (var v in _vehicles)
            {
                if (!Litter(v)) continue;
                var nearest = double.MaxValue;
                for (var p = 0; p < context.Players.Count; p++)
                {
                    var at = context.Players[p];
                    if (at.Connected) nearest = Math.Min(nearest, (at.Position.X - v.X) * (at.Position.X - v.X) + (at.Position.Y - v.Y) * (at.Position.Y - v.Y));
                }
                if (nearest > distance) (far, distance) = (v, nearest);
            }
            if (far is null) return;
            Remove(far.Id);
        }
    }

    private static bool Litter(Vehicle v)
    {
        if (!v.Wrecked || !v.Street || v.Towing is not null || v.TowedBy is not null || v.Sink is not (SinkPhase.None or SinkPhase.Sunk)) return false;
        foreach (var seat in v.Occupants)
            if (seat is not null) return false;
        return true;
    }
}
