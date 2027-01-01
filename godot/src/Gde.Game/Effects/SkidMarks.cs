using Godot;

namespace Gde.Game.Effects;

/// <summary>A ring buffer of tyre mark segments in one draw call; the oldest is reused.</summary>
public partial class SkidMarks : Node3D
{
    private const int Max = 2400;
    private readonly ShaderMaterial _material = new() { Shader = GD.Load<Shader>("res://Effects/skid.gdshader") };
    private readonly MultiMesh _mesh;
    private int _next;
    private double _anchorX, _anchorY, _originX, _originY, _now;
    private bool _anchored;

    /// <param name="seconds">How long a mark stays at full before fading; it fades as long again.</param>
    /// <param name="spread">How much wider a mark grows per second, as foam does.</param>
    /// <param name="foam">Soft edges and patches, for water.</param>
    public SkidMarks(Color? colour = null, float seconds = 45, float spread = 0, bool foam = false)
    {
        _material.SetShaderParameter("foam", foam ? 1f : 0f);
        if (colour is { } c) _material.SetShaderParameter("colour", new Vector3(c.R, c.G, c.B));
        _material.SetShaderParameter("seconds", seconds);
        _material.SetShaderParameter("spread", spread);
        _mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours,
            Mesh = new PlaneMesh { Size = Vector2.One, Material = _material }, InstanceCount = Max,
        };
        Instancing.Whiten(_mesh);
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = _mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-5000, -100, -5000), new Vector3(10000, 1000, 10000)),
        });
        Clear();
    }

    private void Clear()
    {
        var dead = new Transform3D(new Basis(Vector3.Zero, Vector3.Zero, Vector3.Zero), Vector3.Zero);
        for (var i = 0; i < Max; i++) _mesh.SetInstanceTransform(i, dead);
    }

    public void Segment(double ax, double ay, double aUp, double bx, double by, double bUp, float width, float strength, float drift = 0)
    {
        if (!_anchored || Math.Abs(ax - _anchorX) > 4000 || Math.Abs(ay - _anchorY) > 4000)
        {
            Clear();
            (_anchorX, _anchorY, _anchored) = (ax, ay, true);
            Position = new Vector3((float)(_anchorX - _originX), 0, (float)(_anchorY - _originY));
        }
        var along = new Vector3((float)(bx - ax), (float)(bUp - aUp), (float)(by - ay));
        var length = along.Length();
        if (length < 0.01f) return;
        var side = along.Cross(Vector3.Up).Normalized() * width;
        _mesh.SetInstanceTransform(_next, new Transform3D(new Basis(along, Vector3.Up, side),
            new Vector3((float)((ax + bx) / 2 - _anchorX), (float)(aUp + bUp) / 2 + 0.06f, (float)((ay + by) / 2 - _anchorY))));
        _mesh.SetInstanceCustomData(_next, new Color((float)_now, strength, drift, width));
        // OpenGL keeps the custom data as half floats, too coarse for a clock: the birth there in two whole numbers
        if (Instancing.Colours) _mesh.SetInstanceColor(_next, new Color((int)_now / 1024, (int)_now % 1024, 0));
        _next = (_next + 1) % Max;
    }

    public void Advance(double delta, double originX, double originY)
    {
        _now += delta;
        (_originX, _originY) = (originX, originY);
        Position = new Vector3((float)(_anchorX - originX), 0, (float)(_anchorY - originY));
        _material.SetShaderParameter("now", (float)_now);
    }
}
