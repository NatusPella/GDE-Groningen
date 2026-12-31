using Gde.World;
using Godot;

namespace Gde.Game.Nature;

/// <summary>
/// One mesh per tree species (game/js/greenery.js), built at the middle height of the species; instances stretch the
/// crown to their own radii and the trunk to their own length. Near by with bumps, branches and hanging strands,
/// further off a few faces.
/// </summary>
public static class TreeMeshes
{
    private static readonly Dictionary<(InstanceKind, bool), Mesh> Built = [];
    private static Material? _material;

    public static Mesh Get(TreeSpec s, bool near)
    {
        if (!Built.TryGetValue((s.Kind, near), out var mesh)) Built[(s.Kind, near)] = mesh = Build(s, near);
        return mesh;
    }

    public static void Clear()
    {
        foreach (var mesh in Built.Values) mesh.Dispose();
        Built.Clear();
    }

    /// <summary>
    /// Size and leaf tint of one tree at a world position, from the height baked into its instance (height / 10). Scale
    /// gives the crown its own radii; the alpha of the tint is how far the crown rises in mesh units (tree.gdshader), so
    /// that a short tree keeps its round crown and clear trunk (game/js/greenery.js treeDims) and is not squashed flat.
    /// </summary>
    public static (Vector3 Scale, Color Tint) Shape(TreeSpec s, double x, double y, float baked)
    {
        float a = Roll(x, y), b = Roll(y, x);
        // a mapped height gets play: with a few per cent an avenue of equal trees still read as copied (#1973)
        var height = baked * 10 * (0.76f + 0.32f * a);
        var own = TreeSpecies.Dims(s, height, b);
        var reference = TreeSpecies.Dims(s, s.ReferenceHeight, 0.5f);
        var across = Math.Clamp(own.Radius / reference.Radius, 0.45f, 1.7f);
        var light = 0.9f + 0.2f * Roll(y * 1.7, x * 0.3);
        // yellower or bluer green per tree, so a row or a wood is not one colour
        var hue = Roll(x * 0.7 + 3.1, y * 1.3 - 1.7) - 0.5f;
        var tall = own.Vertical / reference.Vertical;
        var rise = own.Centre - reference.Centre * tall;
        return (new Vector3(across, tall, across), new Color(light * (1 + 0.18f * hue), light, light * (1 - 0.28f * hue), rise / tall));
    }

    private static float Roll(double x, double y)
    {
        var v = Math.Sin(x * 127.1 + y * 311.7) * 43758.5453;
        return (float)(v - Math.Floor(v));
    }

    private static Mesh Build(TreeSpec s, bool near)
    {
        Atmosphere.AtmosphereDirector.RegisterShaderGlobals();
        _material ??= new ShaderMaterial { Shader = GD.Load<Shader>("res://Nature/tree.gdshader") };
        var m = new PlantMesh();
        var d = TreeSpecies.Dims(s, s.ReferenceHeight, 0.5f);
        var leaf = PlantMesh.Rgb(s.Leaf);
        var bark = PlantMesh.Rgb(s.Bark);
        var sides = near ? 6 : 4;
        var centre = new Vector3(0, d.Centre, 0);
        var foot = Vector2.Zero;

        if (s.Crown == CrownShape.Pollard)
        {
            // a short thick trunk, a knob, and many thin shoots straight out of it
            m.Stem(Vector3.Zero, new Vector3(0, d.Trunk, 0), d.TrunkRadius * 1.6f, d.TrunkRadius * 1.3f, sides, bark, foot, new(0.1f, 0));
            m.Lump(new Vector3(0, d.Trunk, 0), new Vector3(0.55f, 0.4f, 0.55f), false, 0.2f, bark, 0.1f, 0);
            var shoots = near ? 26 : 8;
            for (var i = 0; i < shoots; i++)
            {
                float turn = i * 2.4f, lean = 0.25f + 0.75f * (i % 5) / 4f;
                var from = new Vector3(MathF.Cos(turn) * 0.3f, d.Trunk, MathF.Sin(turn) * 0.3f);
                var to = new Vector3(MathF.Cos(turn) * d.Radius * lean, s.ReferenceHeight - (i % 3) * 0.3f - lean * 0.4f, MathF.Sin(turn) * d.Radius * lean);
                m.Stem(from, to, near ? 0.09f : 0.3f, 0, 3, leaf, new(0.1f, 1), new(1, 1));
            }
            if (near) m.Lump(new Vector3(0, d.Trunk + d.Vertical, 0), new Vector3(d.Radius * 0.6f, d.Vertical * 0.6f, d.Radius * 0.6f), false, 0.3f, leaf, 0.8f);
            return m.Build(_material, d.Trunk);
        }

        var white = s.Kind == InstanceKind.Birch ? new Color(0.82f, 0.8f, 0.74f) : bark;
        var top = d.Trunk + d.Vertical * 0.5f;
        m.Stem(Vector3.Zero, new Vector3(0, top, 0), d.TrunkRadius * 1.25f, d.TrunkRadius * 0.6f, sides, white, foot, new(0.35f, 0));
        if (near && s.Kind == InstanceKind.Birch)
            for (var y = 1.2f; y < d.Trunk; y += 1.4f)
                m.Stem(new Vector3(0, y, 0), new Vector3(0, y + 0.16f, 0), d.TrunkRadius * 1.3f, d.TrunkRadius * 1.25f, sides, bark, foot, foot);

        if (s.Crown == CrownShape.Conical)
        {
            var bottom = d.Trunk;
            var tall = s.ReferenceHeight - bottom;
            for (var i = 0; i < 3; i++)
            {
                var from = bottom + tall * i * 0.27f;
                var radius = d.Radius * (1 - i * 0.24f);
                m.Stem(new Vector3(0, from, 0), new Vector3(0, i == 2 ? s.ReferenceHeight : from + tall * 0.46f, 0), radius, 0, near ? 9 : 5,
                    leaf * (0.85f + i * 0.12f), new(0.35f + i * 0.25f, 1), new(0.5f + i * 0.25f, 1));
                // the underside of a tier, so it is not hollow from below
                m.Underside(new Vector3(0, from, 0), radius, 0.3f, near ? 9 : 5, leaf * 0.6f, new(0.35f, 1));
            }
            return m.Build(_material, d.Trunk);
        }

        var spread = new Vector3(d.Radius, d.Vertical, d.Radius);
        m.Lump(centre, spread, near, s.Crown == CrownShape.Columnar ? 0.14f : 0.2f, leaf, 1);
        // a second lobe gives the round crowns a less perfect outline
        if (s.Crown != CrownShape.Columnar)
        {
            var lobe = d.Radius * 0.62f;
            m.Lump(new Vector3(d.Radius * 0.5f, d.Centre + d.Vertical * (s.Crown == CrownShape.Weeping ? -0.25f : 0.3f), d.Radius * 0.25f),
                new Vector3(lobe, lobe * 0.85f, lobe), false, 0.2f, leaf * 1.06f, 1);
        }
        if (s.Crown == CrownShape.Spreading && near)
        {
            m.Lump(new Vector3(-d.Radius * 0.55f, d.Centre - d.Vertical * 0.15f, -d.Radius * 0.3f),
                new Vector3(d.Radius * 0.55f, d.Vertical * 0.55f, d.Radius * 0.55f), false, 0.25f, leaf * 0.95f, 1);
            foreach (var turn in (ReadOnlySpan<float>)[0.4f, 2.5f, 4.6f])
                m.Stem(new Vector3(0, d.Trunk * 0.85f, 0), new Vector3(MathF.Cos(turn) * d.Radius * 0.6f, d.Centre, MathF.Sin(turn) * d.Radius * 0.6f),
                    d.TrunkRadius * 0.6f, 0.05f, 4, bark, new(0.15f, 0), new(0.8f, 0));
        }
        if (s.Crown == CrownShape.Weeping)
        {
            // hanging strands round the crown: broad and short, or from above they read as loose sticks under a floating crown
            var strands = near ? 34 : 9;
            for (var i = 0; i < strands; i++)
            {
                var turn = i * MathF.Tau / strands;
                var out_ = d.Radius * (0.82f + 0.22f * (i % 3) / 2f);
                var side = new Vector3(-MathF.Sin(turn), 0, MathF.Cos(turn)) * (near ? 0.55f : 1.3f);
                var from = new Vector3(MathF.Cos(turn) * out_ * 0.8f, d.Centre + d.Vertical * 0.2f, MathF.Sin(turn) * out_ * 0.8f);
                var to = new Vector3(MathF.Cos(turn) * out_, MathF.Max(1.2f, d.Centre - d.Vertical * 0.9f + (i % 4) * 0.35f), MathF.Sin(turn) * out_);
                var shade = leaf * (0.88f + 0.08f * (i % 3));
                Vector2 high = new(1, 1), low = new(1.7f, 1);
                // a curtain with a ragged hem, not a row of points: those looked like icicles
                Vector3 left = to - side * 0.7f, right = to + side * 0.7f + new Vector3(0, i % 2 == 0 ? 0.3f : -0.2f, 0), outer = centre + (to - centre) * 3;
                m.Triangle(from - side, from + side, right, shade, high, high, low, centre);
                m.Triangle(from - side, right, left, shade, high, low, low, centre);
                m.Triangle(from + side, from - side, right, shade, high, high, low, outer);
                m.Triangle(from - side, left, right, shade, high, low, low, outer);
            }
        }
        return m.Build(_material, d.Trunk);
    }
}
