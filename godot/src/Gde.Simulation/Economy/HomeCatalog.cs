using System.Text.Json;

namespace Gde.Economy;

public sealed record StartHomeDef(string Id, int Floor, int Rooms, int Rent, string Palette);
public sealed record PaletteDef(int Wall, int Floor, int Accent, int Fabric);
/// <summary>A floor plan in metres: walls are lines x1,z1,x2,z2, solids are the fixed furniture x0,z0,x1,z1.</summary>
public sealed record HomePlan(double W, double D, float[][] Walls, float[][] Solids);
public sealed record StoryHomeDef(string Id, string? FromStep, string? Plan, int Armor);
public readonly record struct HomeSpot(double X, double Y, double Angle);
public readonly record struct HomeEntrance(double X, double Y);
public sealed record GarageLayout(HomeSpot Hero, HomeSpot[] Bays, HomeSpot[] Rack, HomeSpot Pad, double[][] Kerb, double[][] Mooring);

/// <summary>data-src/home/home.json, written from the JavaScript game by export.mjs. Read-only while playing.</summary>
public sealed record HomeCatalog(StartHomeDef[] StartHomes, Dictionary<string, PaletteDef> Palettes, Dictionary<string, HomePlan> Plans,
    StoryHomeDef[] StoryHomes, GarageLayout Garage, Dictionary<string, HomeEntrance> Entrances, Dictionary<string, double> Districts, double[][] Scratch, double[][] Lottery, double[][] Pigeon)
{
    /// <summary>The price factor of a neighbourhood or village, 1 when unknown.</summary>
    public double DistrictFactor(string district) =>
        Districts.GetValueOrDefault(district.Trim().ToLower(System.Globalization.CultureInfo.InvariantCulture), 1);

    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true, RespectRequiredConstructorParameters = true, RespectNullableAnnotations = true,
    };

    public static HomeCatalog Parse(string json) =>
        JsonSerializer.Deserialize<HomeCatalog>(json, Options) ?? throw new InvalidDataException("home.json: empty");

    public static HomeCatalog Load(string directory) => Parse(File.ReadAllText(Path.Combine(directory, "home.json")));

    /// <summary>
    /// The front door of a home with a building of its own (homeplans.js entryPoint): the first free spot round the yard
    /// or the landmark, on rings in 16 directions. Fixed by the map, so the same for every player.
    /// </summary>
    public HomeEntrance? DoorOf(string home, Func<double, double, bool> free)
    {
        if (!Entrances.TryGetValue(home, out var centre)) return null;
        for (var r = 4; r <= 120; r += 3)
            for (var k = 0; k < 16; k++)
            {
                var a = k / 16.0 * Math.Tau;
                double x = Math.Round(centre.X + Math.Cos(a) * r, 1), y = Math.Round(centre.Y + Math.Sin(a) * r, 1);
                if (free(x, y)) return new HomeEntrance(x, y);
            }
        return null;
    }

    public StartHomeDef Start(string id) => StartHomes.FirstOrDefault(h => h.Id == id) ?? StartHomes[0];
}
