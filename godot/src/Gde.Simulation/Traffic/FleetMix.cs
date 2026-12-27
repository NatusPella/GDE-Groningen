using System.Text.Json;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Traffic;

/// <summary>
/// What drives around where and when (trafficfleet.js): old student cars in the north, big dark ones in the
/// villa streets, cargo bikes by the Oosterpoort, lorries on the industrial estates. The choice is a variant
/// number whose rig and paint fit, so guests see the same without anything extra going over the net. Also how
/// busy the hour is (trafficrhythm.js, simlagen.js).
/// </summary>
public sealed class FleetMix
{
    private const double NameRange = 1100;
    private const int Attempts = 200;
    private const double CentreCars = 0.6, NightBikes = 0.35, MinimumCars = 0.15, RainShare = 0.15;

    private readonly (double X, double Y, int Profile)[] _points;
    private readonly string[] _profiles;
    private readonly (string Kind, double Weight)[][] _weights;

    // colour indices in TrafficLooks.Paints that suit a wijk; empty takes any
    private static readonly Dictionary<string, int[]> Palettes = new()
    {
        ["student"] = [5, 6, 3], ["chic"] = [1, 3, 2], ["industrie"] = [2, 0, 3],
    };

    private static readonly Dictionary<string, double> CargoBikes = new()
    {
        ["standaard"] = 0.06, ["student"] = 0.03, ["chic"] = 0.18, ["bakfiets"] = 0.32, ["industrie"] = 0, ["centrum"] = 0.15,
    };

    private static readonly Dictionary<string, double> OldBikes = new()
    {
        ["standaard"] = 0.2, ["student"] = 0.65, ["chic"] = 0.05, ["bakfiets"] = 0.15, ["industrie"] = 0.25, ["centrum"] = 0.5,
    };

    private FleetMix((double, double, int)[] points, string[] profiles, (string, double)[][] weights) =>
        (_points, _profiles, _weights) = (points, profiles, weights);

    public static FleetMix? Load(string dataDirectory)
    {
        var path = Path.Combine(dataDirectory, "traffic", "fleet.json");
        if (!File.Exists(path)) return null;
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        var profiles = new List<string>();
        var weights = new List<(string, double)[]>();
        foreach (var profile in document.RootElement.GetProperty("profiles").EnumerateObject())
        {
            profiles.Add(profile.Name);
            weights.Add([.. profile.Value.EnumerateObject().Select(k => (k.Name, k.Value.GetDouble()))]);
        }
        var points = document.RootElement.GetProperty("points").EnumerateArray()
            .Select(p => (p[0].GetDouble(), p[1].GetDouble(), Math.Max(0, profiles.IndexOf(p[2].GetString()!)))).ToArray();
        return new FleetMix(points, [.. profiles], [.. weights]);
    }

    private int ProfileIndex(double x, double y)
    {
        var best = -1;
        var bestDistance = NameRange * NameRange;
        for (var i = 0; i < _points.Length; i++)
        {
            var d = (_points[i].X - x) * (_points[i].X - x) + (_points[i].Y - y) * (_points[i].Y - y);
            if (d < bestDistance) (best, bestDistance) = (i, d);
        }
        return best < 0 ? Math.Max(0, Array.IndexOf(_profiles, "standaard")) : _points[best].Profile;
    }

    public string Profile(double x, double y) => _profiles[ProfileIndex(x, y)];

    /// <summary>Who is on the road at this hour, as a factor on the weight of the wijk (hourFactor).</summary>
    public static double HourFactor(string kind, double hour)
    {
        var h = ((hour % 24) + 24) % 24;
        bool Between(double a, double b) => a <= b ? h >= a && h < b : h >= a || h < b;
        return kind switch
        {
            "delivery" => Between(17, 21) ? 2.2 : Between(9, 17) ? 1.2 : Between(23, 6) ? 0.2 : 1,
            "taxi" => Between(22, 5) ? 3 : Between(6, 9) ? 1.3 : Between(10, 16) ? 0.8 : 1,
            "van" or "truck" or "container" or "oplegger" or "verhuis" or "tankoplegger" or "dieplader" or "koeloplegger" or "zeiloplegger"
                => Between(6, 17) ? 1.6 : Between(22, 5) ? 0.25 : 0.8,
            "tokkie" => Between(20, 3) ? 2.5 : Between(5, 12) ? 0.4 : 1,
            "sport" => Between(18, 24) ? 1.5 : 1,
            "cashvan" => Between(8, 16) ? 1 : 0.1,
            "hatch" or "wagon" => Between(7, 9) || Between(16, 18) ? 1.3 : 1,
            // refuse and fire lorries have no model of their own yet
            "vuilnis" or "brandweer" => 0,
            _ => 1,
        };
    }

    /// <summary>The share of the usual number of cars at this hour, never above one.</summary>
    public double CarShare(double x, double y, double hour, double wet) =>
        Math.Max(MinimumCars, Busy(hour, wet)) * (Profile(x, y) == "centrum" ? CentreCars : 1);

    /// <summary>The same for bikes, which never all go in.</summary>
    public static double BikeShare(double hour, double wet) => Math.Max(NightBikes, Busy(hour, wet));

    private static double Busy(double hour, double wet)
    {
        var h = ((hour % 24) + 24) % 24;
        double basis;
        if (h >= 6 && h < 22) basis = (h >= 7 && h < 9) || (h >= 16 && h < 18.5) ? 1.3 : h >= 18.5 ? 0.8 : 1;
        else basis = h >= 22 ? 0.45 : h < 5 ? 0.2 : 0.4;
        return Math.Min(1, basis * (1 - Math.Clamp(wet, 0, 1) * RainShare) / 1.3 * 1.15);
    }

    public int Car(double x, double y, double hour, DeterministicRandom random)
    {
        var profile = ProfileIndex(x, y);
        var weights = _weights[profile];
        double total = 0;
        foreach (var (kind, weight) in weights) total += weight * HourFactor(kind, hour);
        var roll = random.NextDouble() * total;
        var chosen = "hatch";
        foreach (var (kind, weight) in weights)
        {
            roll -= weight * HourFactor(kind, hour);
            if (roll > 0) continue;
            chosen = kind;
            break;
        }

        Palettes.TryGetValue(_profiles[profile], out var palette);
        var model = ModelFor(chosen, random);
        var index = model is null ? -1 : Array.IndexOf(TrafficLooks.Cars, model);
        var variant = 0;
        for (var attempt = 0; attempt < Attempts; attempt++)
        {
            variant = (int)(random.Next() & 0x7fffffff);
            if (index >= 0) variant = variant - variant % TrafficLooks.Cars.Length + index;
            if (variant < 0) continue;
            if (!Fits(chosen, TrafficRigs.Of(variant))) continue;
            // half of the cars keep any colour, so a wijk is not one shade
            if (palette is null || attempt > 8 || Array.IndexOf(palette, variant / 16 % TrafficLooks.Paints.Length) >= 0) break;
        }
        return variant & 0x7fffffff;
    }

    private static string? ModelFor(string kind, DeterministicRandom random) => kind switch
    {
        "hatch" => random.Below(3) switch { 0 => "mug", 1 => "knakker", _ => "pienter" },
        "elektrisch" => "pienter",
        "tokkie" => "mug",
        "sedan" => "statig",
        "wagon" => "kanselier",
        "van" => random.Below(2) == 0 ? "klusbus" : "koopman",
        "delivery" or "cashvan" => "klusbus",
        "sport" => "wervelwind",
        "suv" => "landjonker",
        "roestbak" => "roestbak",
        "pickup" => "laadbak",
        "taxi" => "taxi",
        _ => null,
    };

    private static bool Fits(string kind, in TrafficRig rig) => kind switch
    {
        "truck" or "container" => rig.Model == "bakwagen",
        "verhuis" => rig.Model == "verhuiswagen",
        "tankoplegger" or "dieplader" or "oplegger" or "koeloplegger" or "zeiloplegger" => rig.Trailer == kind,
        _ => !TrafficRigs.Semi(rig.Model) && rig.Model is not ("verhuiswagen" or "bakwagen" or "tankwagen"),
    };

    public int Bike(double x, double y, DeterministicRandom random)
    {
        var profile = _profiles[ProfileIndex(x, y)];
        var roll = random.NextDouble();
        var cargo = CargoBikes.GetValueOrDefault(profile);
        var index = roll < cargo ? 5
            : roll < cargo + OldBikes.GetValueOrDefault(profile) * (1 - cargo) ? 1 + random.Below(2)
            : random.Below(2) == 0 ? 0 : 4;
        var variant = (int)(random.Next() & 0x3fffffff);
        return variant - variant % TrafficLooks.Bikes.Length + index;
    }
}
