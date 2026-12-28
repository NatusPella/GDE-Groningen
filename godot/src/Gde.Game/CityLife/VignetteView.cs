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
        if (found is not var (scene, atX, atY)) return;
        _at[spot] = (atX, atY);
        AddChild(_built[spot] = Build(scene));
    }

    private Node3D Build(Vignette scene)
    {
        var root = new Node3D();
        foreach (var prop in scene.Props)
        {
            var node = Gde.Cutscenes.Shapes.Prop(prop.Kind, null);
            node.Position = new Vector3((float)prop.X, 0, (float)prop.Y);
            // a prop is drawn with its front along +Z
            node.Rotation = new Vector3(0, Mathf.Pi / 2 - (float)prop.Angle, 0);
            root.AddChild(node);
            if (prop.Kind == "wegwerpbarbecue") node.AddChild(Smoke());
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
