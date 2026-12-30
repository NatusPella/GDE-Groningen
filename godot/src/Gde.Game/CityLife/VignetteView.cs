using Gde.Game.Audio;
using Gde.Game.Services;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.CityLife;

/// <summary>
/// What stands around the living scenes (vignetprops3d.js): blankets, tables, stalls, the stage of the concert, smoke
/// from a barbecue and the sound of whoever plays. Every screen builds it from the shared clock and weather.
/// </summary>
public sealed partial class VignetteView : Node3D
{
    private const double Reach = 90, Every = 0.5;

    private readonly PedestrianSystem _people = null!;
    private readonly Func<double, double, double> _ground = null!;
    private readonly Node3D?[] _built = new Node3D?[Vignettes.Spots.Length];
    private readonly string?[] _scene = new string?[Vignettes.Spots.Length];
    private readonly (double X, double Y)[] _at = new (double, double)[Vignettes.Spots.Length];
    private AudioStreamWav? _busker, _band;
    private double _wait;

    public VignetteView() => throw new NotSupportedException();

    public VignetteView(PedestrianSystem people, Func<double, double, double> ground) => (_people, _ground) = (people, ground);

    public void Update(double delta, double originX, double originY, double focusX, double focusY)
    {
        var look = (_wait -= delta) <= 0;
        if (look) _wait = Every;
        for (var spot = 0; spot < Vignettes.Spots.Length; spot++)
        {
            if (look) Look(spot, focusX, focusY);
            if (_built[spot] is { } node)
                node.Position = new Vector3((float)(_at[spot].X - originX), (float)_ground(_at[spot].X, _at[spot].Y), (float)(_at[spot].Y - originY));
        }
    }

    private void Look(int spot, double focusX, double focusY)
    {
        var (_, x, y) = Vignettes.Spots[spot];
        var near = Math.Abs(x - focusX) < Reach && Math.Abs(y - focusY) < Reach;
        var found = near ? _people.SceneOf(spot) : null;
        if (found?.Scene.Id == _scene[spot]) return;
        _built[spot]?.QueueFree();
        (_built[spot], _scene[spot]) = (null, found?.Scene.Id);
        Scenery?.Invoke(("vignette", spot), []);
        if (found is not var (scene, atX, atY)) return;
        _at[spot] = (atX, atY);
        AddChild(_built[spot] = Build(scene));
        Scenery?.Invoke(("vignette", spot), Bikes(scene, atX, atY));
    }

    /// <summary>Where the bicycles of a scene go, so that they can be taken like any other.</summary>
    public Action<object, IReadOnlyList<VehicleModels.ParkedBikes.Parked>>? Scenery { get; set; }

    private VehicleModels.ParkedBikes.Parked[] Bikes(Vignette scene, double atX, double atY) =>
        [.. scene.Props.Where(p => p.Kind == "fiets").Select(p => VehicleModels.ParkedBikes.Parked.Standing(
            Gde.Breakables.Prop.KeyOf(Gde.World.InstanceKind.Bike, atX + p.X, atY + p.Y), atX + p.X, atY + p.Y, _ground(atX + p.X, atY + p.Y), p.Angle))];

    private Node3D Build(Vignette scene)
    {
        var root = new Node3D();
        foreach (var prop in scene.Props)
        {
            if (prop.Kind == "fiets" && Scenery is not null) continue;
            var node = Gde.Cutscenes.Shapes.Prop(prop.Kind, null);
            node.Position = new Vector3((float)prop.X, 0, (float)prop.Y);
            // a prop is drawn with its front along +Z
            node.Rotation = new Vector3(0, Mathf.Pi / 2 - (float)prop.Angle, 0);
            root.AddChild(node);
            if (prop.Kind == "wegwerpbarbecue") node.AddChild(Smoke());
        }
        if (scene.Bird && scene.Roles is [var feeder, ..])
        {
            var bird = new BirdNode();
            bird.Position = new Vector3((float)(feeder.X + 4 * Math.Cos(feeder.Heading)), 0, (float)(feeder.Y + 4 * Math.Sin(feeder.Heading)));
            root.AddChild(bird);
        }
        var concert = scene.Id == "concert";
        if (concert) root.AddChild(new ConcertLight());
        if (scene.Music)
        {
            var player = new AudioStreamPlayer3D
            {
                Stream = concert ? _band ??= Tune(true) : _busker ??= Tune(false),
                Bus = "GdeWorld", Position = new Vector3(0, 1.2f, 0), Autoplay = true,
                UnitSize = concert ? 9 : 4, MaxDistance = concert ? 95 : 40,
            };
            root.AddChild(player);
        }
        return root;
    }

    // a small dark bird of two flapping wings on the flight of the scene
    private sealed partial class BirdNode : Node3D
    {
        private readonly Node3D _body = new();
        private readonly MeshInstance3D[] _wings = new MeshInstance3D[2];
        private double _time;

        public override void _Ready()
        {
            var feathers = new StandardMaterial3D { AlbedoColor = new Color(0.16f, 0.17f, 0.2f) };
            AddChild(_body);
            _body.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.1f, 0.09f, 0.3f), Material = feathers } });
            for (var i = 0; i < 2; i++)
                _body.AddChild(_wings[i] = new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.34f, 0.015f, 0.14f), Material = feathers } });
        }

        public override void _Process(double delta)
        {
            _time += delta;
            var (x, height, y) = Vignettes.BirdFlight(_time);
            var (ax, _, ay) = Vignettes.BirdFlight(_time + 0.1);
            _body.Position = new Vector3((float)x, (float)Math.Max(0.05, height), (float)y);
            _body.Rotation = new Vector3(0, (float)Math.Atan2(ax - x, ay - y), 0);
            var flap = (float)Math.Sin(_time * 11) * 0.5f;
            for (var i = 0; i < 2; i++)
            {
                var side = i == 0 ? -1 : 1;
                _wings[i].Rotation = new Vector3(0, 0, side * flap);
                _wings[i].Position = new Vector3(side * 0.2f * MathF.Cos(flap), 0.2f * MathF.Sin(flap), 0);
            }
        }
    }

    private static CpuParticles3D Smoke() => new()
    {
        Position = new Vector3(0, 0.3f, 0), Amount = 14, Lifetime = 3, LocalCoords = false,
        Mesh = new SphereMesh
        {
            Radius = 0.07f, Height = 0.14f, RadialSegments = 6, Rings = 3,
            Material = new StandardMaterial3D
            {
                AlbedoColor = new Color(0.8f, 0.8f, 0.78f, 0.35f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
                ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
            },
        },
        Direction = Vector3.Up, Spread = 18, InitialVelocityMin = 0.25f, InitialVelocityMax = 0.45f,
        Gravity = new Vector3(0.08f, 0.05f, 0), ScaleAmountMin = 0.8f, ScaleAmountMax = 2.2f,
    };

    // the pentatonic phrase of the street musician (audio.js playBusker); the band adds a drum under it
    private static AudioStreamWav Tune(bool band)
    {
        double[] scale = [196, 220, 246.94, 293.66, 329.63, 392];
        int[] pattern = [0, 2, 3, 2, 4, 3, 2, 0, 2, 4, 3, 2, 0, 2, 1, 0];
        const double step = 0.3;
        var noise = new Random(7);
        return ClipLibrary.Synthesize(pattern.Length * step + (band ? 0 : 2), time =>
        {
            var note = (int)(time / step);
            var into = time % step;
            var value = 0.0;
            if (note < pattern.Length)
            {
                var f = scale[pattern[note]];
                value = 0.16 * Math.Sin(Math.Tau * f * time) * Math.Exp(-into * 7) + 0.06 * Math.Sin(Math.Tau * f * 2 * time) * Math.Exp(-into * 12);
                if (band)
                {
                    value += note % 2 == 0 ? 0.35 * Math.Sin(Math.Tau * 62 * into) * Math.Exp(-into * 18) : 0.14 * (noise.NextDouble() * 2 - 1) * Math.Exp(-into * 30);
                    value += 0.1 * Math.Sin(Math.Tau * scale[pattern[note / 4 * 4]] / 2 * time);
                }
            }
            return Math.Clamp(value, -1, 1);
        });
    }
}
