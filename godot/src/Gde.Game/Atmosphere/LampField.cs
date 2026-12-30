using Gde.World;
using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>
/// The street lighting: a halo and a pool of light for every lamp, and real lights on the few nearest ones.
/// Lamps are kept in world coordinates per cell, so the floating origin costs one move per cell.
/// </summary>
public partial class LampField : Node3D
{
    private sealed record Cell(Node3D Root, double X, double Y, Vector3[] Heads);

    private const float DrawDistance = 700, LightReach = 70;
    private readonly Dictionary<object, List<Cell>> _cells = [];
    private readonly QuadMesh _halo, _pool;
    private OmniLight3D[] _lights = [];
    private Vector3[] _nearest = [];
    private float[] _distance = [];
    private double _originX, _originY, _timer;

    public LampField()
    {
        var shader = GD.Load<Shader>("res://Atmosphere/halo.gdshader");
        _halo = new QuadMesh { Size = new Vector2(2.2f, 2.2f), Material = new ShaderMaterial { Shader = shader } };
        var ground = new ShaderMaterial { Shader = shader };
        ground.SetShaderParameter("flat_pool", true);
        ground.SetShaderParameter("strength", 0.22f);
        _pool = new QuadMesh { Size = new Vector2(12, 12), Orientation = PlaneMesh.OrientationEnum.Y, Material = ground };
        Visible = false;
    }

    public void SetLightCount(int count)
    {
        foreach (var light in _lights) light.QueueFree();
        _lights = new OmniLight3D[count];
        for (var i = 0; i < count; i++)
            AddChild(_lights[i] = new OmniLight3D { LightColor = new Color(1f, 0.72f, 0.4f), OmniRange = 14, OmniAttenuation = 1.4f, ShadowEnabled = false, Visible = false });
        // one more than there are lights: how near the first without one is sets where the others fade out
        _nearest = new Vector3[count + 1];
        _distance = new float[count + 1];
        _timer = 0;
    }

    // where the glass sits on each prop (Props.Create)
    private static readonly Vector3[] Street = [new(0, 6.85f, 1.55f)], Lantern = [new(0, 4.5f, 0)], Path = [new(0, 4.3f, 0)],
        Mast = [new(0, 11.95f, -2.4f), new(0, 11.95f, 2.4f)];

    private static Vector3[] HeadsOf(InstanceKind kind) => kind switch
    {
        InstanceKind.Lamp => Street,
        InstanceKind.Lantern => Lantern,
        InstanceKind.PathLamp => Path,
        InstanceKind.Mast => Mast,
        _ => [],
    };

    /// <summary>x and y are the world position the instances are relative to. Kinds that give no light are ignored.</summary>
    public void Add(object key, double x, double y, InstanceKind kind, ReadOnlySpan<Instance> items)
    {
        var offsets = HeadsOf(kind);
        if (offsets.Length == 0 || items.Length == 0) return;
        var heads = new Vector3[items.Length * offsets.Length];
        var halos = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = _halo, InstanceCount = heads.Length };
        var pools = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = _pool, InstanceCount = items.Length };
        var n = 0;
        for (var i = 0; i < items.Length; i++)
        {
            var item = items[i];
            var scale = Math.Clamp(item.Scale, 0.25f, 3);
            var turn = new Basis(Vector3.Up, item.Yaw);
            var foot = new Vector3(item.X, item.Y, item.Z);
            var under = Vector3.Zero;
            foreach (var offset in offsets)
            {
                heads[n] = foot + turn * (offset * scale);
                halos.SetInstanceTransform(n, new Transform3D(Basis.Identity, heads[n]));
                under += heads[n++] / offsets.Length;
            }
            pools.SetInstanceTransform(i, new Transform3D(Basis.Identity, new Vector3(under.X, item.Y + 0.12f, under.Z)));
        }
        var root = new Node3D { Position = new Vector3((float)(x - _originX), 0, (float)(y - _originY)) };
        foreach (var multi in (ReadOnlySpan<MultiMesh>)[halos, pools])
            root.AddChild(new MultiMeshInstance3D
            {
                Multimesh = multi, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
                VisibilityRangeEnd = DrawDistance, VisibilityRangeEndMargin = 20,
            });
        AddChild(root);
        if (!_cells.TryGetValue(key, out var list)) _cells[key] = list = [];
        list.Add(new Cell(root, x, y, heads));
        _timer = 0;
    }

    public void Remove(object key)
    {
        if (!_cells.Remove(key, out var list)) return;
        foreach (var cell in list) cell.Root.QueueFree();
        // a lamp that was knocked or shot out is dark at once
        _timer = 0;
    }

    public void Update(double originX, double originY, Vector3 camera, float night, double delta)
    {
        if (originX != _originX || originY != _originY)
        {
            (_originX, _originY) = (originX, originY);
            foreach (var list in _cells.Values)
                foreach (var cell in list)
                    cell.Root.Position = new Vector3((float)(cell.X - originX), 0, (float)(cell.Y - originY));
            _timer = 0;
        }
        var on = (float)Gde.Environment.Sun.SmoothStep(0.25, 0.6, night);
        Visible = on > 0;
        if (on <= 0 || _lights.Length == 0 || (_timer -= delta) > 0) return;
        _timer = 0.3;

        Array.Fill(_distance, LightReach * LightReach);
        var found = 0;
        foreach (var list in _cells.Values)
            foreach (var cell in list)
            {
                var local = camera - cell.Root.Position;
                // a cell is 250 m, so a lamp is never this far from the point its cell hangs on
                if (Math.Abs(local.X) > 1100 || Math.Abs(local.Z) > 1100) continue;
                foreach (var head in cell.Heads)
                {
                    var d = head.DistanceSquaredTo(local);
                    if (d >= _distance[^1]) continue;
                    var i = _distance.Length - 1;
                    for (; i > 0 && _distance[i - 1] > d; i--) (_distance[i], _nearest[i]) = (_distance[i - 1], _nearest[i - 1]);
                    (_distance[i], _nearest[i]) = (d, head + cell.Root.Position);
                    found = Math.Min(found + 1, _nearest.Length);
                }
            }
        // a light reaches no lamp beyond the first one left without: that one would pop on and off
        var reach = Math.Max(8, MathF.Sqrt(_distance[^1]));
        for (var i = 0; i < _lights.Length; i++)
        {
            _lights[i].Visible = i < found;
            if (i >= found) continue;
            _lights[i].Position = _nearest[i] + Vector3.Down * 0.4f;
            // fade with distance so that a light that changes lamp does not pop
            _lights[i].LightEnergy = 1.6f * on * Math.Clamp(2.5f - 2.5f * MathF.Sqrt(_distance[i]) / reach, 0, 1);
        }
    }
}
