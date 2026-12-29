using Gde.Core;
using Gde.World;

namespace Gde.Transit;

/// <summary>The way a journey of the map takes through the world: the road for a taxi, the track or the line for the others.</summary>
public static class JourneyPaths
{
    private const double Sample = 15;

    public static Route? Road(IRoutePlanner roads, WorldPos from, WorldPos to)
    {
        if (roads.Find(new Point(from.X, from.Y), new Point(to.X, to.Y), TravelMode.Car) is not { } found) return null;
        return Make([.. found.Points.Select(p => (p.X, p.Y))]);
    }

    /// <summary>The stretch of track of the train of the timetable that runs from nearest to the start to nearest to the goal.</summary>
    public static Route? Rail(TrainPlan plan, WorldPos from, WorldPos to, double reach = 2000)
    {
        (TrainLeg Leg, double A, double B, double Off)? best = null;
        foreach (var leg in plan.Legs(DayType.Weekday))
        {
            double a = 0, aOff = reach;
            foreach (var call in leg.Calls)
            {
                if (call.Station < 0) continue;
                var at = leg.Path.At(call.Along).Position;
                var toOff = at.DistanceTo(to);
                if (aOff < reach && toOff < reach && (best is null || aOff + toOff < best.Value.Off)) best = (leg, a, call.Along, aOff + toOff);
                var fromOff = at.DistanceTo(from);
                if (fromOff < aOff) (a, aOff) = (call.Along, fromOff);
            }
        }
        return best is { } b ? Cut(b.Leg.Path, b.A, b.B) : null;
    }

    public static Route? Bus(IReadOnlyList<ServiceLine> lines, WorldPos from, WorldPos to, double reach = 600)
    {
        (ServiceLine Line, double A, double B, double Off)? best = null;
        foreach (var line in lines)
        {
            double a = 0, b = 0, aOff = reach, bOff = reach;
            foreach (var s in line.Stops)
            {
                var at = line.Route.At(s).Position;
                if (at.DistanceTo(from) is var x && x < aOff) (a, aOff) = (s, x);
                if (at.DistanceTo(to) is var y && y < bOff) (b, bOff) = (s, y);
            }
            if (aOff < reach && bOff < reach && Math.Abs(a - b) >= 500 && (best is null || aOff + bOff < best.Value.Off))
                best = (line, a, b, aOff + bOff);
        }
        return best is { } found ? Cut(found.Line.Route, found.A, found.B) : null;
    }

    private static Route? Cut(Route route, double a, double b)
    {
        var steps = (int)Math.Ceiling(Math.Abs(b - a) / Sample);
        var points = new (double X, double Y)[steps + 1];
        for (var i = 0; i <= steps; i++)
        {
            var at = route.At(a + (b - a) * i / Math.Max(1, steps)).Position;
            points[i] = (at.X, at.Y);
        }
        return Make(points);
    }

    private static Route? Make(IReadOnlyList<(double X, double Y)> points)
    {
        for (var i = 1; i < points.Count; i++)
            if (Math.Abs(points[i].X - points[0].X) + Math.Abs(points[i].Y - points[0].Y) > 1) return new Route(points);
        return null;
    }
}
