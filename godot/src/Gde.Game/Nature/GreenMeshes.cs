using Godot;

namespace Gde.Game.Nature;

/// <summary>Grass tuft, flower, shrub (game/js/grass.js) and reed with a plume (bermgroei3d.js), one mesh each.</summary>
public static class GreenMeshes
{
    private static Material? _reed;

    private static Material Material(float from = 1000, float to = 1001)
    {
        Atmosphere.AtmosphereDirector.RegisterShaderGlobals();
        var material = new ShaderMaterial { Shader = GD.Load<Shader>("res://Nature/green.gdshader") };
        material.SetShaderParameter("fade_from", from);
        material.SetShaderParameter("fade_to", to);
        material.SetShaderParameter("photo_share", 0.35f);
        return material;
    }

    private static Material Grass(float radius)
    {
        Atmosphere.AtmosphereDirector.RegisterShaderGlobals();
        var material = new ShaderMaterial { Shader = GD.Load<Shader>("res://Nature/grass.gdshader") };
        material.SetShaderParameter("thin_from", radius * 0.3f);
        material.SetShaderParameter("fade_to", radius);
        return material;
    }

    /// <summary>
    /// Unit sized: instances give width and height. Near the player soft blades that bend over (three triangles each);
    /// further off fewer and wider single ones, which looks the same from there.
    /// </summary>
    public static Mesh Tuft(float radius, bool near)
    {
        var m = new PlantMesh();
        const int count = 11;
        for (var i = 0; i < count; i++)
        {
            // spread by the golden angle, so no two tufts show the same star
            var a = i * 2.39996f;
            var r = 0.05f + (i * 0.618f % 1) * 0.42f;
            var foot = new Vector3(MathF.Cos(a) * r, 0, MathF.Sin(a) * r);
            var out_ = new Vector3(MathF.Cos(a + 0.5f), 0, MathF.Sin(a + 0.5f));
            var side = new Vector3(-out_.Z, 0, out_.X) * 0.055f;
            var height = 0.45f + 0.11f * ((i * 5) % 6);
            var lean = 0.22f + 0.1f * (i % 3);
            var tip = foot + out_ * lean + Vector3.Up * height;
            var white = Colors.White;
            // the single blade of the far mesh, as wide in area as the bent one
            var wide = side * 1.4f;
            if (!near)
            {
                m.Triangle(foot - wide, tip, foot + wide, white, new(0, 0), new(1, 0), new(0, 0));
                continue;
            }
            var mid = foot + out_ * lean * 0.3f + Vector3.Up * height * 0.7f;
            var half = side * 0.7f;
            // where the corners go when the blade straightens into the far one (grass.gdshader)
            var straight = foot + out_ * lean * 0.7f + Vector3.Up * height * 0.7f;
            Vector2 Flat(Vector3 v) => new(v.X, v.Z);
            var footLeft = (At: foot - side, Uv: new Vector2(0, 0), To: Flat(side - wide));
            var footRight = (At: foot + side, Uv: new Vector2(0, 0), To: Flat(wide - side));
            var midLeft = (At: mid - half, Uv: new Vector2(0.65f, 0), To: Flat(straight - wide * 0.3f - (mid - half)));
            var midRight = (At: mid + half, Uv: new Vector2(0.65f, 0), To: Flat(straight + wide * 0.3f - (mid + half)));
            var top = (At: tip, Uv: new Vector2(1, 0), To: Vector2.Zero);
            foreach (var (p, q, s) in new[] { (footLeft, midLeft, midRight), (footLeft, midRight, footRight), (midLeft, top, midRight) })
                m.Morphing(p.At, q.At, s.At, white, p.Uv, q.Uv, s.Uv, p.To, q.To, s.To);
        }
        return m.Build(Grass(radius));
    }

    public static Mesh Flower(float radius)
    {
        var m = new PlantMesh();
        var stem = new Color(0.29f, 0.44f, 0.2f);
        foreach (var (x, turn) in new[] { (0.05f, 0.3f), (-0.05f, 2.9f) })
        {
            var side = new Vector3(MathF.Cos(turn), 0, MathF.Sin(turn)) * 0.08f;
            m.Triangle(new Vector3(x, 0, 0) - side, new Vector3(x + 0.1f * MathF.Sin(turn), 0.5f, 0.1f), new Vector3(x, 0, 0) + side, stem, new(0, 0), new(1, 0), new(0, 0));
        }
        var head = new Vector3(0.06f, 1, 0.02f);
        m.Triangle(new Vector3(0.04f, 0, 0.02f), head, new Vector3(0.08f, 0, 0.02f), stem, new(0, 0), new(1, 0), new(0, 0));
        for (var i = 0; i < 6; i++)
        {
            float a = i * MathF.Tau / 6, b = (i + 1) * MathF.Tau / 6;
            m.Triangle(head + new Vector3(0, 0.03f, 0), head + new Vector3(MathF.Cos(a) * 0.2f, 0, MathF.Sin(a) * 0.2f),
                head + new Vector3(MathF.Cos(b) * 0.2f, 0, MathF.Sin(b) * 0.2f), Colors.White, new(1, 1), new(1, 1), new(1, 1));
        }
        return m.Build(Material(radius * 0.75f, radius));
    }

    public static Mesh Shrub(float radius)
    {
        var m = new PlantMesh();
        foreach (var (at, size) in new[] { (new Vector3(0, 0.36f, 0), 0.5f), (new Vector3(0.28f, 0.3f, 0.12f), 0.35f), (new Vector3(-0.2f, 0.52f, -0.1f), 0.31f) })
            m.Lump(at, new Vector3(size, size * 0.85f, size), false, 0.25f, Colors.White, 0.06f);
        return m.Build(Material(radius * 0.85f, radius));
    }

    /// <summary>Ten stalks up to about 1.3 m, three of them with a plume.</summary>
    public static Mesh Reed()
    {
        var m = new PlantMesh();
        var greens = new[] { new Color(0.45f, 0.56f, 0.24f), new Color(0.55f, 0.6f, 0.28f), new Color(0.66f, 0.62f, 0.34f) };
        for (var i = 0; i < 10; i++)
        {
            var a = i * 2.4f;
            var r = 0.05f + i * 0.035f;
            var foot = new Vector3(MathF.Cos(a) * r, 0, MathF.Sin(a) * r);
            var side = new Vector3(-MathF.Sin(a), 0, MathF.Cos(a)) * 0.035f;
            var tip = foot + new Vector3(MathF.Cos(a) * 0.22f, 0.7f + 0.12f * ((i * 3) % 6), MathF.Sin(a) * 0.22f);
            m.Triangle(foot - side, tip, foot + side, greens[i % 3], new(0, 0), new(1, 0), new(0, 0));
            if (i % 3 == 0) m.Lump(tip, new Vector3(0.035f, 0.13f, 0.035f), false, 0, new Color(0.56f, 0.42f, 0.26f), 1, 0);
        }
        return m.Build(_reed ??= Material());
    }
}
