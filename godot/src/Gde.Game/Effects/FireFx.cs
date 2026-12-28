using Gde.Game.Atmosphere;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// A fire that keeps burning (PYROLUX shaders): tongues, puffs of flame, embers and a thin smoke. Place it where the
/// fire starts; <see cref="Burn"/> every frame. Fewer layers on the lower graphics levels.
/// </summary>
public partial class FireFx : Node3D
{
    private readonly List<(MeshInstance3D Node, ShaderMaterial Material)> _layers = [];
    private readonly bool _smoke;
    private QualityName _quality = (QualityName)(-1);
    private float _time;

    public FireFx() : this(true) { }

    public FireFx(bool smoke) => _smoke = smoke;

    private void Build(QualityName quality)
    {
        foreach (var (node, _) in _layers) node.QueueFree();
        _layers.Clear();
        var full = quality >= QualityName.Hoog;
        var low = quality == QualityName.Laag;
        var seed = (int)(GetInstanceId() % 9973) + 1;
        var octaves = full ? 3 : 2;
        var soft = full ? 0.25f : 0;
        if (_smoke && !low)
            _layers.Add(FxMesh.Layer(this, FxMesh.Pyrolux("puff"), FxMesh.Strips(full ? 9 : 6),
                ("kind", 1), ("shape", 1), ("shape_size", new Vector3(0.12f, 0.05f, 0.12f)), ("spawn_offset", new Vector3(0, 0.75f, 0)),
                ("lifetime", 3.2f), ("velocity", new Vector3(0, 0.75f, 0)), ("size_start", 0.14f), ("size_end", 0.55f), ("smoke_opacity", 0.2f),
                ("col_smoke", new Color(0.36f, 0.34f, 0.33f, 0.8f)), ("turbulence", 0.12f), ("fade_in", 0.3f), ("fade_out", 0.6f),
                ("octaves", 2), ("soft_distance", 0f), ("seed", seed + 3)));
        _layers.Add(FxMesh.Layer(this, FxMesh.Pyrolux("tongue"), FxMesh.Strips(low ? 6 : full ? 13 : 9, 5),
            ("shape", 1), ("shape_size", new Vector3(0.17f, 0, 0.17f)), ("height", 0.68f), ("width", 0.26f), ("speed", 1.1f),
            ("emission", 2.4f), ("octaves", octaves), ("soft_distance", soft), ("seed", seed)));
        if (!low)
        {
            _layers.Add(FxMesh.Layer(this, FxMesh.Pyrolux("puff"), FxMesh.Strips(full ? 12 : 8),
                ("kind", 0), ("shape", 1), ("shape_size", new Vector3(0.13f, 0.06f, 0.13f)), ("lifetime", 0.65f),
                ("velocity", new Vector3(0, 0.75f, 0)), ("size_start", 0.2f), ("size_end", 0.07f), ("turbulence", 0.14f),
                ("flame_opacity", 0.1f), ("octaves", 2), ("soft_distance", soft), ("seed", seed + 1)));
            _layers.Add(FxMesh.Layer(this, FxMesh.Pyrolux("spark"), FxMesh.Strips(full ? 16 : 8),
                ("kind", 1), ("shape", 1), ("shape_size", new Vector3(0.14f, 0, 0.14f)), ("spawn_offset", new Vector3(0, 0.3f, 0)),
                ("lifetime", 1.9f), ("velocity", new Vector3(0, 1.25f, 0)), ("spread", 0.35f), ("gravity", -0.15f), ("drag", 0.4f),
                ("turbulence", 0.3f), ("width", 0.012f), ("heat", 1.15f), ("cool_rate", 0.9f), ("seed", seed + 2)));
        }
    }

    /// <param name="level">0 out, 1 burning well.</param>
    /// <param name="size">1 is the fire of a basket.</param>
    public void Burn(float level, float size, Vector3 wind, double delta)
    {
        var quality = RenderEffects.Level;
        if (quality != _quality) Build(_quality = quality);
        _time += (float)delta;
        Visible = level > 0.01f;
        var at = GlobalPosition;
        foreach (var (node, material) in _layers)
        {
            node.Visible = Visible && IsVisibleInTree();
            if (!node.Visible) continue;
            FxMesh.Place(node, material, at, size, 3.5f * size);
            material.SetShaderParameter("time", _time);
            material.SetShaderParameter("level", level);
            material.SetShaderParameter("wind", wind);
        }
    }
}
