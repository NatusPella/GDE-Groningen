using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Progress;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Aviation;

/// <summary>The key in an aircraft that flips its landing light.</summary>
public sealed record ToggleLandingLight(PlayerId Player) : ICommand;

/// <summary>
/// The card of a landing, for the pilot. Met and New are bits of <see cref="LandingGrading.ChallengeIds"/>;
/// Previous is the old record of this field, 0 for none.
/// </summary>
public sealed record LandingGraded(PlayerId Player, string Field, Grade Grade, bool NewBest, double Previous, int Met, int New) : IEvent;

/// <summary>Faults 0 is passed; Earned is the bonus, only the first time.</summary>
public sealed record ExamJudged(PlayerId Player, int Faults, long Earned) : IEvent;

public sealed record LandingLightSwitched(PlayerId Player, bool On) : IEvent;

/// <summary>What a guest is told about an aircraft of the host. Reused from snapshot to snapshot.</summary>
public sealed class AirSeen(bool helicopter)
{
    public bool OnGround, Disabled, Wrecked, Damaged;
    public double Throttle, Rotor;
    public sbyte Lights;
    public readonly AirZones Zones = new(helicopter);
}

/// <summary>
/// Grades and records per player, the exam counter, and the damage zones and landing light of every aircraft
/// (world state, equal for all). Must tick after <see cref="VehicleSystem"/>.
/// </summary>
public sealed class AviationSystem(AirStrip[] strips, VehicleSystem vehicles, IVehicleWorld world, IWallet? wallet = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    private sealed class Airframe
    {
        public required AirZones Zones;
        public double Health = 100;
        public bool Extended;
        public sbyte Lights;
    }

    private sealed class Pilot
    {
        public readonly Dictionary<string, double> Records = [];
        public int Challenges, Duties;
        public bool Passed;
    }

    private readonly Dictionary<EntityId, Airframe> _frames = [];
    private readonly Dictionary<PlayerId, Pilot> _pilots = [];
    private readonly Dictionary<EntityId, AirSeen> _seen = [];
    private double _clock;

    public string Key => "aviation";

    /// <summary>A school aircraft is judged by its lesson, not by a card.</summary>
    public Func<EntityId, bool>? Excluded { get; set; }

    private static bool Flies(Vehicle v) => v.Spec.Family is VehicleFamily.Plane or VehicleFamily.Helicopter;

    public AirZones? ZonesOf(EntityId id) =>
        _seen.TryGetValue(id, out var seen) ? seen.Damaged ? seen.Zones : null : _frames.GetValueOrDefault(id)?.Zones;

    public double Record(PlayerId player, string field) => _pilots.GetValueOrDefault(player)?.Records.GetValueOrDefault(field) ?? 0;
    public int ChallengesOf(PlayerId player) => _pilots.GetValueOrDefault(player)?.Challenges ?? 0;
    public bool PassedExam(PlayerId player) => _pilots.GetValueOrDefault(player)?.Passed ?? false;

    private Pilot Of(PlayerId player)
    {
        if (!_pilots.TryGetValue(player, out var p)) _pilots[player] = p = new Pilot();
        return p;
    }

    /// <summary>Counts a flight duty of this player; true when it is the exam's turn (only from Eelde).</summary>
    public bool CountDuty(PlayerId player, bool fromHome)
    {
        var p = Of(player);
        return ExamFlight.IsTurn(p.Duties++) && fromHome;
    }

    /// <summary>The verdict of an exam flight; the bonus and the achievement come once.</summary>
    public void EndExam(PlayerId player, ExamFault faults, SimContext context)
    {
        long earned = 0;
        if (faults == ExamFault.None && !Of(player).Passed)
        {
            Of(player).Passed = true;
            earned = ExamFlight.Bonus;
            wallet?.Earn(player, earned, new TextKey("aviation.exam.title"), context);
            context.Publish(new Gde.Activities.ActivityXp(player, "lucht", ExamFlight.BonusXp));
            context.Publish(new AchievementEarned(player, ExamFlight.Achievement));
        }
        context.Publish(new ExamJudged(player, (int)faults, earned));
    }

    public LightInput LightsOf(Vehicle v, double night)
    {
        var zones = ZonesOf(v.Id);
        var motorDead = zones is not null && zones[AirZone.Motor] <= 5;
        var heli = v.Spec.Family == VehicleFamily.Helicopter;
        var height = Math.Max(0, v.Z - world.GroundHeight(v.X, v.Y));
        var seen = _seen.GetValueOrDefault(v.Id);
        return new LightInput(heli, seen?.Wrecked ?? v.Wrecked, motorDead || (seen?.Disabled ?? v.Disabled), v.Driver is not null,
            seen?.Throttle ?? v.Lever, seen?.Rotor ?? v.Rotor, seen?.OnGround ?? v.OnGround, v.Speed, height, night,
            seen?.Lights ?? _frames.GetValueOrDefault(v.Id)?.Lights ?? 0,
            zones?.TipLost(true) ?? false, zones?.TipLost(false) ?? false);
    }

    public sbyte Lights(EntityId id) => _frames.GetValueOrDefault(id)?.Lights ?? 0;

    /// <summary>For a guest: the record of an aircraft of the host, to fill and then <see cref="Apply"/>.</summary>
    public AirSeen Seen(EntityId id, bool helicopter)
    {
        if (!_seen.TryGetValue(id, out var seen) || seen.Zones.Helicopter != helicopter) _seen[id] = seen = new AirSeen(helicopter);
        return seen;
    }

    /// <summary>The guest predicts its own flying, so it has to feel the damage too.</summary>
    public void Apply(EntityId id)
    {
        if (vehicles.Find(id) is { } v && _seen.TryGetValue(id, out var seen)) v.Air = seen.Damaged ? seen.Zones.Fault() : default;
    }

    /// <summary>Drops what the host no longer sends.</summary>
    public void Keep(List<long> ids)
    {
        foreach (var id in _seen.Keys)
            if (!ids.Contains(id.Value)) _seen.Remove(id);
    }

    private Airframe Frame(Vehicle v)
    {
        if (!_frames.TryGetValue(v.Id, out var f))
            _frames[v.Id] = f = new Airframe { Zones = new AirZones(v.Spec.Family == VehicleFamily.Helicopter) };
        return f;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not ToggleLandingLight toggle || vehicles.VehicleOf(toggle.Player) is not { } v
            || !Flies(v) || v.Driver != toggle.Player || v.Wrecked) return;
        // the night only matters for the navigation lights, not for the landing light
        var input = LightsOf(v, 0);
        Frame(v).Lights = AircraftLights.Toggle(input);
        context.Publish(new LandingLightSwitched(toggle.Player, AircraftLights.State(input with { Override = Lights(v.Id) }).Landing));
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case AircraftLanded landed: Landed(landed, context); break;
            case AircraftCrashed crash when vehicles.Find(crash.Vehicle) is { } v:
                var f = Frame(v);
                f.Zones.Crash(Math.Min(1, 0.55 + Math.Max(0, crash.Sink) / 20), crash.Roll, crash.Pitch);
                f.Health = v.Health;
                break;
        }
    }

    private void Landed(AircraftLanded landed, SimContext context)
    {
        if (vehicles.Find(landed.Vehicle) is not { Spec.Family: VehicleFamily.Plane } v) return;
        if (Excluded?.Invoke(v.Id) != true && v.Driver is { } pilot && Array.Find(strips, s => s.Contains(landed.X, landed.Y)) is { } strip
            && LandingGrading.Of(landed.Sink, landed.Speed, strip, landed.X, landed.Y, landed.Hard) is { } grade)
        {
            var p = Of(pilot);
            var previous = p.Records.GetValueOrDefault(strip.Id);
            var best = grade.Mark > previous;
            if (best) p.Records[strip.Id] = grade.Mark;
            var met = LandingGrading.Challenges(grade);
            var fresh = met & ~p.Challenges;
            p.Challenges |= met;
            context.Publish(new LandingGraded(pilot, strip.Id, grade, best, previous, met, fresh));
        }
        // the airliner takes a hard one on its big wheels (#1988)
        if (!landed.Hard || v.Spec.Heavy) return;
        var f = Frame(v);
        Sync(v, f);
        var before = v.Health;
        // a hard landing costs the gear a piece, never the whole aircraft
        v.Health = Math.Max(Math.Min(before, 1), before - AirZones.LandingHit(landed.Sink, landed.Speed));
        f.Zones.Spread(before - v.Health, AirZone.Gear);
        f.Health = v.Health;
        context.Publish(new VehicleImpact(v.Id, v.Position, 0.5));
    }

    // health is the truth: a drop goes into the zones, a rise repairs them
    private static void Sync(Vehicle v, Airframe f)
    {
        if (v.Wrecked) { f.Health = v.Health; return; }
        if (v.Health > f.Health + 0.5)
        {
            if (v.Health >= 99.5 || v.Health > f.Health + 20) { f.Zones.Reset(); f.Extended = false; }
            else f.Zones.Heal(v.Health - f.Health);
        }
        else if (v.Health < f.Health - 0.01) f.Zones.Spread(f.Health - v.Health);
        f.Health = v.Health;
    }

    public void Tick(SimContext context)
    {
        _clock += context.Delta;
        var all = vehicles.Vehicles;
        for (var i = 0; i < all.Count; i++)
        {
            var v = all[i];
            if (!Flies(v)) continue;
            if (!_frames.TryGetValue(v.Id, out var f))
            {
                if (v.Health >= 99.5) continue;
                f = Frame(v);
            }
            Sync(v, f);
            var fault = f.Zones.Fault();
            fault.Clock = _clock;
            v.Air = fault;
            // a burning aircraft gets once more time for an emergency landing
            if (v.Disabled && !f.Extended)
            {
                f.Extended = true;
                v.BurnLeft += AirZones.ExtraBurn;
            }
        }
        foreach (var id in _frames.Keys)
            if (vehicles.Find(id) is null) _frames.Remove(id);
    }

    public JsonNode Save()
    {
        var pilots = new JsonArray();
        foreach (var (player, p) in _pilots)
        {
            var records = new JsonObject();
            foreach (var (field, mark) in p.Records) records[field] = mark;
            pilots.Add(new JsonObject
            {
                ["player"] = player.Value, ["records"] = records, ["challenges"] = p.Challenges, ["duties"] = p.Duties, ["exam"] = p.Passed,
            });
        }
        return new JsonObject { ["pilots"] = pilots };
    }

    public void Load(JsonNode data)
    {
        _pilots.Clear();
        _frames.Clear();
        _seen.Clear();
        foreach (var o in data["pilots"].Objects()) Read(new PlayerId(o["player"].Int()), o);
    }

    /// <summary>A guest's own logbook, so a passed exam is not paid again; flights under way go on.</summary>
    public void Adopt(PlayerId player, JsonObject share)
    {
        foreach (var o in share["pilots"].Objects()) Read(player, o);
    }

    private void Read(PlayerId player, JsonObject o)
    {
        var p = Of(player);
        if (o["records"] is JsonObject records)
            foreach (var (field, mark) in records) p.Records[field] = mark.Num();
        (p.Challenges, p.Duties, p.Passed) = (o["challenges"].Int(), o["duties"].Int(), o["exam"].Flag());
    }
}
