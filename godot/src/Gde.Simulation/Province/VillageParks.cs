using System.Text.Json;

namespace Gde.Province;

/// <summary>A football ground: middle, direction of its long side and area in square metres.</summary>
public readonly record struct PitchPlot(double X, double Y, double Angle, double Area)
{
    /// <summary>Length and width in metres of the pitch drawn here.</summary>
    public (double Length, double Width) Size => Area >= 4500 ? (90, 56) : Area >= 1500 ? (55, 34) : (32, 20);
}

/// <summary>A village park with its invented club (game/js/voetbalparken.js): the home ground and the training fields.</summary>
public sealed record VillagePark(long Id, uint Shirt, PitchPlot Ground, PitchPlot[] Training)
{
    public string NameKey => $"province.club.{Id}";
}

public sealed class VillageParks
{
    public IReadOnlyList<VillagePark> All { get; }

    private VillageParks(IReadOnlyList<VillagePark> parks) => All = parks;

    public static VillageParks Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        static PitchPlot Plot(JsonElement p) => new(p[0].GetDouble(), p[1].GetDouble(), p[2].GetDouble(), p[3].GetDouble());
        return new VillageParks([.. document.RootElement.EnumerateArray().Select(c => new VillagePark(c.GetProperty("id").GetInt64(),
            c.GetProperty("shirt").GetUInt32(), Plot(c.GetProperty("park")), [.. c.GetProperty("more").EnumerateArray().Select(Plot)]))]);
    }

    public void Near(double x, double y, double reach, List<VillagePark> into)
    {
        into.Clear();
        foreach (var p in All)
            if (Math.Abs(p.Ground.X - x) < reach && Math.Abs(p.Ground.Y - y) < reach) into.Add(p);
    }
}
