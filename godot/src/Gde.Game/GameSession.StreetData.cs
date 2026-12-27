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

    private void AddStreetData()
    {
        var data = Path.Combine(GameDirectory, "data");
        var neighbourhoods = Neighbourhoods.Load(Path.Combine(data, "buurtprofielen.json"));
        var profiles = TrafficProfiles.Load(Path.Combine(data, "drukte_profielen.json"));
        _realHours = RealHours.Load(Path.Combine(data, "openingstijden.json"));
        (Traffic.Profiles, Traffic.GameDay, Traffic.Neighbourhoods) = (profiles, () => Clock.Day, neighbourhoods);
        (Pedestrians.Profiles, Pedestrians.Neighbourhoods) = (profiles, neighbourhoods);
    }

    /// <summary>Today's hours of the business at a door; (0, 0) when it stays shut all day.</summary>
    public (double From, double To) HoursOf(Gde.Interiors.InteriorPlan plan)
    {
        if (RealAt(plan) is not { } real) return OpeningHours.Of(plan.Kind, plan.Variant);
        return real.Today(Gde.Environment.Calendar.WeekdayOf(Clock.Day)) ?? (0, 0);
    }

    private bool OpenNow(Gde.Interiors.InteriorPlan plan) => RealAt(plan) is { } real
        ? real.Open(Gde.Environment.Calendar.WeekdayOf(Clock.Day), Clock.Hour)
        : OpeningHours.Open(plan.Kind, plan.Variant, Clock.Hour);

    private WeekHours? RealAt(Gde.Interiors.InteriorPlan plan) => _realHours?.At(plan.Kind, plan.Variant, plan.Door.X, plan.Door.Y);
}
