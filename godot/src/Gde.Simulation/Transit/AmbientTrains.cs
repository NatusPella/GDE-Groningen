namespace Gde.Transit;

/// <summary>Where an ambient train is: distance along its line, speed and the way it drives (+1 up the line).</summary>
public readonly record struct AmbientState(double Along, double Speed, int Direction, double HaltLeft = 0);

/// <summary>
/// The trains that keep the open track alive (game/js/ambienttrains.js): a few per line, to and fro with a halt of 30 to 60
/// seconds. Where a train is follows from the line and the second of the day alone, so every player sees the same without
/// a message. The timetabled trains stay the ones to board.
/// </summary>
public sealed class AmbientLine
{
    public const double Cruise = 26, Acceleration = 0.8, MinHalt = 30, MaxHalt = 60;
    private const int PerSection = 2;

    private readonly record struct Leg(double From, double To, bool Halt, double S, double Distance, int Direction);
    private sealed record Section(Leg[] Legs, double Period);

    private readonly List<(Section Section, double Phase)> _trains = [];
    public int Count => _trains.Count;
    /// <summary>The time after which a train is where it was; a whole part of a day.</summary>
    public double Period(int train) => _trains[train].Section.Period;

    /// <param name="stops">Distances of the stops inside the built world, in the order of the line.</param>
    public AmbientLine(string name, IReadOnlyList<double> stops)
    {
        var sections = new List<Section>();
        for (var a = 0; a < stops.Count - 1;)
        {
            var b = a + 1;
            if (Build(name, stops, a, b) is not { } section) { a++; continue; }
            while (b + 1 < stops.Count && Build(name, stops, a, b + 1) is { } larger) (section, b) = (larger, b + 1);
            sections.Add(section);
            a = b;
        }
        for (var i = 0; i < sections.Count; i++)
            for (var j = 0; j < PerSection; j++)
                _trains.Add((sections[i], (j + Roll($"{name}|0|fase{i}")) / PerSection * sections[i].Period));
    }

    // one cycle there and back over the stops first..last; null when it does not fit in a day
    private static Section? Build(string name, IReadOnlyList<double> stops, int first, int last)
    {
        var count = last - first + 1;
        var order = new List<int>();
        for (var k = 0; k < count; k++) order.Add(k);
        for (var k = count - 2; k >= 1; k--) order.Add(k);
        var legs = new List<Leg>();
        double t = 0;
        for (var q = 0; q < order.Count; q++)
        {
            var k = order[q];
            var direction = q < count - 1 ? 1 : -1;
            var halt = MinHalt + Roll($"{name}|0|h{first + k}|{direction}") * (MaxHalt - MinHalt);
            var at = stops[first + k];
            legs.Add(new(t, t + halt, true, at, 0, direction));
            t += halt;
            var next = order[(q + 1) % order.Count];
            var distance = Math.Abs(stops[first + next] - at);
            var time = RideSeconds(distance);
            legs.Add(new(t, t + time, false, at, distance, next > k ? 1 : -1));
            t += time;
        }
        const double day = Gde.Environment.DayClock.DaySeconds;
        if (t > day) return null;
        var period = day / Math.Floor(day / t);
        // the rest of the period is spent standing at the two ends
        bool End(Leg leg) => leg.Halt && (leg.S == stops[first] || leg.S == stops[last]);
        var extra = (period - t) / legs.Count(End);
        double shift = 0;
        for (var i = 0; i < legs.Count; i++)
        {
            var leg = legs[i] with { From = legs[i].From + shift, To = legs[i].To + shift };
            if (End(leg)) { leg = leg with { To = leg.To + extra }; shift += extra; }
            legs[i] = leg;
        }
        return new Section([.. legs], period);
    }

    private static double RideSeconds(double distance) => distance >= Cruise * Cruise / Acceleration
        ? distance / Cruise + Cruise / Acceleration : 2 * Math.Sqrt(distance / Acceleration);

    public AmbientState At(int train, double seconds)
    {
        var (section, phase) = _trains[train];
        var t = Gde.Environment.DayClock.Wrap(seconds + phase, section.Period);
        var leg = section.Legs[^1];
        foreach (var candidate in section.Legs)
            if (t < candidate.To) { leg = candidate; break; }
        if (leg.Halt) return new(leg.S, 0, leg.Direction, leg.To - t);
        var (x, v) = Ride(t - leg.From, leg.Distance);
        return new(leg.S + leg.Direction * x, v, leg.Direction);
    }

    // accelerate, cruise, brake
    private static (double X, double Speed) Ride(double t, double distance)
    {
        var total = RideSeconds(distance);
        if (t <= 0) return (0, 0);
        if (t >= total) return (distance, 0);
        var peak = distance >= Cruise * Cruise / Acceleration ? Cruise : Math.Sqrt(Acceleration * distance);
        var up = peak / Acceleration;
        double Covered(double s) => s <= up ? 0.5 * Acceleration * s * s : 0.5 * Acceleration * up * up + peak * (s - up);
        return t <= total / 2 ? (Covered(t), Math.Min(peak, Acceleration * t))
            : (distance - Covered(total - t), Math.Min(peak, Acceleration * (total - t)));
    }

    // FNV-1a over the UTF-16 units, as the browser game
    private static double Roll(string text)
    {
        var h = 2166136261u;
        foreach (var c in text) h = unchecked((h ^ c) * 16777619u);
        h ^= h >> 15;
        h = unchecked(h * 2246822507u);
        h ^= h >> 13;
        return h % 1000003 / 1000003.0;
    }
}
