using Gde.Core;
using Gde.Vehicles;

namespace Gde.Aviation;

/// <summary>Variant empty: what the own story step asks, else the balloon hunt. Race invites the players standing by.</summary>
public sealed record StartHeliRun(PlayerId Player, string Variant = "", bool Race = false) : ICommand;

public sealed record JoinHeliRace(PlayerId Player, bool Join) : ICommand;

public sealed record StopHeliRun(PlayerId Player) : ICommand;

public sealed record HeliRaceInvited(PlayerId Player, PlayerId By, double Seconds) : IEvent;

public sealed record HeliRunSaid(PlayerId Player, TextKey Text) : IEvent;

/// <summary>Where the run stands, a few times a second: Index of Count counts the rings, Progress (0 to 1) a hold or catch.</summary>
public sealed record HeliRunState(PlayerId Player, string Variant, HeliLegKind Leg, int Index, int Count, double X, double Y, double Z,
    double TimeLeft, double Progress, int Score, int Hit = 0) : IEvent;

/// <summary>Place 0 outside a race; Seconds includes the penalty of missed rings there.</summary>
public sealed record HeliRunEnded(PlayerId Player, string Variant, bool Success, int Score, int Medal, int Rings, int RingsTotal,
    double Seconds, int Place) : IEvent;

/// <summary>
/// The helicopter runs of the UMCG pad (game/js/helirun.js): the balloon hunt, the five kinds of aerial work and
/// the ring race against each other (heliringrules.js). Everybody flies their own heli; the run belongs to the
/// player and nobody is host of it. A run starts airborne above the pad. Not saved: a load ends it.
/// </summary>
public sealed class HeliRunSystem(VehicleSystem vehicles, Func<double, double, double> ground) : ISystem
{
    public const double StartReach = 40, InviteRadius = 60, InviteSeconds = 10, MissPenalty = 6, RaceCap = 420, AfterWinner = 90;
    private const double StateEvery = 0.2;
    private const string Model = "wiekenwubbo";

    private sealed class Balloon
    {
        public double X = HeliPlan.BalloonX, Y = HeliPlan.BalloonY, Z = HeliPlan.BalloonCruise, T;
    }

    private sealed class Race
    {
        public double Seconds, Deadline = RaceCap, Lobby = InviteSeconds;
        public bool Flying;
        public PlayerId Starter;
        public readonly List<PlayerId> Joined = [], Invited = [];
        public readonly List<double> Finished = [];
    }

    private sealed class Run
    {
        public required PlayerId Player;
        public required HeliVariant Variant;
        public EntityId Heli;
        public WorldPos From;
        public Race? Race;
        public readonly Balloon Balloon = new();
        public int Leg, Ring, Hit, Missed, Score;
        public double Seconds, TimeLeft, Progress, Bump, Rough, Since = StateEvery;
        public (double X, double Y, double Z)? Previous;
        public (double X, double Y)? Velocity;
    }

    private readonly List<Run> _runs = [];
    private readonly List<Race> _races = [];

    public string Key => "aviation.heliruns";

    /// <summary>The story gate and whatever else keeps somebody from starting: the reason, or null.</summary>
    public Func<PlayerId, TextKey?>? Locked { get; set; }

    /// <summary>The story step the player is at, which picks the variant.</summary>
    public Func<PlayerId, string?>? Step { get; set; }

    public bool Flying(PlayerId player) => Find(player) is not null;

    public static bool AtPad(WorldPos at) =>
        Math.Sqrt(Math.Pow(at.X - HeliPlan.PadX, 2) + Math.Pow(at.Y - HeliPlan.PadY, 2)) <= StartReach;

    private Run? Find(PlayerId player)
    {
        foreach (var r in _runs)
            if (r.Player == player) return r;
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartHeliRun start: Start(start, context); break;
            case JoinHeliRace join: Join(join, context); break;
            case StopHeliRun stop:
                if (Find(stop.Player) is { } run) End(run, false, context);
                else
                    foreach (var race in _races)
                        if (!race.Flying) race.Joined.Remove(stop.Player);
                break;
        }
    }

    private TextKey? Refusal(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { Connected: true } player) return new TextKey("heli.refused.busy");
        if (Flying(id) || vehicles.VehicleOf(id) is not null) return new TextKey("heli.refused.busy");
        return !AtPad(player.Position) ? new TextKey("heli.refused.far") : Locked?.Invoke(id);
    }

    private void Start(StartHeliRun start, SimContext context)
    {
        if (Refusal(start.Player, context) is { } why) { context.Publish(new HeliRunSaid(start.Player, why)); return; }
        var id = start.Race ? HeliPlan.Tour : start.Variant.Length > 0 ? start.Variant : HeliPlan.VariantOf(Step?.Invoke(start.Player));
        if (HeliPlan.Build(id) is not { } variant) return;
        if (start.Race)
        {
            if (_races.Exists(r => !r.Flying)) { Join(new JoinHeliRace(start.Player, true), context); return; }
            var race = new Race { Starter = start.Player };
            race.Joined.Add(start.Player);
            var here = context.Find(start.Player)!.Position;
            foreach (var other in context.Players)
                if (other.Id != start.Player && other.Connected && !Flying(other.Id) && other.Position.DistanceTo(here) <= InviteRadius)
                {
                    race.Invited.Add(other.Id);
                    context.Publish(new HeliRaceInvited(other.Id, start.Player, InviteSeconds));
                }
            _races.Add(race);
            if (race.Invited.Count == 0) Launch(race, context);
            return;
        }
        Fly(start.Player, variant, null, 0, context);
    }

    private void Join(JoinHeliRace join, SimContext context)
    {
        if (_races.Find(r => !r.Flying) is not { } race) return;
        race.Invited.Remove(join.Player);
        if (join.Join && !race.Joined.Contains(join.Player))
        {
            if (Refusal(join.Player, context) is { } why) context.Publish(new HeliRunSaid(join.Player, why));
            else race.Joined.Add(join.Player);
        }
        if (race.Invited.Count == 0) Launch(race, context);
    }

    private void Launch(Race race, SimContext context)
    {
        race.Joined.RemoveAll(p => context.Find(p) is not { Connected: true } || Flying(p) || vehicles.VehicleOf(p) is not null);
        race.Flying = true;
        var variant = HeliPlan.Build(HeliPlan.Tour)!;
        // a race is over the last ring: no balloon to catch
        variant = variant with { TimeLimit = 0, Legs = [variant.Legs[0]] };
        for (var i = 0; i < race.Joined.Count; i++)
            Fly(race.Joined[i], variant, race, (i - (race.Joined.Count - 1) / 2.0) * HeliPlan.StartSide, context);
    }

    private void Fly(PlayerId id, HeliVariant variant, Race? race, double side, SimContext context)
    {
        if (context.Find(id) is not { } player) return;
        var first = variant.Legs[0] is { Kind: HeliLegKind.Rings } leg ? (leg.Rings[0].X, leg.Rings[0].Y) : (variant.Legs[0].X, variant.Legs[0].Y);
        var heading = Math.Atan2(first.Item2 - HeliPlan.PadY, first.Item1 - HeliPlan.PadX);
        double x = HeliPlan.PadX - Math.Sin(heading) * side, y = HeliPlan.PadY + Math.Cos(heading) * side;
        (x, y) = HeliSpot.Find(x, y, heading, [.. vehicles.Vehicles.Where(v => v.Spec.Family == Gde.Vehicles.VehicleFamily.Helicopter).Select(v => (v.X, v.Y))]);
        var run = new Run { Player = id, Variant = variant, From = player.Position, Race = race, TimeLeft = variant.TimeLimit };
        var heli = vehicles.Spawn(Model, x, y, heading, lent: true);
        run.Heli = heli.Id;
        player.Position = new WorldPos(x, y, heli.Z);
        vehicles.Handle(new EnterVehicle(id, heli.Id, 0), context);
        heli.Z = ground(x, y) + HeliPlan.StartHeight;
        heli.OnGround = false;
        heli.Rotor = 1;
        _runs.Add(run);
        context.Publish(new HeliRunSaid(id, new TextKey($"heli.run.{variant.Id}.sub")));
    }

    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        for (var i = _races.Count - 1; i >= 0; i--)
        {
            var race = _races[i];
            if (!race.Flying)
            {
                if ((race.Lobby -= dt) <= 0) { race.Invited.Clear(); Launch(race, context); }
                continue;
            }
            race.Seconds += dt;
            if (!_runs.Exists(r => r.Race == race)) _races.RemoveAt(i);
        }
        for (var i = _runs.Count - 1; i >= 0; i--)
        {
            if (i >= _runs.Count) continue;
            var run = _runs[i];
            if (context.Find(run.Player) is not { Connected: true } || vehicles.Find(run.Heli) is not { Disabled: false, Wrecked: false } heli
                || heli.Driver != run.Player)
                End(run, false, context);
            else Step1(run, heli, context);
        }
    }

    private void Step1(Run run, Vehicle heli, SimContext context)
    {
        var dt = context.Delta;
        run.Seconds += dt;
        var variant = run.Variant;
        double speed = Math.Sqrt(heli.DriftX * heli.DriftX + heli.DriftY * heli.DriftY);
        if (variant.Comfort)
        {
            if (run.Velocity is { } v && (Math.Sqrt(Math.Pow(heli.DriftX - v.X, 2) + Math.Pow(heli.DriftY - v.Y, 2)) / dt > HeliPlan.ComfortAcceleration
                || Math.Abs(heli.VerticalSpeed) > HeliPlan.ComfortClimb)) run.Rough += dt;
            run.Velocity = (heli.DriftX, heli.DriftY);
        }
        var leg = variant.Legs[run.Leg];
        if (leg.Kind == HeliLegKind.Catch) StepBalloon(run.Balloon, dt);
        switch (leg.Kind)
        {
            case HeliLegKind.Rings:
                var passed = HeliPlan.Pass(leg.Rings, run.Ring, run.Previous, heli.X, heli.Y, heli.Z);
                run.Previous = (heli.X, heli.Y, heli.Z);
                if (passed is not { } hit) break;
                // too fast and the banner cannot be read
                hit &= leg.MaxSpeed <= 0 || speed <= leg.MaxSpeed;
                if (hit)
                {
                    run.Hit++;
                    run.Score += HeliPlan.RingScore;
                    if (variant.TimeLimit > 0) run.TimeLeft += variant.RingBonus;
                }
                else run.Missed++;
                context.Publish(new HeliRunSaid(run.Player, new TextKey(hit ? "heli.ring.hit" : "heli.ring.miss")));
                run.Since = StateEvery;
                if (++run.Ring >= leg.Rings.Length && Next(run, context)) return;
                break;
            case HeliLegKind.Hold:
                run.Progress = Math.Clamp(run.Progress + (HeliPlan.Holds(leg, heli.X, heli.Y, heli.Z, speed, heli.Heading) ? dt : -dt * HeliPlan.HoldDrain) / HeliPlan.HoldNeed, 0, 1);
                if (run.Progress < 1) break;
                run.Score += HeliPlan.PhotoScore;
                context.Publish(new HeliRunSaid(run.Player, new TextKey("heli.photo")));
                if (Next(run, context)) return;
                break;
            case HeliLegKind.Catch:
                var b = run.Balloon;
                double lateral = Math.Sqrt(Math.Pow(heli.X - b.X, 2) + Math.Pow(heli.Y - b.Y, 2)), above = heli.Z - b.Z;
                var (bvx, bvy) = BalloonVelocity(b);
                var still = Math.Sqrt(Math.Pow(heli.DriftX - bvx, 2) + Math.Pow(heli.DriftY - bvy, 2)) < HeliPlan.CatchSpeed;
                run.Bump -= dt;
                if (lateral < HeliPlan.CatchBump && above > -6 && above < 22 && run.Bump <= 0)
                {
                    run.Bump = 2;
                    run.Score -= HeliPlan.BumpPenalty;
                    run.Progress = Math.Max(0, run.Progress - 1 / HeliPlan.CatchNeed);
                    context.Publish(new HeliRunSaid(run.Player, new TextKey("heli.bump")));
                }
                var zone = still && above >= HeliPlan.CatchLow && above <= HeliPlan.CatchHigh && lateral > HeliPlan.CatchNear && lateral < HeliPlan.CatchFar;
                run.Progress = Math.Clamp(run.Progress + (zone ? dt : -dt * HeliPlan.CatchDrain) / HeliPlan.CatchNeed, 0, 1);
                if (run.Progress >= 1)
                {
                    run.Score += HeliPlan.CatchScore;
                    context.Publish(new HeliRunSaid(run.Player, new TextKey("heli.caught")));
                    if (Next(run, context)) return;
                }
                else if (Math.Sqrt(Math.Pow(b.X - HeliPlan.BalloonX, 2) + Math.Pow(b.Y - HeliPlan.BalloonY, 2)) > HeliPlan.BalloonGone) { End(run, false, context); return; }
                break;
            case HeliLegKind.Pad:
                if (!heli.OnGround || Math.Sqrt(Math.Pow(heli.X - HeliPlan.PadX, 2) + Math.Pow(heli.Y - HeliPlan.PadY, 2)) > HeliPlan.PadRadius * 2) break;
                run.Score += variant.LandScore;
                if (variant.Comfort) run.Score += (int)Math.Round(Math.Clamp(HeliPlan.ComfortMax - run.Rough * HeliPlan.ComfortPer, 0, HeliPlan.ComfortMax));
                if (Next(run, context)) return;
                break;
        }
        if (variant.TimeLimit > 0 && (run.TimeLeft -= dt) <= 0 || run.Race is { } race && race.Seconds >= race.Deadline)
        {
            End(run, false, context);
            return;
        }
        if ((run.Since += dt) < StateEvery) return;
        run.Since = 0;
        Report(run, context);
    }

    private static (double, double) BalloonVelocity(Balloon b)
    {
        var k = Math.Clamp(b.T / 12, 0, 1) * HeliPlan.BalloonSpeed;
        return (Math.Cos(HeliPlan.BalloonHeading) * k, Math.Sin(HeliPlan.BalloonHeading) * k);
    }

    private static void StepBalloon(Balloon b, double dt)
    {
        b.T += dt;
        var (vx, vy) = BalloonVelocity(b);
        b.X += vx * dt;
        b.Y += vy * dt;
    }

    private void Report(Run run, SimContext context)
    {
        var leg = run.Variant.Legs[run.Leg];
        var (x, y, z) = leg.Kind switch
        {
            HeliLegKind.Rings => (leg.Rings[run.Ring].X, leg.Rings[run.Ring].Y, leg.Rings[run.Ring].Z),
            HeliLegKind.Hold => (leg.X, leg.Y, leg.Z),
            HeliLegKind.Catch => (run.Balloon.X, run.Balloon.Y, run.Balloon.Z + HeliPlan.CatchAim),
            _ => (HeliPlan.PadX, HeliPlan.PadY, ground(HeliPlan.PadX, HeliPlan.PadY)),
        };
        context.Publish(new HeliRunState(run.Player, run.Variant.Id, leg.Kind, run.Ring, leg.Rings.Length, x, y, z,
            run.Variant.TimeLimit > 0 ? run.TimeLeft : 0, run.Progress, run.Score, run.Hit));
    }

    private bool Next(Run run, SimContext context)
    {
        (run.Ring, run.Progress, run.Previous, run.Since) = (0, 0, null, StateEvery);
        if (++run.Leg < run.Variant.Legs.Length) return false;
        run.Leg--;
        End(run, true, context);
        return true;
    }

    private void End(Run run, bool success, SimContext context)
    {
        _runs.Remove(run);
        var total = run.Variant.Legs.Sum(l => l.Rings.Length);
        if (success && run.Variant.TimeLimit > 0) run.Score += (int)Math.Round(Math.Max(0, run.TimeLeft) * HeliPlan.TimeScore);
        var score = Math.Max(0, run.Score);
        var medal = HeliPlan.Medal(run.Variant, success, score);
        var (seconds, place) = (run.Seconds, 0);
        if (run.Race is { } race && success)
        {
            seconds += run.Missed * MissPenalty;
            if (race.Finished.Count == 0) race.Deadline = Math.Min(race.Deadline, race.Seconds + AfterWinner);
            // the penalties count, so the place is who is quicker so far and not who crossed first
            place = 1 + race.Finished.Count(t => t < seconds);
            race.Finished.Add(seconds);
        }
        // the lent heli goes back and its pilot stands where they started
        if (context.Find(run.Player) is { } player)
        {
            if (vehicles.VehicleOf(run.Player)?.Id == run.Heli) vehicles.Eject(run.Player, context);
            player.Position = run.From;
        }
        if (vehicles.Find(run.Heli) is { } heli && heli.Driver is null) vehicles.Remove(run.Heli);
        context.Publish(new HeliRunEnded(run.Player, run.Variant.Id, success, score, medal, run.Hit, total, seconds, place));
        if (!success || run.Race is not null) return;
        context.Publish(new Gde.Activities.ActivityXp(run.Player, "lucht", medal * 10));
        context.Publish(new Gde.Progress.AchievementEarned(run.Player, "umcg_heli"));
        if (run.Variant.Id != HeliPlan.Tour) return;
        context.Publish(new Gde.Progress.AchievementEarned(run.Player, "ballonjacht"));
        if (medal == 3) context.Publish(new Gde.Progress.AchievementEarned(run.Player, "ballonjacht_goud"));
    }

    public void Reset()
    {
        _runs.Clear();
        _races.Clear();
    }
}
