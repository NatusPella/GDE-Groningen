using System.Text.Json;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// The rotors of the wind turbines, left out of the baked tiles (rotors.json of the baker) and turned here by the world
/// clock. Drawn as far as the baked towers are.
/// </summary>
public sealed class Rotors
{
    private const double Sight = 470, Speed = 1.15;
    private readonly record struct Spot(double X, double Y, float Height, float Yaw, float Scale);

    private readonly List<Spot> _spots = [];
    private readonly ShaderMaterial _material = new() { Shader = GD.Load<Shader>("res://Effects/rotor.gdshader") };
    private readonly MultiMesh? _meshes;
    private double _x = double.MaxValue, _y = double.MaxValue, _originX, _originY;

    public Rotors(Node parent, string dataDirectory)
    {
        var file = Path.Combine(dataDirectory, "rotors.json");
        if (!File.Exists(file)) return;
        using var json = JsonDocument.Parse(File.ReadAllBytes(file));
        var root = json.RootElement;
        if (root.ValueKind != JsonValueKind.Object) return;
        foreach (var r in root.GetProperty("rotors").EnumerateArray())
            _spots.Add(new(r.GetProperty("x").GetDouble(), r.GetProperty("y").GetDouble(), r.GetProperty("height").GetSingle(),
                r.GetProperty("yaw").GetSingle(), r.GetProperty("scale").GetSingle()));
        var mesh = root.GetProperty("mesh");
        var p = mesh.GetProperty("p").EnumerateArray().Select(v => v.GetSingle()).ToArray();
        var c = mesh.GetProperty("c").EnumerateArray().Select(v => v.GetUInt32()).ToArray();
        if (_spots.Count == 0 || c.Length == 0) return;
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        for (var i = 0; i < c.Length * 3; i++)
        {
            var colour = c[i / 3];
            tool.SetColor(new Color((colour & 255) / 255f, (colour >> 8 & 255) / 255f, (colour >> 16 & 255) / 255f));
            tool.AddVertex(new Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]));
        }
        _meshes = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseCustomData = true, UseColors = Instancing.Colours,
            Mesh = tool.Commit(),
            InstanceCount = _spots.Count,
            VisibleInstanceCount = 0,
        };
        Instancing.Whiten(_meshes);
        parent.AddChild(new MultiMeshInstance3D { Multimesh = _meshes, MaterialOverride = _material, CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)) });
    }

    public void Draw(double seconds, double x, double y, double originX, double originY, Func<double, double, double> ground)
    {
        if (_meshes is null) return;
        _material.SetShaderParameter("turn", (float)(seconds * Speed % Math.Tau));
        if (originX == _originX && originY == _originY && Math.Abs(x - _x) < 20 && Math.Abs(y - _y) < 20) return;
        (_x, _y, _originX, _originY) = (x, y, originX, originY);
        var count = 0;
        foreach (var s in _spots)
        {
            if ((s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y) > Sight * Sight) continue;
            var at = new Vector3((float)(s.X - originX), (float)ground(s.X, s.Y) + s.Height, (float)(s.Y - originY));
            _meshes.SetInstanceTransform(count, new Transform3D(new Basis(Vector3.Up, s.Yaw).Scaled(Vector3.One * s.Scale), at));
            // every rotor stands a little differently
            _meshes.SetInstanceCustomData(count, new Color((float)((s.X * 0.0131 + s.Y * 0.0291) % Math.Tau), 0, 0, 0));
            count++;
        }
        _meshes.VisibleInstanceCount = count;
    }
}
