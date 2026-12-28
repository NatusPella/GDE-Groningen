using Gde.Countryside;
using Gde.Game.City;
using Gde.Game.Countryside;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// The one place where a view asks for an animal, a vehicle or a thing that something else draws too: one source per
/// object, so it looks the same everywhere. Meshes are built once and shared; everything it returns looks along +Z and
/// stands on y = 0. docs/GODOT-MODELLEN.md lists what comes from where.
/// </summary>
public static class ModelRegister
{
    private static readonly Dictionary<string, Mesh> Built = [];
    private static StandardMaterial3D? _paint;
    private static AnimalMeshes? _animals;
    private static VehicleCatalog? _catalog;

    /// <summary>Vertex colours as they are picked, seen from both sides (wings are single triangles).</summary>
    public static StandardMaterial3D Material => _paint ??= new StandardMaterial3D
    {
        VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    /// <summary>The converted animal models with their skeletons.</summary>
    public static AnimalMeshes Animals => _animals ??= new(GamePaths.Asset("models", "dieren"));

    private static VehicleCatalog Catalog => _catalog ??= VehicleCatalog.Parse(File.ReadAllText(GamePaths.DataSource("vehicles", "vehicles.json")));

    private static Mesh Once(string key, Func<FaunaMeshes.Builder> build, Basis? turn = null)
    {
        if (!Built.TryGetValue(key, out var mesh)) Built[key] = mesh = build().Mesh(Material, turn);
        return mesh;
    }

    // the animals of the fields look along +X, a quarter turn from the rest
    private static readonly Basis NoseX = new(Vector3.Up, Mathf.Pi / 2);

    /// <summary>A standing animal along +X, as the multimeshes of the fields take it.</summary>
    public static Mesh Herd(AnimalKind kind) => kind switch
    {
        AnimalKind.Sheep => Once("herd sheep", LowPoly.Sheep, NoseX),
        AnimalKind.Goose => Once("herd goose", LowPoly.Goose, NoseX),
        AnimalKind.Hare => Once("herd hare", LowPoly.Hare, NoseX),
        AnimalKind.Cat => Once("herd cat", () => FaunaMeshes.Cat(2), NoseX),
        _ => Animals.Still(kind),
    };

    public static Mesh Chicken => Once("herd chicken", LowPoly.Chicken, NoseX);

    public static Mesh Cat(int coat = 0) => Once("cat " + coat, () => FaunaMeshes.Cat(coat));
    public static Mesh Sheep => Once("sheep", LowPoly.Sheep);
    public static Mesh Pigeon => Once("pigeon", LowPoly.Pigeon);
    public static Mesh PigeonWings => Once("pigeon wings", LowPoly.PigeonWings);
    private static Material? _fauna;

    /// <summary>The pigeon of a flock: instance data as <see cref="FaunaMeshes.Material"/> reads it (walk, wing beat, phase).</summary>
    public static Mesh FlockPigeon
    {
        get
        {
            if (!Built.TryGetValue("flock pigeon", out var mesh)) Built["flock pigeon"] = mesh = LowPoly.FlyingPigeon().Mesh(_fauna ??= FaunaMeshes.Material());
            return mesh;
        }
    }

    private static readonly string[] FishFiles = ["vis_voorn", "vis_baars", "vis_brasem", "vis_karper"];

    /// <summary>One of the converted fish (along +X), else the small fish of the water.</summary>
    public static Mesh Fish(int number)
    {
        var file = FishFiles[(int)((uint)number % FishFiles.Length)];
        if (!Built.TryGetValue(file, out var mesh)) Built[file] = mesh = Animals.StillOf(file) ?? Once("fish", FaunaMeshes.Fish, NoseX);
        return mesh;
    }

    public static Mesh Seal => Once("seal", FaunaMeshes.Seal);
    public static Mesh FryTrailer => Once("fry trailer", LowPoly.FryTrailer);
    public static Mesh BumperCar(Color paint) => Once("bumper " + paint.ToHtml(false), () => LowPoly.BumperCar(paint));
    public static Mesh Kart(Color paint) => Once("kart " + paint.ToHtml(false), () => LowPoly.Kart(paint));

    public static (Mesh Body, Mesh Wings) MeadowBird(Gde.Wildlife.MeadowBird kind)
    {
        Color black = new(0.09f, 0.1f, 0.11f), white = new(0.92f, 0.9f, 0.85f), red = new(0.85f, 0.31f, 0.16f), brown = new(0.56f, 0.44f, 0.33f);
        var (back, belly, legs, bill, leg, beak, size) = kind switch
        {
            Gde.Wildlife.MeadowBird.Lapwing => (new Color(0.15f, 0.25f, 0.2f), white, new Color(0.45f, 0.24f, 0.18f), black, 0.13f, 0.06f, 1f),
            Gde.Wildlife.MeadowBird.Godwit => (brown, new Color(0.75f, 0.45f, 0.24f), black, new Color(0.8f, 0.5f, 0.25f), 0.2f, 0.17f, 1.2f),
            Gde.Wildlife.MeadowBird.Redshank => (brown, new Color(0.8f, 0.75f, 0.66f), red, red, 0.15f, 0.11f, 1f),
            Gde.Wildlife.MeadowBird.Oystercatcher => (black, white, red, new Color(0.93f, 0.4f, 0.1f), 0.13f, 0.14f, 1.15f),
            _ => (white, white, red, red, 0.55f, 0.16f, 2.2f),
        };
        var wing = kind == Gde.Wildlife.MeadowBird.Stork ? black : back;
        return (Once("wader " + kind, () => LowPoly.Wader(back, belly, legs, bill, leg, beak, size)),
            Once("wader wings " + kind, () => LowPoly.WaderWings(wing, leg, size)));
    }

    /// <summary>A node with a shared mesh.</summary>
    public static MeshInstance3D Node(Mesh mesh) => new() { Mesh = mesh };

    /// <summary>One animal standing still.</summary>
    public static Node3D Animal(AnimalKind kind)
    {
        var node = new Node3D();
        node.AddChild(new MeshInstance3D { Mesh = Herd(kind), Rotation = new Vector3(0, -Mathf.Pi / 2, 0) });
        return node;
    }

    public static VehicleSpec Spec(string id) => Catalog[id];

    /// <summary>The ripe fruit in the crown of a fruit tree.</summary>
    public static Mesh Apples => Once("apples", LowPoly.Apples);

    /// <summary>A vehicle of the register, in its own paint unless one is given.</summary>
    public static MeshInstance3D Vehicle(string id, Color? paint = null, VehicleLod lod = VehicleLod.Near, VehicleLights lights = VehicleLights.None)
    {
        var spec = Catalog[id];
        var instance = new MeshInstance3D { Mesh = Models.Mesh(spec, lod) };
        Models.Apply(instance, paint ?? Models.DefaultPaint(spec), lights);
        return instance;
    }

    /// <summary>Turns a model of the register to look along +X, as the fields count headings.</summary>
    public static readonly Basis AlongX = NoseX;

    /// <summary>A multimesh of one vehicle in its own paint; the transforms look along +Z.</summary>
    public static MultiMesh Fleet(string id, int count)
    {
        var spec = Catalog[id];
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, Mesh = Models.Mesh(spec), InstanceCount = count };
        var state = Models.Pack(Models.DefaultPaint(spec), VehicleLights.Off);
        for (var i = 0; i < count; i++) multi.SetInstanceCustomData(i, state);
        return multi;
    }

    /// <summary>A model of the vehicle pack that nobody drives: a rail carriage, a balloon, a sea ship.</summary>
    public static MeshInstance3D Extra(string key, Color paint, VehicleLod lod = VehicleLod.Near)
    {
        var instance = new MeshInstance3D { Mesh = Models.Extra(key, lod) };
        Models.Apply(instance, paint);
        return instance;
    }
}
