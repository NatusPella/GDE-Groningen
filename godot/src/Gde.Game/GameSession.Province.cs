using Gde.Core;
using Gde.Police;
using Gde.Province;

namespace Gde.Game;

/// <summary>The measured and authored data of the province (game/data): matrix signs, animals, busyness, neighbourhoods,
/// towns and village parks. A file that is missing leaves its feature out.</summary>
public sealed partial class GameSession
{
    public MsiNetwork? MatrixSigns { get; private set; }
    public FaunaGrid? Animals { get; private set; }
    public BusynessProfiles? Busyness { get; private set; }
    public NeighbourhoodProfiles? Neighbourhoods { get; private set; }
    public TownProfiles? Towns { get; private set; }
    public VillageParks? Parks { get; private set; }

    private void AddProvince(string dataDirectory)
    {
        T? Read<T>(string directory, string file, Func<string, T> parse) where T : class
        {
            var path = Path.Combine(directory, file);
            return File.Exists(path) ? parse(File.ReadAllText(path)) : null;
        }
        var game = Path.Combine(GameDirectory, "data");
        var own = Path.Combine(dataDirectory, "province");
        MatrixSigns = Read(game, "msi_groningen.json", MsiNetwork.Parse);
        Animals = Read(game, "fauna_grid.json", FaunaGrid.Parse);
        Busyness = Read(game, "drukte_profielen.json", BusynessProfiles.Parse);
        Neighbourhoods = Read(game, "buurtprofielen.json", NeighbourhoodProfiles.Parse);
        Towns = Read(own, "towns.json", TownProfiles.Parse);
        Parks = Read(own, "parks.json", VillageParks.Parse);

        if (Busyness is { } busy)
        {
            int Weekday() => Gde.Pedestrians.Rhythm.EffectiveWeekday(Clock.Hour, Clock.Day);
            Traffic.HourShare = car => car ? busy.Cars(Clock.Hour, Weekday(), Clock.Day) : busy.Bikes(Clock.Hour, Weekday(), Clock.Day);
            Pedestrians.HourShare = (hour, day) => busy.Walkers(hour, Gde.Pedestrians.Rhythm.EffectiveWeekday(hour, day), day);
        }
        if (Neighbourhoods is { } areas) Pedestrians.PlaceShare = (x, y) => areas.At(x, y).CrowdFactor;
    }

    double ILawSurroundings.SignLimitKmh(WorldPos where, double heading) =>
        MatrixSigns?.LimitAt(where.X, where.Y, heading, Weather.In(Gde.Environment.Region.Stad).Wet) ?? 0;
}
