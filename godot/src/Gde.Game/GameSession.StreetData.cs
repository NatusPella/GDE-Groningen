using Gde.CityLife;
using Gde.Traffic;

namespace Gde.Game;

/// <summary>
/// The open data about the streets, read once from the game folder: how busy an hour is, what a neighbourhood is
/// like and when real businesses are open. Without a file the game keeps its built in figures.
/// </summary>
public sealed partial class GameSession
{
    private RealHours? _realHours;

    /// <summary>Outdoor life: a pure function of clock and weather, so every screen asks for its own surroundings.</summary>
    public Gde.Leisure.OutdoorLife? Outdoor { get; private set; }

    /// <summary>The day, hour and sky at a spot, the same on host and guest.</summary>
    public Func<double, double, Gde.Leisure.Outing> SkyAt { get; private set; } = null!;

    private void AddStreetData(string dataSources)
    {
        var data = Path.Combine(GameDirectory, "data");
        var neighbourhoods = Neighbourhoods.Load(Path.Combine(data, "buurtprofielen.json"));
        var profiles = TrafficProfiles.Load(Path.Combine(data, "drukte_profielen.json"));
        _realHours = RealHours.Load(Path.Combine(data, "openingstijden.json"));
        (Traffic.Profiles, Traffic.GameDay, Traffic.Neighbourhoods) = (profiles, () => Clock.Day, neighbourhoods);
        (Pedestrians.Profiles, Pedestrians.Neighbourhoods) = (profiles, neighbourhoods);
        Gde.Leisure.Outing Sky(double x, double y) => Gde.Leisure.Outing.From(Clock.Day, Clock.Hour, Weather.At(x, y));
        Traffic.Skies = Sky;
        Pedestrians.Skies = Sky;
        SkyAt = Sky;
        var leisure = Path.Combine(dataSources, "leisure");
        Outdoor = File.Exists(Path.Combine(leisure, "spots.json")) ? new Gde.Leisure.OutdoorLife(Gde.Leisure.OutdoorData.Load(leisure)) : null;
        if (Outdoor is not null) Traffic.Herds = (Outdoor, () => Gde.Leisure.OutdoorLife.Seconds(Clock.Day, Clock.DaySeconds));
    }

    /// <summary>Today's hours of the business at a door; (0, 0) when it stays shut all day.</summary>
    public (double From, double To) HoursOf(Gde.Interiors.InteriorPlan plan)
    {
        if (RealAt(plan) is not { } real) return OpeningHours.Of(plan.Kind, plan.Variant);
        return real.Today(Gde.Environment.Calendar.WeekdayOf(Clock.Day)) ?? (0, 0);
    }

    private bool OpenNow(Gde.Interiors.InteriorPlan plan) => OpenAt(plan.Kind, plan.Variant, plan.Door.X, plan.Door.Y);

    /// <summary>Whether a business of this kind with its door here is open now: the same answer for door and window.</summary>
    public bool OpenAt(string kind, string? variant, double x, double y) => _realHours?.At(kind, variant, x, y) is { } real
        ? real.Open(Gde.Environment.Calendar.WeekdayOf(Clock.Day), Clock.Hour)
        : OpeningHours.Open(kind, variant, Clock.Hour);

    private WeekHours? RealAt(Gde.Interiors.InteriorPlan plan) => _realHours?.At(plan.Kind, plan.Variant, plan.Door.X, plan.Door.Y);
}
