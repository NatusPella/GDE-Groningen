using Gde.Core;
using Gde.Countryside;
using Gde.Game.Characters;
using Gde.Game.Countryside;
using Gde.Game.Nature;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Scale check (--lineup=dir): puts the game's own meshes side by side in front of a flat camera, prints what each
/// measures in metres and saves one picture. No world is loaded.
/// </summary>
public partial class LineUp : Node3D
{
    private const float Gap = 0.8f;
    private readonly string _out;
    private float _x, _personX;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private int _frame;

    public LineUp(string output) => _out = output;

    public LineUp() : this(".") { }

    public override void _Ready()
    {
        Atmosphere.AtmosphereDirector.RegisterShaderGlobals();
        var catalog = VehicleCatalog.Parse(File.ReadAllText(GamePaths.DataSource("vehicles", "vehicles.json")));
        var animals = new AnimalMeshes(GamePaths.Asset("models", "dieren"));

        _personX = Place("persoon", null, 0.9f);
        foreach (var id in (string[])["mussie", "kruier", "bakwagen", "trekker", "stadsbus", "omafiets"])
            Place(id, Models.Mesh(catalog[id]), turn: Mathf.Pi / 2);
        // the door the baker draws: Facades.DoorHeight
        Place("deur", new BoxMesh { Size = new Vector3(1.0f, 2.05f, 0.08f), Material = Flat(0x5a3a22) }, lift: 2.05f / 2);
        foreach (var kind in (InstanceKind[])[InstanceKind.Bench, InstanceKind.Lamp, InstanceKind.Lantern, InstanceKind.PicketFence, InstanceKind.GiveWaySign])
            Place(kind.ToString(), Props.Create(kind));
        foreach (var kind in (AnimalKind[])[AnimalKind.Cow, AnimalKind.Horse, AnimalKind.Sheep, AnimalKind.Dog, AnimalKind.Goose])
            Place(kind.ToString(), animals.Still(kind));

        // measured only
        foreach (var id in (string[])["dagdromer", "vrachttrekker", "oplegger", "stadsfiets", "brommer", "kajuitboot", "kist"])
            Print(id, Models.Mesh(catalog[id]).GetAabb());
        foreach (var key in (string[])["trein-gtw-car-kop", "trein-virm-car", "politiepaard"])
            Print(key, Models.Extra(key).GetAabb());
        foreach (var kind in Enum.GetValues<InstanceKind>())
            Print("prop " + kind, (TreeSpecies.Of(kind) is { } tree ? TreeMeshes.Get(tree, true) : Props.Create(kind)).GetAabb());
        foreach (var kind in Enum.GetValues<AnimalKind>())
            Print("dier " + kind, animals.Still(kind).GetAabb());
        foreach (var crop in (string[])["aardappelen", "bieten", "graan", "mais", "koolzaad", "fruit", "uien", "gras"])
            Print("gewas " + crop, CropMeshes.Create(crop, 3).GetAabb());

        _people = CharacterRenderer.Create();
        AddChild(_people);
        Stage();
    }

    private static StandardMaterial3D Flat(int rgb) => new() { AlbedoColor = AnimalMeshes.Rgb(rgb), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };

    private static void Print(string name, Aabb box) =>
        GD.Print($"measure {name}: x {box.Size.X:0.00} y {box.Size.Y:0.00} z {box.Size.Z:0.00} top {box.End.Y:0.00}");

    /// <summary>Next in the row; returns the middle.</summary>
    private float Place(string name, Mesh? mesh, float width = 0, float turn = 0, float lift = 0)
    {
        var box = mesh is null ? default : new Transform3D(new Basis(Vector3.Up, turn), Vector3.Zero) * mesh.GetAabb();
        if (mesh is not null) width = box.Size.X;
        var middle = _x + width / 2;
        if (mesh is not null)
        {
            Print(name, mesh.GetAabb());
            AddChild(new MeshInstance3D { Mesh = mesh, Position = new Vector3(middle - box.GetCenter().X, lift, 0), Rotation = new Vector3(0, turn, 0) });
        }
        AddChild(new Label3D { Text = name, Position = new Vector3(middle, -0.45f - (_frame++ % 2) * 0.55f, 1), PixelSize = 0.012f, FontSize = 36, Modulate = Colors.Black, OutlineSize = 0 });
        _x += width + Gap;
        return middle;
    }

    private void Stage()
    {
        var width = _x;
        for (var metre = 0; metre <= 8; metre++)
        {
            AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(width + 2, metre == 0 ? 0.06f : 0.02f, 0.02f), Material = Flat(0x8890a0) }, Position = new Vector3(width / 2, metre, -6) });
            AddChild(new Label3D { Text = $"{metre} m", Position = new Vector3(-0.9f, metre + 0.2f, 0), PixelSize = 0.012f, FontSize = 36, Modulate = Colors.Black, OutlineSize = 0 });
        }
        var window = new Vector2I(1920, 640);
        DisplayServer.WindowSetSize(window);
        var shown = width + 3;
        _camera = new Camera3D { Projection = Camera3D.ProjectionType.Orthogonal, KeepAspect = Camera3D.KeepAspectEnum.Width, Size = shown, Position = new Vector3(width / 2 - 0.5f, shown * window.Y / window.X / 2 - 1.5f, 60), Far = 200 };
        AddChild(_camera);
        _camera.MakeCurrent();
        AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.7f, 0.4f, 0), LightEnergy = 1.1f });
        AddChild(new WorldEnvironment { Environment = new Godot.Environment { BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.86f, 0.89f, 0.93f), AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = Colors.White, AmbientLightEnergy = 0.6f } });
        _frame = 0;
    }

    public override void _Process(double delta)
    {
        _people.Begin();
        // a man and a woman, facing the camera (heading 90 degrees is towards positive Y)
        _people.Set(1, new WorldPos(_personX - 0.3, 0, 0), Math.PI / 2, 0, 3);
        _people.Set(2, new WorldPos(_personX + 0.4, 0, 0), Math.PI / 2, 0, 4);
        _people.Draw(1, 0, 0, _camera, delta);
        if (++_frame != 30) return;
        Directory.CreateDirectory(_out);
        GetViewport().GetTexture().GetImage().SavePng(Path.Combine(_out, "lineup.png"));
        GetTree().Quit();
    }
}
