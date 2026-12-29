using Gde.Core;

namespace Gde.Transit;

public enum RideMode : byte { Train, Bus, Taxi }

/// <summary>One way to get somewhere. Seconds are real travel time; Blocked is a text key, or null when it can be taken.</summary>
public sealed record TravelOption(RideMode Mode, double Metres, long Price, double Seconds, string Line, TextKey? Blocked);

/// <summary>Prices and travel times of a trip (game/js/ovopties.js and reistijd.js). Pure.</summary>
public static class TravelOptions
{
    public const double PublicMin = 1500, TaxiMin = 300;
    private const double StationWalk = 1500, StopWalk = 600, Detour = 1.25, Walk = 1.5;
    private const double CarSpeed = 22, TrainSpeed = 17, BusSpeed = 14, TaxiWait = 120, BusWait = 300, TrainWait = 420;

    public static long TrainPrice(double metres) => (long)Math.Clamp(Math.Round(3 + metres / 900, MidpointRounding.AwayFromZero), 4, 8);
    public static long TaxiPrice(double metres) => Math.Max(5, (long)Math.Round(5 + metres / 700, MidpointRounding.AwayFromZero));
    public const long BusPrice = 3;

    private static double Distance(double ax, double ay, double bx, double by) => Math.Sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

    /// <summary>The taxi always; train and bus only when they go there.</summary>
    public static List<TravelOption> Find(WorldPos from, WorldPos to, IReadOnlyList<(double X, double Y)> stations, IReadOnlyList<ServiceLine> buses)
    {
        var direct = from.DistanceTo(to);
        var options = new List<TravelOption>();
        if (direct >= PublicMin)
        {
            if (Nearest(stations, from) is { } a && Nearest(stations, to) is { } b && a.Index != b.Index)
            {
                var rail = Distance(stations[a.Index].X, stations[a.Index].Y, stations[b.Index].X, stations[b.Index].Y) * 1.1;
                options.Add(new TravelOption(RideMode.Train, rail, TrainPrice(rail), (a.Off + b.Off) / Walk + TrainWait + rail / TrainSpeed, "", null));
            }
            (ServiceLine Line, double Length, double Walking)? best = null;
            foreach (var line in buses)
            {
                if (Stop(line, from) is not { } on || Stop(line, to) is not { } off || Math.Abs(on.S - off.S) < 500) continue;
                if (best is null || on.Off + off.Off < best.Value.Walking) best = (line, Math.Abs(on.S - off.S), on.Off + off.Off);
            }
            if (best is { } bus)
                options.Add(new TravelOption(RideMode.Bus, bus.Length, BusPrice, bus.Walking / Walk + BusWait + bus.Length / BusSpeed, bus.Line.Ref, null));
        }
        var road = Math.Max(1, direct * Detour);
        options.Add(new TravelOption(RideMode.Taxi, road, TaxiPrice(road), road / CarSpeed + TaxiWait, "",
            direct < TaxiMin ? new TextKey("map.travel.too_near") : null));
        return options;
    }

    /// <summary>
    /// What the train and the bus of <see cref="Find"/> would run, for the preview on the map (ovkaart.js): the walk
    /// there, the ride and the walk on. A taxi has the ordinary route.
    /// </summary>
    public static List<(RideMode Mode, (double X, double Y)[] Walk1, (double X, double Y)[] Ride, (double X, double Y)[] Walk2)> Lines(
        WorldPos from, WorldPos to, IReadOnlyList<(double X, double Y)> stations, IReadOnlyList<ServiceLine> buses)
    {
        var lines = new List<(RideMode, (double, double)[], (double, double)[], (double, double)[])>();
        if (from.DistanceTo(to) < PublicMin) return lines;
        if (Nearest(stations, from) is { } a && Nearest(stations, to) is { } b && a.Index != b.Index)
            lines.Add((RideMode.Train, [(from.X, from.Y), stations[a.Index]], [stations[a.Index], stations[b.Index]], [stations[b.Index], (to.X, to.Y)]));
        (ServiceLine Line, double On, double Off, double Walking)? best = null;
        foreach (var line in buses)
        {
            if (Stop(line, from) is not { } on || Stop(line, to) is not { } off || Math.Abs(on.S - off.S) < 500) continue;
            if (best is null || on.Off + off.Off < best.Value.Walking) best = (line, on.S, off.S, on.Off + off.Off);
        }
        if (best is { } bus)
        {
            var steps = (int)Math.Ceiling(Math.Abs(bus.Off - bus.On) / 60);
            var ride = new (double, double)[steps + 1];
            for (var i = 0; i <= steps; i++)
            {
                var at = bus.Line.Route.At(bus.On + (bus.Off - bus.On) * i / steps).Position;
                ride[i] = (at.X, at.Y);
            }
            lines.Add((RideMode.Bus, [(from.X, from.Y), ride[0]], ride, [ride[^1], (to.X, to.Y)]));
        }
        return lines;
    }

    private static (int Index, double Off)? Nearest(IReadOnlyList<(double X, double Y)> stations, WorldPos at)
    {
        (int, double)? best = null;
        var reach = StationWalk;
        for (var i = 0; i < stations.Count; i++)
        {
            var d = Distance(stations[i].X, stations[i].Y, at.X, at.Y);
            if (d <= reach) (best, reach) = ((i, d), d);
        }
        return best;
    }

    private static (double S, double Off)? Stop(ServiceLine line, WorldPos at)
    {
        (double, double)? best = null;
        var reach = StopWalk;
        foreach (var s in line.Stops)
        {
            var p = line.Route.At(s).Position;
            if (Math.Abs(p.X - at.X) > reach || Math.Abs(p.Y - at.Y) > reach) continue;
            var d = p.DistanceTo(at);
            if (d <= reach) (best, reach) = ((s, d), d);
        }
        return best;
    }
}
