using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Gde.Core;

namespace Gde.Vehicles;

public enum VehicleFamily { Car, Truck, Bus, Tractor, Motorcycle, Scooter, Bicycle, Boat, Plane, Helicopter, Trailer }

/// <summary>One vehicle model. Driving numbers are what a player gets out of it (m, s, rad).</summary>
public sealed record VehicleSpec
{
    public required string Id { get; init; }
    public required VehicleFamily Family { get; init; }
    public required double Length { get; init; }
    public required double Width { get; init; }
    /// <summary>Collision width when the visual width (wings) is not what hits things.</summary>
    public double BodyWidth { get; init; }
    public double TopSpeed { get; init; }
    public double Accel { get; init; }
    public double Brake { get; init; }
    public double TurnRate { get; init; }
    public double TurnRadius { get; init; }
    public double Grip { get; init; }
    public int Seats { get; init; }
    public int Price { get; init; }
    public string? Shop { get; init; }
    public double Offroad { get; init; }
    public bool Electric { get; init; }
    /// <summary>
    /// The airliner (#1988): heavy and calm to fly, boarded by the door ahead of the wing, never damaged, and towed
    /// home after anything that was not a landing.
    /// </summary>
    public bool Heavy { get; init; }
    public double TankLitres { get; init; }
    public double LitresPerKm { get; init; }
    public double LitresPerHourIdle { get; init; }
    public double LitresPerHourDrive { get; init; }
    public double MassFactor { get; init; } = 1;
    public double CoastFactor { get; init; } = 1;
    /// <summary>The unit that always hangs behind this one: the rear of an articulated bus.</summary>
    public string? Rear { get; init; }
    /// <summary>Coupling this vehicle offers to trailers: "ball", "fifthwheel", "turntable" or null.</summary>
    public string? Hitch { get; init; }
    /// <summary>Coupling a trailer needs.</summary>
    public string? Coupling { get; init; }
    public double Axle { get; init; }
    public double TrailerMass { get; init; }

    [JsonIgnore] public TextKey Name => new($"vehicle.{Id}.name");
    [JsonIgnore] public double Radius => (BodyWidth > 0 ? BodyWidth : Width) / 2;
    [JsonIgnore] public double Mass => Math.Max(0.3, Length * Width) * MassFactor;
    [JsonIgnore] public bool TwoWheeled => Family is VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle;
    /// <summary>A tractor or combine with a lift and a PTO; the small loader has its own arm.</summary>
    [JsonIgnore] public bool HasImplements => Family == VehicleFamily.Tractor && Id != "laadmachine";
    [JsonIgnore] public bool Flies => Family is VehicleFamily.Plane or VehicleFamily.Helicopter;
}

/// <summary>The one vehicle register, read from data-src/vehicles/vehicles.json.</summary>
public sealed class VehicleCatalog
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        Converters = { new JsonStringEnumConverter() },
    };

    private readonly Dictionary<string, VehicleSpec> _byId = [];
    private readonly List<VehicleSpec> _all = [];

    public IReadOnlyList<VehicleSpec> All => _all;
    public VehicleSpec this[string id] => _byId.TryGetValue(id, out var spec) ? spec : throw new KeyNotFoundException($"unknown vehicle '{id}'");

    public bool TryGet(string id, out VehicleSpec spec) => _byId.TryGetValue(id, out spec!);

    public static VehicleCatalog Parse(string json)
    {
        var root = JsonNode.Parse(json)!;
        var defaults = root["families"]!.AsObject();
        var catalog = new VehicleCatalog();
        foreach (var node in root["vehicles"]!.AsArray())
        {
            var entry = node!.AsObject();
            var merged = defaults[entry["family"]!.GetValue<string>()]!.DeepClone().AsObject();
            foreach (var (key, value) in entry) merged[key] = value?.DeepClone();
            var spec = merged.Deserialize<VehicleSpec>(Options)!;
            if (!catalog._byId.TryAdd(spec.Id, spec)) throw new InvalidDataException($"duplicate vehicle '{spec.Id}'");
            catalog._all.Add(spec);
        }
        return catalog;
    }
}
