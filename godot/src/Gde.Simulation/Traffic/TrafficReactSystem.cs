using Gde.Core;
using Gde.Vehicles;

namespace Gde.Traffic;

public enum ReactKind { CutIn, WrongWay, Close, CutAcross }

/// <summary>What a driver of the traffic does about how a player drives; seconds of each.</summary>
public readonly record struct Reaction(double Honk, double Gesture, double Swerve, double Stop, int Line);

/// <summary>A driver honked at or swore at a player. Line is null when he only honks.</summary>
public sealed record TrafficReacted(PlayerId Player, long Car, ReactKind Kind, WorldPos Where, double Honk, double Gesture, TextKey? Line) : IEvent;

/// <summary>The rules of game/js/trafficreact.js: a horn, a fist and a word, never violence.</summary>
public static class ReactRules
{
    public const double Scan = 36, Cooldown = 7, Lines = 3;
    private const double HalfLength = 2.1, HalfWidth = 0.9;

    public static ReactKind? Classify(in VehicleView car, double x, double y, double heading, double speed, double halfLength, double halfWidth)
    {
        double dx = x - car.Position.X, dy = y - car.Position.Y;
        if (dx * dx + dy * dy > Scan * Scan) return null;
        double fx = Math.Cos(car.Heading), fy = Math.Sin(car.Heading);
        double forward = dx * fx + dy * fy, side = dy * fx - dx * fy, same = Math.Cos(heading - car.Heading);
        var gap = Math.Abs(side) - HalfWidth - halfWidth;
        if (Math.Abs(forward) < HalfLength + halfLength && gap is > 0 and < 0.9)
        {
            var rx = Math.Cos(heading) * speed - fx * car.Speed;
            var ry = Math.Sin(heading) * speed - fy * car.Speed;
            if (rx * rx + ry * ry >= 81) return ReactKind.Close;
        }
        if (forward <= HalfLength) return null;
        if (Math.Abs(same) < 0.6 && forward - HalfLength < 16 && Math.Abs(side) < 7 && speed >= 3 && car.Speed >= 2
            && Math.Sin(heading - car.Heading) * (side > 0 ? -1 : 1) > 0) return ReactKind.CutAcross;
        if (same < -0.7 && forward < 34 && Math.Abs(side) < 2.2 && car.Speed - speed * same >= 6) return ReactKind.WrongWay;
        if (same > 0.8 && forward - HalfLength - halfLength < 9 && Math.Abs(side) < 1.9 && car.Speed - speed >= 2) return ReactKind.CutIn;
        return null;
    }

    /// <summary>A fixed temper per car: 0 honks, 1 gets angry, 2 lets it pass.</summary>
    public static int Temper(long car) => ((car * 7 + 3) % 10) switch { < 5 => 0, < 8 => 1, _ => 2 };

    /// <summary>The same throw for the same meeting on every computer.</summary>
    public static double Roll(long car, double time) => Gde.Folk.StreetFolk.Roll((int)car, (int)(time * 10), 77);

    public static Reaction? React(ReactKind kind, long car, double roll)
    {
        var temper = Temper(car);
        double honk = 0, gesture = 0, swerve = 0, stop = 0;
        switch (kind)
        {
            case ReactKind.WrongWay:
                (swerve, honk, gesture) = (2.2, temper == 2 ? 0 : 1.6, temper == 1 ? 2.4 : 0);
                break;
            case ReactKind.CutIn:
                if (temper == 2) return null;
                (honk, gesture) = (0.7, temper == 1 && roll < 0.7 ? 2.4 : 0);
                break;
            case ReactKind.CutAcross:
                (honk, stop, gesture) = (0.9, 1.4, temper == 1 ? 2.4 : 0);
                break;
            default:
                if (temper == 2 && roll > 0.3) return null;
                (honk, gesture) = (temper == 0 ? 0.7 : 0, temper != 0 || roll < 0.4 ? 2.4 : 0);
                break;
        }
        var says = gesture > 0 && roll < 0.5 || honk > 0 && gesture == 0 && roll < 0.22;
        return new Reaction(honk, gesture, swerve, stop, says ? (int)(roll * 6 * Lines) % (int)Lines : -1);
    }
}

/// <summary>The traffic answers every player behind a wheel on the road, not only the one who hosts.</summary>
public sealed class TrafficReactSystem(TrafficSystem traffic, VehicleSystem vehicles) : ISystem
{
    private static readonly TextKey[] Lines =
        [.. Enum.GetNames<ReactKind>().SelectMany(k => Enumerable.Range(0, (int)ReactRules.Lines).Select(i => new TextKey($"folk.driver.{k.ToLowerInvariant()}.{i}")))];

    private readonly Dictionary<long, double> _calmFrom = [];
    private readonly List<long> _old = [];

    public string Key => "traffic.react";

    public void Tick(SimContext context)
    {
        var time = context.Tick * Simulation.TickSeconds;
        var players = context.Players;
        for (var p = 0; p < players.Count; p++)
        {
            var id = players[p].Id;
            if (vehicles.VehicleOf(id) is not { } mine || mine.Driver != id || Math.Abs(mine.Speed) < 1
                || mine.Spec.Family == VehicleFamily.Boat || mine.Spec.Flies) continue;
            foreach (var car in traffic.Vehicles)
            {
                if (car.Kind != VehicleKind.Car) continue;
                if (_calmFrom.TryGetValue(car.Id, out var from) && time < from) continue;
                if (ReactRules.Classify(car, mine.X, mine.Y, mine.Heading, mine.Speed, mine.Spec.Length / 2, mine.Spec.Width / 2) is not { } kind) continue;
                _calmFrom[car.Id] = time + ReactRules.Cooldown;
                if (ReactRules.React(kind, car.Id, ReactRules.Roll(car.Id, time)) is not { } r) continue;
                TextKey? line = r.Line < 0 ? null : Lines[(int)kind * (int)ReactRules.Lines + r.Line];
                context.Publish(new TrafficReacted(id, car.Id, kind, car.Position, r.Honk, r.Gesture, line));
                // the traffic itself is steered after the loop over its views: both calls only mark the car
                if (r.Swerve > 0) traffic.Swerve(car.Id, r.Swerve);
                if (r.Stop > 0) traffic.Hold(car.Id, r.Stop);
            }
        }
        if (context.Tick % 900 != 0) return;
        _old.Clear();
        foreach (var (car, from) in _calmFrom)
            if (time > from) _old.Add(car);
        foreach (var car in _old) _calmFrom.Remove(car);
    }

    public void Reset() => _calmFrom.Clear();
}
