using System.IO.Compression;
using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>A wing of a roof plan (roofwings.js), a along its ridge, c across.</summary>
internal sealed record CityWing(double A0, double A1, double C0, double C1, bool AlongU, bool[] Ends, bool[]? Abut);

internal sealed record CityRoofPlan(double Ux, double Uy, double Cover, double MainShort, CityWing[] Wings);

/// <summary>A site of herocity2_data.js; Poly and C are pairs (x, z).</summary>
internal sealed record CitySite
{
    public double[] C { get; init; } = [];
    public double[][] Poly { get; init; } = [];
    public double H { get; init; }
    public double? H50 { get; init; }
    public string? Rc { get; init; }
    public double?[]? Rd { get; init; }
    public CityRoofPlan? Rp { get; init; }
    public int[][]? Tri { get; init; }
    public int? D { get; init; }
    public double? Pm { get; init; }
    public CityEntrance? Ent { get; init; }
}

internal sealed record CityEntrance(int E, double A);

internal sealed record CityWindow(double W, double H, double Pitch, double Sill);

internal sealed record CityBase(double H, string? Mode);

internal sealed record CityRoof(string? Kind, int? Color, int? Tile, int? FlatColor, double? Parapet);

internal sealed record CityBalcony(double Depth, double W, int? Step, double? Skip, double? MinEdge, double? Gap, int? FromFloor);

internal sealed record CityTier(double? Inset, double? From);

internal sealed record CityDoor(double? W, int? Edge, double? At, bool? Canopy);

/// <summary>A resolved style (herocity2_kit.js styleOf); Pm is set by the build when the site spreads its bays.</summary>
internal sealed record CityStyle
{
    public int Wall { get; init; }
    public int WallGroup { get; init; }
    public int Trim { get; init; }
    public int Glass { get; init; }
    public int Frame { get; init; }
    public double FloorH { get; init; }
    public string Mode { get; init; } = "";
    public CityWindow Win { get; init; } = null!;
    public CityBase? Base { get; init; }
    public CityRoof Roof { get; init; } = null!;
    public CityBalcony? Balcony { get; init; }
    public CityTier? Tier { get; init; }
    public CityDoor? Entrance { get; init; }
    public int Plant { get; init; }
    public bool Mast { get; init; }
    public double Relief { get; init; }
    public double? RoofY { get; init; }
    public double Pm { get; init; } = 1;
}

internal sealed record CityBuilding(CitySite Site, CityStyle Style);

internal static class CityData
{
    private static readonly Lazy<Dictionary<string, CityBuilding>> Loaded = new(() =>
    {
        using var stream = typeof(CityData).Assembly.GetManifestResourceStream("city2.json.gz")
            ?? throw new InvalidDataException("city2.json.gz is not embedded");
        using var gzip = new GZipStream(stream, CompressionMode.Decompress);
        return JsonSerializer.Deserialize<Dictionary<string, CityBuilding>>(gzip, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
    });

    public static Dictionary<string, CityBuilding> All => Loaded.Value;
}
