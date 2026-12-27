using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

public enum VehicleLod { Near, Far }

/// <summary>State of one vehicle that changes its looks.</summary>
[Flags]
public enum VehicleLights
{
    None = 0,
    Braking = 1,
    Left = 2,
    Right = 4,
    /// <summary>Blue (or amber) beacons flash.</summary>
    Siren = 8,
    /// <summary>Parked: no head, tail or cabin lights.</summary>
    Off = 16,
    /// <summary>Damage: none, scratched, dented or badly dented, as two bits.</summary>
    Dented1 = 32,
    Dented2 = 64,
    Wrecked = 128,
    HighBeam = 256,
    /// <summary>A trailer behind its tractor: the legs are up.</summary>
    Coupled = 512,
}

/// <summary>
/// The low-poly model of every vehicle in the register, built once and shared. A mesh has one surface and one material,
/// so a multimesh of it is one draw call. Paint, wheel angle, steering and lamps come per instance, packed by
/// <see cref="Pack"/> into the multimesh custom data (or the "state" instance uniform of a MeshInstance3D).
/// </summary>
public static class Models
{
    private static readonly Dictionary<(string, VehicleLod, bool), ArrayMesh> Meshes = [];
    private static readonly Dictionary<string, float> Radii = [];
    private static ShaderMaterial? _material;

    public static ShaderMaterial Material => _material ??= new ShaderMaterial { Shader = GD.Load<Shader>("res://VehicleModels/vehicle.gdshader") };

    /// <summary>0 by day, 1 at night: how bright lamps and cabin windows are.</summary>
    public static void SetNight(float night) => Material.SetShaderParameter("night", night);

    /// <summary>
    /// Builds the meshes of every model now, behind the loading screen: the first sight of one costs up to 20 ms.
    /// </summary>
    public static void Prepare(VehicleCatalog catalog)
    {
        foreach (var spec in catalog.All)
        foreach (var lod in (ReadOnlySpan<VehicleLod>)[VehicleLod.Near, VehicleLod.Far])
        {
            Mesh(spec, lod);
            if (spec.TwoWheeled) Mesh(spec, lod, rider: true);
        }
    }

    /// <summary>The shared mesh of a model. <paramref name="rider"/> puts someone on a two wheeler.</summary>
    public static ArrayMesh Mesh(VehicleSpec spec, VehicleLod lod = VehicleLod.Near, bool rider = false)
    {
        rider &= spec.TwoWheeled;
        if (!Meshes.TryGetValue((spec.Id, lod, rider), out var mesh))
            {
            var data = Geometry(spec, lod, rider);
            Radii[spec.Id] = data.WheelRadius;
            Meshes[(spec.Id, lod, rider)] = mesh = Upload(data);
        }
        return mesh;
    }

    /// <summary>Radius of the driven wheels, known once a mesh of the model exists.</summary>
    public static float WheelRadius(VehicleSpec spec) => Radii.GetValueOrDefault(spec.Id, 0.32f);

    /// <summary>A rail carriage (not in the vehicle register).</summary>
    public static ArrayMesh Train(bool head, float length = 20, VehicleLod lod = VehicleLod.Near)
    {
        var key = ($"train|{head}|{length}", lod, false);
        if (!Meshes.TryGetValue(key, out var mesh)) Meshes[key] = mesh = Upload(TrainGeometry(head, length, lod));
        return mesh;
    }

    public static MeshData TrainGeometry(bool head, float length, VehicleLod lod)
    {
        var b = new MeshBuilder(lod == VehicleLod.Far);
        HeavyShapes.Train(b, head, length);
        return b.Data;
    }

    /// <summary>The triangles of a model, without touching the engine.</summary>
    public static MeshData Geometry(VehicleSpec spec, VehicleLod lod, bool rider = false)
    {
        var b = new MeshBuilder(lod == VehicleLod.Far);
        var id = spec.Id;
        float length = (float)spec.Length, width = (float)spec.Width, hl = length / 2;
        switch (spec.Family)
        {
            case VehicleFamily.Car: Car(b, id, length, width, hl); break;
            case VehicleFamily.Truck when TrafficRigs.Semi(id): TrailerShapes.Unit(b, id, length, width); break;
            case VehicleFamily.Truck when id == "verhuiswagen": TrailerShapes.Removal(b, length, width); break;
            case VehicleFamily.Truck: HeavyShapes.Truck(b, length, width, id == "tankwagen"); break;
            case VehicleFamily.Bus: HeavyShapes.Bus(b, length, width); break;
            case VehicleFamily.Tractor when id == "maaidorser": HeavyShapes.Combine(b, length, width); break;
            case VehicleFamily.Tractor when id == "laadmachine": HeavyShapes.Loader(b, length, width); break;
            case VehicleFamily.Tractor: HeavyShapes.Tractor(b, length, width); break;
            case VehicleFamily.Trailer: HeavyShapes.Trailer(b, id, length, width, (float)spec.Axle); break;
            case VehicleFamily.Motorcycle: TwoWheelShapes.Motorcycle(b, id, length, width, rider); break;
            case VehicleFamily.Scooter when length < 1.4f: TwoWheelShapes.Step(b, length, width, rider); break;
            case VehicleFamily.Scooter: TwoWheelShapes.Moped(b, length, width, id == "pruttelaar", rider); break;
            case VehicleFamily.Bicycle: TwoWheelShapes.Bicycle(b, id, length, width, rider); break;
            case VehicleFamily.Boat: CraftShapes.Boat(b, id, length, width); break;
            case VehicleFamily.Plane: CraftShapes.Plane(b, length, width); break;
            case VehicleFamily.Helicopter: CraftShapes.Helicopter(b, length, width); break;
        }
        return b.Data;
    }

    private static void Car(MeshBuilder b, string id, float length, float width, float hl)
    {
        switch (id)
        {
            case "politie": RoadShapes.Police(b, length, width); break;
            case "ambulance": RoadShapes.Ambulance(b, length, width); break;
            case "fjordfrituur": RoadShapes.Foodtruck(b, length, width); break;
            case "quad": RoadShapes.Quad(b, length, width); break;
            case "klusbus" or "pakezel" or "bezorgbus" or "wendbus" or "poen": RoadShapes.Van(b, length, width); break;
            case "klusbus-ladders":
                RoadShapes.Van(b, length, width);
                TrailerShapes.Ladders(b, CarProfile.Van(hl).Roof, length, width);
                break;
            case "trekkerlimo":
                // a stretched limousine on big farm wheels at the back
                var limo = CarProfile.Sedan(hl) with { XD = -hl + 0.7f, XC = -hl + 1.0f, XB = hl - 2.4f, XA = hl - 1.8f, Wheel = 0.45f, Roof = 1.6f, Rear = -hl + 1.6f };
                RoadShapes.Car(b, limo, length, width, boxy: true, chromeGrille: true);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Wheel(s * (width / 2 + 0.1f), 0.75f, -hl + 1.6f, 0.75f, 0.3f);
                break;
            case "taxi" or "nachtbraker":
                var taxi = CarProfile.Sedan(hl);
                RoadShapes.Car(b, taxi, length, width);
                RoadShapes.TaxiSign(b, taxi);
                break;
            case "statig" or "kanselier" or "regent":
                var sedan = CarProfile.Sedan(hl);
                if (id == "statig") sedan = sedan with { Roof = 1.52f, XC = -hl + 1.1f };
                RoadShapes.Car(b, sedan, length, width, boxy: id == "statig", chromeGrille: id != "statig");
                break;
            case "koopman" or "stationair": RoadShapes.Car(b, CarProfile.Wagon(hl), length, width, boxy: id == "stationair"); break;
            case "landjonker" or "borgheer": RoadShapes.Car(b, CarProfile.Suv(hl), length, width, boxy: true, chromeGrille: id == "borgheer"); break;
            case "laadbak" or "akkerbaas": RoadShapes.Car(b, CarProfile.Pickup(hl), length, width, boxy: true, chromeGrille: id == "akkerbaas"); break;
            case "wervelwind" or "raket":
                RoadShapes.Car(b, CarProfile.Sport(hl), length, width);
                if (id == "raket") b.Paint(new Vector3(width * 0.8f, 0.06f, 0.3f), new Vector3(0, 1.04f, -hl + 0.2f), 0.7f);
                break;
            default:
                var hatch = CarProfile.Hatch(hl);
                if (id == "knakker") hatch = hatch with { Roof = 1.55f };
                if (id == "pienter") hatch = hatch with { XA = hl - 0.8f, XB = hl - 1.6f };
                RoadShapes.Car(b, hatch, length, width, boxy: id is "escapade" or "roestbak");
                if (id != "roestbak" || b.Far) break;
                var rust = Hex(0x7a4522);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    b.Box(new Vector3(0.012f, 0.16f, 0.5f), new Vector3(s * (width / 2 + 0.004f), 0.48f, 0.3f * s), rust);
                    b.Box(new Vector3(0.012f, 0.2f, 0.24f), new Vector3(s * (width / 2 + 0.004f), 0.72f, -hl + 0.35f), rust);
                }
                break;
        }
    }

    private static ArrayMesh Upload(MeshData data)
    {
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Godot.Mesh.ArrayType.Max);
        arrays[(int)Godot.Mesh.ArrayType.Vertex] = data.Vertices.ToArray();
        arrays[(int)Godot.Mesh.ArrayType.Normal] = data.Normals.ToArray();
        arrays[(int)Godot.Mesh.ArrayType.Color] = data.Colors.ToArray();
        arrays[(int)Godot.Mesh.ArrayType.TexUV] = data.Uv.ToArray();
        arrays[(int)Godot.Mesh.ArrayType.TexUV2] = data.Uv2.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Godot.Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, Material);
        return mesh;
    }

    /// <summary>
    /// Per instance state as the shader reads it: paint as one 24 bit number, wheel or rotor angle, steering angle
    /// (positive is to the left) and the lights plus one, so zero means "not set".
    /// </summary>
    public static Color Pack(Color paint, VehicleLights lights = VehicleLights.None, float spin = 0, float steer = 0, int arm = 0) =>
        new(paint.R8 * 65536 + paint.G8 * 256 + paint.B8, spin, steer, (int)lights + 1 + 2048 * arm);

    /// <summary>The loader's arm and bucket as <see cref="Pack"/> takes them.</summary>
    public static int ArmCode(double lift, double tilt) => ((int)Math.Round(lift / 0.012) & 63) | (((int)Math.Round(tilt / 0.03) & 63) << 6);

    /// <summary>For a single MeshInstance3D; a multimesh takes <see cref="Pack"/> as custom data.</summary>
    public static void Apply(GeometryInstance3D instance, Color paint, VehicleLights lights = VehicleLights.None, float spin = 0, float steer = 0)
    {
        var s = Pack(paint, lights, spin, steer);
        instance.SetInstanceShaderParameter("state", new Vector4(s.R, s.G, s.B, s.A));
    }

    /// <summary>The load on an open trailer, one shared mesh per model and cargo.</summary>
    public static ArrayMesh Load(VehicleSpec spec, Cargo cargo)
    {
        var key = ($"{spec.Id}|load{(int)cargo}", VehicleLod.Near, false);
        if (!Meshes.TryGetValue(key, out var mesh))
        {
            var b = new MeshBuilder(false);
            TrailerShapes.Load(b, spec.Id, cargo, (float)spec.Length, (float)spec.Width, (float)spec.Axle);
            Meshes[key] = mesh = Upload(b.Data);
        }
        return mesh;
    }

    /// <summary>Which model and paint an anonymous traffic vehicle gets; stable for one variant number.</summary>
    public static (string Id, Color Paint) Traffic(bool bicycle, int variant)
    {
        var id = bicycle ? TrafficLooks.Model(true, variant) : TrafficRigs.Of(variant).Model;
        return (id, PaintColor(TrafficLooks.Paint(id, variant)));
    }

    /// <summary>A paint as <see cref="Vehicle.Paint"/> counts them.</summary>
    public static Color PaintColor(int paint) => Hex((uint)TrafficLooks.Paints[paint - 1]);

    /// <summary>How the damage of a vehicle shows.</summary>
    public static VehicleLights Damage(Vehicle vehicle)
    {
        if (vehicle.Wrecked) return VehicleLights.Wrecked | VehicleLights.Dented1 | VehicleLights.Dented2 | VehicleLights.Off;
        var level = vehicle.Disabled || vehicle.Health < 25 ? 3 : vehicle.Health < 55 ? 2 : vehicle.Health < 85 ? 1 : 0;
        return (VehicleLights)(level * (int)VehicleLights.Dented1);
    }

    /// <summary>The added parts of an upgraded vehicle, one shared mesh per model and set of parts.</summary>
    public static ArrayMesh Kit(VehicleSpec spec, TuningParts parts)
    {
        var key = ($"{spec.Id}|kit{(int)parts}", VehicleLod.Near, false);
        if (!Meshes.TryGetValue(key, out var mesh)) Meshes[key] = mesh = Upload(TuningKit.Geometry(spec, parts));
        return mesh;
    }

    /// <summary>The colour of this vehicle: its own paint, else that of the model.</summary>
    public static Color PaintOf(Vehicle vehicle) => vehicle.Paint > 0 ? PaintColor(vehicle.Paint) : DefaultPaint(vehicle.Spec);

    /// <summary>The colour a model has when nothing else says otherwise.</summary>
    public static Color DefaultPaint(VehicleSpec spec) => new(spec.Id switch
    {
        "politie" => "eceae4",
        "ambulance" => "f1d21c",
        "taxi" or "nachtbraker" => "23262a",
        "poen" => "4a4d52",
        "fjordfrituur" => "d9622b",
        "trekkerlimo" => "2f6b3a",
        "trekker" => "3f7d3a",
        "trekker-klein" => "c8782a",
        "trekker-groot" => "2f6fa8",
        "maaidorser" => "c43d2b",
        "laadmachine" => "e0a92b",
        "stadsbus" => "132a44",
        "midibus" => "0f3a4a",
        "quad" => "b8322a",
        "politieboot" => "e8e6e0",
        "wiekenwubbo" => "c94b3a",
        "kist" or "caravan" or "aanhanger-gesloten" or "oplegger" or "koeloplegger" or "boottrailer" => "e8e6e0",
        _ => TrafficLooks.Paints[Stable(spec.Id) % TrafficLooks.Paints.Length].ToString("x6"),
    });

    private static int Stable(string text)
    {
        var sum = 0;
        foreach (var c in text) sum = (sum * 31 + c) & 0xffffff;
        return sum;
    }
}
