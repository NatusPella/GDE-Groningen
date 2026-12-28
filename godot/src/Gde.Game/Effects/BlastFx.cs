using Gde.Game.Atmosphere;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// One explosion (PYROLUX and BLASTLUX shaders): a fireball that cools into smoke, sparks, a shock ring over the ground
/// and a scorch mark; on the higher levels the air ripples too. Carbid is a bang with more ring than fire. One of a small
/// pool; <see cref="Fire"/> starts it over.
/// </summary>
public partial class BlastFx : Node3D
{
    private const float Life = 14;
    private readonly List<(MeshInstance3D Node, ShaderMaterial Material, float Until, bool Carbid)> _layers = [];
    private QualityName _quality = (QualityName)(-1);
    private double _x, _y, _height;
    private float _age = -1, _size = 1;
    private bool _carbid;

    public bool Busy => _age >= 0;
    public float Age => _age;

    private void Build(QualityName quality)
    {
        foreach (var (node, _, _, _) in _layers) node.QueueFree();
        _layers.Clear();
        var full = quality >= QualityName.Hoog;
        var low = quality == QualityName.Laag;
        var seed = (int)(GetInstanceId() % 9973) + 1;
        void Add(float until, bool carbid, Shader shader, ArrayMesh mesh, params (string, Variant)[] values)
        {
            var (node, material) = FxMesh.Layer(this, shader, mesh, values);
            material.SetShaderParameter("seed", seed + _layers.Count);
            _layers.Add((node, material, until, carbid));
        }

        if (!low) Add(Life, false, FxMesh.Pyrolux("scorch"), FxMesh.Strips(1), ("radius", 2.4f), ("lifetime", Life - 1), ("fade_time", 4f));
        // ground ring: hot edge and the dust it raises
        Add(1.2f, true, FxMesh.Pyrolux("ring"), FxMesh.Strips(1), ("kind", 1), ("radius", 6f), ("expand", 3.5f), ("duration", 1.1f),
            ("thickness", 0.5f), ("col_smoke", new Color(0.5f, 0.44f, 0.34f, 0.7f)));
        Add(0.6f, true, FxMesh.Pyrolux("ring"), FxMesh.Strips(1), ("kind", 0), ("radius", 5f), ("expand", 7f), ("duration", 0.5f),
            ("thickness", 0.18f), ("height_offset", 0.12f));
        Add(0.5f, true, FxMesh.Blastlux("ring"), FxMesh.Strips(1), ("kind", 2), ("facing", 1), ("radius", 6f), ("wave_speed", 16f),
            ("duration", 0.45f), ("offset", new Vector3(0, 1, 0)));
        Add(0.2f, true, FxMesh.Blastlux("ring"), FxMesh.Strips(1), ("kind", 0), ("facing", 1), ("radius", 2.6f), ("duration", 0.16f),
            ("offset", new Vector3(0, 0.9f, 0)));
        if (full)
            Add(0.6f, true, FxMesh.Blastlux("ripple"), FxMesh.Strips(1), ("radius", 7f), ("wave_speed", 16f), ("duration", 0.5f));
        Add(3.6f, true, FxMesh.Pyrolux("puff"), FxMesh.Strips(low ? 10 : 20), ("kind", 1), ("mode", 1), ("shape", 5),
            ("shape_size", new Vector3(0.8f, 0.8f, 0.8f)), ("spawn_offset", new Vector3(0, 0.6f, 0)), ("delay", 0.12f), ("spawn_window", 0.25f),
            ("lifetime", 2.6f), ("velocity", new Vector3(0, 1.8f, 0)), ("spread", 0.9f), ("drag", 1.1f), ("size_start", 0.7f), ("size_end", 2.1f),
            ("smoke_opacity", 0.65f), ("fade_out", 0.6f), ("octaves", 2), ("soft_distance", full ? 0.4f : 0f));
        Add(1.8f, false, FxMesh.Pyrolux("puff"), FxMesh.Strips(low ? 14 : full ? 34 : 24), ("kind", 2), ("mode", 1), ("shape", 5),
            ("shape_size", new Vector3(0.5f, 0.4f, 0.5f)), ("spawn_offset", new Vector3(0, 0.6f, 0)), ("spawn_window", 0.08f),
            ("lifetime", 1.1f), ("velocity", new Vector3(0, 4.5f, 0)), ("spread_mode", 1), ("spread", 0.95f), ("drag", 3.2f),
            ("buoyancy", 1.6f), ("size_start", 0.8f), ("size_end", 2.0f), ("heat", 1.2f), ("cool_rate", 0.9f),
            ("octaves", full ? 3 : 2), ("soft_distance", full ? 0.4f : 0f));
        Add(1.6f, false, FxMesh.Pyrolux("spark"), FxMesh.Strips(low ? 16 : 48), ("mode", 1), ("spawn_offset", new Vector3(0, 0.6f, 0)),
            ("velocity", new Vector3(0, 9f, 0)), ("spread_mode", 1), ("spread", 0.9f), ("lifetime", 1.1f), ("bounce", 0.35f),
            ("width", 0.03f), ("stretch", 0.035f));
    }

    public void Fire(double x, double y, double height, bool carbid)
    {
        (_x, _y, _height, _carbid, _age, _size) = (x, y, height, carbid, 0, carbid ? 1.15f : 1);
    }

    public void Advance(double delta, double originX, double originY)
    {
        var quality = RenderEffects.Level;
        if (quality != _quality) Build(_quality = quality);
        // the pool is warm from the start: the layers exist, hidden, so the first bang does not compile anything
        if (_age < 0)
        {
            foreach (var (node, _, _, _) in _layers) node.Visible = false;
            return;
        }
        var at = new Vector3((float)(_x - originX), (float)_height, (float)(_y - originY));
        foreach (var (node, material, until, carbid) in _layers)
        {
            node.Visible = _age < until && (!_carbid || carbid);
            if (!node.Visible) continue;
            FxMesh.Place(node, material, at, _size, 9);
            material.SetShaderParameter("age", _age);
            material.SetShaderParameter("time", _age);
            material.SetShaderParameter("ground_y", at.Y);
        }
        _age += (float)delta;
        if (_age > Life) _age = -1;
    }
}
