using Gde.Core;
using Gde.Economy;
using Gde.Police;

namespace Gde.Story;

/// <summary>Answers the story's questions from the systems that know: "owns:bike", "night", "wanted".</summary>
public sealed class StoryFacts(EconomyCatalog catalog, GarageSystem garage, IClock clock, PoliceSystem police, Gde.Vehicles.VehicleSystem? vehicles = null) : IStoryFacts
{
    public const double NightFrom = 22, NightUntil = 5;

    public const string Driving = "driving";

    /// <summary>
    /// Facts with this prefix are what a mission asks of whoever starts it (missionrequirements.js): somebody who joins
    /// goes along on the gear of the starter.
    /// </summary>
    public const string GearPrefix = "gear:", HeistGearFact = GearPrefix + "heist";

    /// <summary>Black clothes of one's own or a hired boat; without a wardrobe (headless tests) nothing is asked.</summary>
    public Func<PlayerId, bool> HeistGear { get; set; } = static _ => true;

    /// <summary>Hours until a step that waits for the night can start (game/js/waitstep.js); zero when it is dark.</summary>
    public static double HoursUntilDark(double hour) => hour >= NightFrom || hour < NightUntil ? 0 : NightFrom - hour;

    private readonly string[] _bikes = catalog.Vehicles.Values.Where(v => v.Kind == "bike").Select(v => v.Id).ToArray();

    public bool Has(PlayerId player, string fact)
    {
        switch (fact)
        {
            case "night": return clock.Hour >= NightFrom || clock.Hour < NightUntil;
            case HeistGearFact: return HeistGear(player);
            case "wanted": return police.Status(player).Stars > 0;
            case Driving: return vehicles?.VehicleOf(player) is not null;
            case "owns:bike":
                foreach (var bike in _bikes)
                    if (garage.Find(player, bike) is { Lost: false }) return true;
                return false;
            default: return false;
        }
    }
}
