using System.Text.Json;
using Gde.Environment;
using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>
/// The tide of the sea (<see cref="Tide"/>): the water shader lifts the sea by gde_tide over the sand flats the baker put
/// there, and at low water seals lie on them (flats.json). The same for every player: day and hour decide.
/// </summary>
public sealed class TideView
{
    private const double Sight = 420, LowFrom = 0.6;
    private const int Most = 40;
    private readonly record struct Flat(double X, double Y, float Radius, float Top);

    private readonly List<Flat> _flats = [];
    private readonly MultiMesh? _seals;

    public TideView(Node parent, string dataDirectory)
    {
        var file = Path.Combine(dataDirectory, "flats.json");
        if (!File.Exists(file)) return;
        using var json = JsonDocument.Parse(File.ReadAllBytes(file));
        foreach (var f in json.RootElement.EnumerateArray())
            _flats.Add(new(f[0].GetDouble(), f[1].GetDouble(), f[2].GetSingle(), f[3].GetSingle()));
        if (_flats.Count == 0) return;
        _seals = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = ModelRegister.Seal, InstanceCount = Most, VisibleInstanceCount = 0 };
        parent.AddChild(new MultiMeshInstance3D { Multimesh = _seals, CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)) });
    }

    public void Draw(int day, double hour, double x, double y, double originX, double originY)
    {
        var station = Tide.Nearest(x, y);
        var level = Tide.Level(station, day, hour);
        var lift = (float)Tide.Lift(level);
        RenderingServer.GlobalShaderParameterSet("gde_tide", lift);
        if (_seals is null) return;
        var count = 0;
        if (Tide.Lowness(station, level) >= LowFrom)
            foreach (var flat in _flats)
            {
                if (count == Most) break;
                if ((flat.X - x) * (flat.X - x) + (flat.Y - y) * (flat.Y - y) > Sight * Sight) continue;
                // the water stands at the baked level (-2.3) plus the lift: a seal needs a dry flat
                if (flat.Top < -2.3f + lift) continue;
                var roll = (uint)(long)Math.Round(flat.X * 13 + flat.Y * 7);
                if (roll % 3 == 0) continue;
                var here = 1 + (int)(roll % 4);
                for (var k = 0; k < here && count < Most; k++)
                {
                    var angle = (roll % 628 / 100f) + k * 2.4f;
                    var away = flat.Radius * 0.35f * k / here;
                    var at = new Vector3((float)(flat.X - originX) + MathF.Cos(angle) * away, flat.Top - 0.08f, (float)(flat.Y - originY) + MathF.Sin(angle) * away);
                    _seals.SetInstanceTransform(count++, new Transform3D(new Basis(Vector3.Up, angle * 1.7f), at));
                }
            }
        _seals.VisibleInstanceCount = count;
    }
}
