using Gde.Core;
using Gde.Police;
using Gde.Province;

namespace Gde.Game;

/// <summary>The measured and authored data of the province (game/data): matrix signs, animals,
/// towns and village parks. A file that is missing leaves its feature out.</summary>
public sealed partial class GameSession
{
    public MsiNetwork? MatrixSigns { get; private set; }
    public FaunaGrid? Animals { get; private set; }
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
        Towns = Read(own, "towns.json", TownProfiles.Parse);
        Parks = Read(own, "parks.json", VillageParks.Parse);
    }

    double ILawSurroundings.SignLimitKmh(WorldPos where, double heading) =>
        MatrixSigns?.LimitAt(where.X, where.Y, heading, Weather.In(Gde.Environment.Region.Stad).Wet) ?? 0;
}
