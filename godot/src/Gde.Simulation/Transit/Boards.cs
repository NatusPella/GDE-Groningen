using Gde.Core;

namespace Gde.Transit;

/// <summary>A row of the board at a bus stop: the line and the seconds of the game day until it is there.</summary>
public readonly record struct BusDeparture(int Line, string Ref, TextKey Name, double Seconds);

public static class BusBoard
{
    private const double SamePole = 20;

    /// <summary>Every line that stops at this pole, soonest first.</summary>
    public static List<BusDeparture> At(BusSystem buses, WorldPos pole, double daySeconds)
    {
        var rows = new List<BusDeparture>();
        foreach (var stop in buses.Stops)
        {
            if (Math.Abs(stop.Position.X - pole.X) > SamePole || Math.Abs(stop.Position.Y - pole.Y) > SamePole) continue;
            if (rows.Any(r => r.Line == stop.Line)) continue;
            var line = buses.Lines[stop.Line];
            rows.Add(new BusDeparture(stop.Line, line.Ref, line.Name, line.SecondsUntil(stop.Stop, daySeconds)));
        }
        rows.Sort(static (a, b) => a.Seconds.CompareTo(b.Seconds));
        return rows;
    }
}
