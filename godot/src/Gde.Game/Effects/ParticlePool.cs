using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// A ring of particles in one draw call. The processor only writes a particle when it is born; the shader moves it.
/// Positions are given in world coordinates (x east, y south, up).
/// </summary>
public partial class ParticlePool : Node3D
{
    private readonly MultiMesh _mesh;
    private readonly ShaderMaterial _material;
    private readonly int _max;
    private int _next;
    private double _anchorX, _anchorY, _originX, _originY, _now, _until;
    private bool _anchored;

    public ParticlePool() : this(64, false) { }

    public ParticlePool(int max, bool glow)
    {
        _max = max;
        _material = new ShaderMaterial { Shader = GD.Load<Shader>(glow ? "res://Effects/particle_glow.gdshader" : "res://Effects/particle.gdshader") };
        _mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = true,
            Mesh = new QuadMesh { Size = Vector2.One, Material = _material }, InstanceCount = max,
        };
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = _mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-5000, -100, -5000), new Vector3(10000, 1000, 10000)),
        });
        Clear();
        Visible = false;
    }

    /// <summary>Brightness of what does not shine by itself.</summary>
    public Color Tint { set => _material.SetShaderParameter("tint", value); }

    public void Emit(double x, double y, double up, Vector3 velocity, float life, float size0, float size1, Color color,
        float drag = 1.5f, float rise = 0.3f, float gravity = 0, float stretch = 0, float delay = 0)
    {
        if (!_anchored || Math.Abs(x - _anchorX) > 4000 || Math.Abs(y - _anchorY) > 4000)
        {
            Clear();
            (_anchorX, _anchorY, _anchored) = (x, y, true);
            Position = new Vector3((float)(_anchorX - _originX), 0, (float)(_anchorY - _originY));
        }
        var born = _now + delay;
        _mesh.SetInstanceTransform(_next, new Transform3D(new Basis(new Vector3(life, drag, rise), new Vector3(size0, size1, gravity), new Vector3(stretch, 0, 0)),
            new Vector3((float)(x - _anchorX), (float)up, (float)(y - _anchorY))));
        _mesh.SetInstanceColor(_next, color);
        _mesh.SetInstanceCustomData(_next, new Color(velocity.X, velocity.Y, velocity.Z, (float)born));
        _next = (_next + 1) % _max;
        _until = Math.Max(_until, born + life);
        Visible = true;
    }

    public void Clear()
    {
        var dead = new Transform3D(new Basis(Vector3.Zero, Vector3.Zero, Vector3.Zero), Vector3.Zero);
        for (var i = 0; i < _max; i++) _mesh.SetInstanceTransform(i, dead);
        _until = 0;
    }

    public void Advance(double delta, double originX, double originY)
    {
        _now += delta;
        (_originX, _originY) = (originX, originY);
        if (!Visible) return;
        Position = new Vector3((float)(_anchorX - originX), 0, (float)(_anchorY - originY));
        _material.SetShaderParameter("now", (float)_now);
        if (_now > _until) Visible = false;
    }
}
