using Gde.Environment;

namespace Gde.Game.Transit;

public enum AircraftKind : byte { Prop, Jet, Glider }

/// <summary>Heading as everywhere (0 east, towards positive Y); Pitch up and Bank (positive to the right) in radians.</summary>
public readonly record struct AircraftPose(long Id, AircraftKind Kind, double X, double Y, double Height, double Heading, double Pitch, double Bank);

/// <summary>
/// Ambient air traffic (game/js/ambientaircraft.js, compact): circuits at Eelde, jets high up and gliders on a dry
/// day. A pure function of the clock, so it is the same for every player and nothing is sent around.
/// </summary>
public static class AirTraffic
{
    public const double EeldeX = 1764.51, EeldeY = 9959.94; // game/vliegplekken.json
    private const double RunwayHeading = -0.7, RunwayLength = 1500, Radius = 430, Circuit = 300;
    private const double Climb = 44, Cruise = 46, Final = 36, JetSpeed = 185, JetLine = 36000;

    // the circuit in runway coordinates: along the runway from its start, sideways, height, speed
    private static readonly (double X, double Y, double Height, double Speed, double At)[] Path = BuildCircuit();
    private static readonly double Lap = DayClock.DaySeconds / Math.Floor(DayClock.DaySeconds / (Path[^1].At + 20));

    private static (double, double, double, double, double)[] BuildCircuit()
    {
        var points = new List<(double X, double Y, double Height, double Speed)> { (0, 0, 0, 2), (450, 0, 0, 32), (1950, 0, 170, Climb) };
        void Turn(double cx, double cy, double from, double height, double speed)
        {
            for (var k = 1; k <= 6; k++)
            {
                var a = from + k * Math.PI / 12;
                points.Add((cx + Radius * Math.Cos(a), cy + Radius * Math.Sin(a), height, speed));
            }
        }
        const double back = -1450, side = 2 * Radius + 200;
        Turn(1950, Radius, -Math.PI / 2, 220, Cruise);
        points.Add((1950 + Radius, side - Radius, Circuit, Cruise));
        Turn(1950, side - Radius, 0, Circuit, Cruise);
        points.Add((back, side, Circuit, Cruise));
        Turn(back, side - Radius, Math.PI / 2, 190, Final + 6);
        points.Add((back - Radius, Radius, 100, Final + 4));
        Turn(back, Radius, Math.PI, 75, Final);
        points.Add((120, 0, 0, 30));
        points.Add((RunwayLength * 0.6, 0, 0, 3));
        var result = new (double, double, double, double, double)[points.Count];
        double at = 0;
        for (var i = 0; i < points.Count; i++)
        {
            var p = points[i];
            if (i > 0) at += Math.Sqrt(Math.Pow(p.X - points[i - 1].X, 2) + Math.Pow(p.Y - points[i - 1].Y, 2)) / ((p.Speed + points[i - 1].Speed) / 2);
            result[i] = (p.X, p.Y, p.Height, p.Speed, at);
        }
        return result;
    }

    private static double Hash(long a, long b)
    {
        var h = (ulong)(a * 73856093) ^ (ulong)(b * 19349663);
        h = (h ^ (h >> 13)) * 0x9E3779B97F4A7C15;
        return (h >> 11) * (1.0 / (1UL << 53));
    }

    private static AircraftPose Prop(long id, double t)
    {
        var i = 0;
        while (i + 2 < Path.Length && Path[i + 1].At <= t) i++;
        var (a, b) = (Path[i], Path[i + 1]);
        var f = Math.Clamp((t - a.At) / (b.At - a.At), 0, 1);
        double u = a.X + (b.X - a.X) * f, w = a.Y + (b.Y - a.Y) * f, cos = Math.Cos(RunwayHeading), sin = Math.Sin(RunwayHeading);
        var local = Math.Atan2(b.Y - a.Y, b.X - a.X);
        var turn = i + 2 < Path.Length ? Math.IEEERemainder(Math.Atan2(Path[i + 2].Y - b.Y, Path[i + 2].X - b.X) - local, Math.Tau) : 0;
        var start = -RunwayLength / 2;
        var pitch = Math.Atan2(b.Height - a.Height, Math.Sqrt(Math.Pow(b.X - a.X, 2) + Math.Pow(b.Y - a.Y, 2)));
        return new AircraftPose(id, AircraftKind.Prop, EeldeX + cos * (start + u) - sin * w, EeldeY + sin * (start + u) + cos * w,
            a.Height + (b.Height - a.Height) * f, local + RunwayHeading, pitch, Math.Abs(turn) < 0.4 ? turn * 1.6 * f : 0);
    }

    /// <summary>Fills <paramref name="aircraft"/> (cleared first). <paramref name="daySeconds"/> are the clock's real seconds into the day.</summary>
    public static void Active(int day, double daySeconds, bool rain, List<AircraftPose> aircraft)
    {
        aircraft.Clear();
        var hour = DayClock.ToHour(daySeconds);
        if (hour is >= 7 and < 22)
        {
            var t = DayClock.Wrap(daySeconds, Lap);
            if (t <= Path[^1].At) aircraft.Add(Prop(1, t));
        }
        // a jet every 160 seconds, on a straight line over the city or the airport
        var slot = (long)(daySeconds / 160);
        var number = day * 16L + slot;
        var since = daySeconds - slot * 160;
        if (Hash(number, 1) < 0.7 && since * JetSpeed <= JetLine)
        {
            double heading = Hash(number, 2) * Math.Tau, offset = (Hash(number, 3) - 0.5) * 7000, along = since * JetSpeed - JetLine / 2;
            double midY = Hash(number, 4) < 0.5 ? 0 : EeldeY;
            aircraft.Add(new AircraftPose(100 + number, AircraftKind.Jet, EeldeX + Math.Cos(heading) * along - Math.Sin(heading) * offset,
                midY + Math.Sin(heading) * along + Math.Cos(heading) * offset, 1500 + Hash(number, 5) * 900, heading, 0, 0));
        }
        if (rain || hour is < 10.5 or >= 17.5) return;
        for (var g = 0; g < 2; g++)
        {
            const double r = 200, speed = 27;
            var angle = daySeconds * speed / r * (g == 0 ? 1 : -1) + g * 2;
            var height = 330 + 180 * (1 - Math.Cos(daySeconds / 90 + g * 3));
            aircraft.Add(new AircraftPose(2 + g, AircraftKind.Glider, EeldeX - 2500 + g * 1700 + r * Math.Cos(angle), EeldeY - 1800 - g * 2400 + r * Math.Sin(angle),
                height, angle + (g == 0 ? 1 : -1) * Math.PI / 2, 0, g == 0 ? 0.35 : -0.35));
        }
    }
}
