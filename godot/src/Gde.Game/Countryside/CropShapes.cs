using Gde.Countryside;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>How a crop stands in the field: height in metres, colours and the grid of its plants.</summary>
internal readonly record struct CropLook(string Crop, float Height, Color Leaf, Color Top, float RowSpacing, float Step);

/// <summary>Low-poly plants, one mesh per crop and stage. Heights and shapes follow farmcrops3d.js of the JavaScript game.</summary>
internal static class CropShapes
{
    public static CropLook Look(string crop, CropStage stage)
    {
        var (young, ripe, tall, rows, step) = crop switch
        {
            "aardappelen" => (0x5a9a40, 0x8aa648, 0.65f, 1.4f, 0.6f),
            "bieten" => (0x4a9a3c, 0x3d8a34, 0.55f, 1.2f, 0.55f),
            "graan" => (0x84ac46, 0xd9b84a, 1.05f, 1.0f, 0.5f),
            "mais" => (0x5c9a40, 0x9aa844, 2.4f, 1.25f, 0.6f),
            "uien" => (0x6aa24c, 0xb6a24e, 0.45f, 1.0f, 0.45f),
            "koolzaad" => (0x6aa24c, 0xd9c92a, 1.25f, 1.2f, 0.6f),
            "fruit" => (0x4f8a3a, 0x5c8c38, 2.2f, 3.5f, 2.0f),
            _ => (0x6fa044, 0x88ac4c, 0.35f, 2.4f, 2.2f),
        };
        if (stage == CropStage.Ploughed) return new("aarde", 0.14f, Rgb(0x5a4330), Rgb(0x6e543c), rows, step);
        if (stage == CropStage.Stubble) return new("stoppel", 0.16f, Rgb(0xa8905a), Rgb(0xcfb872), rows, step);
        // the summer is well under way: even young maize stands to the knee and higher
        var height = tall * (stage == CropStage.Young ? 0.55f : stage == CropStage.Growing ? 0.8f : 1);
        var top = stage == CropStage.Ripe ? Rgb(ripe) : Rgb(young).Lightened(0.12f);
        return new(crop, height, Rgb(young), top, rows, step);
    }

    private static Color Rgb(int hex) => AnimalMeshes.Rgb(hex);

    private sealed class Soup
    {
        private readonly List<Vector3> _positions = [], _normals = [];
        private readonly List<Color> _colors = [];

        public void Triangle(Vector3 a, Vector3 b, Vector3 c, Color ca, Color cb, Color cc)
        {
            var normal = (b - a).Cross(c - a).Normalized();
            if (normal.Y < 0) normal = -normal;
            // leaning to the sky: a field is lit as one surface, not as single flakes
            normal = (normal + Vector3.Up).Normalized();
            _positions.Add(a);
            _positions.Add(b);
            _positions.Add(c);
            for (var i = 0; i < 3; i++) _normals.Add(normal);
            _colors.Add(ca);
            _colors.Add(cb);
            _colors.Add(cc);
        }

        /// <summary>A leaf or stalk from a foot to a tip.</summary>
        public void Blade(Vector3 foot, Vector3 tip, float width, Color low, Color high)
        {
            var side = (tip - foot).Cross(Vector3.Up);
            side = side.LengthSquared() < 1e-4f ? Vector3.Right : side.Normalized();
            Triangle(foot - side * width / 2, foot + side * width / 2, tip, low, low, high);
        }

        /// <summary>A small diamond: an ear, a flower head, a clump of leaves.</summary>
        public void Lump(Vector3 at, float radius, float height, Color low, Color high)
        {
            Vector3 top = at + Vector3.Up * height / 2, bottom = at - Vector3.Up * height / 2;
            for (var k = 0; k < 4; k++)
            {
                Vector3 a = at + Around(k / 4f) * radius, b = at + Around((k + 1) / 4f) * radius;
                Triangle(a, b, top, low, low, high);
                Triangle(b, a, bottom, low, low, low);
            }
        }

        public ArrayMesh Build(Material material)
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = _positions.ToArray();
            arrays[(int)Mesh.ArrayType.Normal] = _normals.ToArray();
            arrays[(int)Mesh.ArrayType.Color] = _colors.ToArray();
            arrays[(int)Mesh.ArrayType.TexUV] = new Vector2[_positions.Count];
            var mesh = new ArrayMesh();
            mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, material);
            return mesh;
        }
    }

    private static Vector3 Around(float turn) => new(MathF.Cos(turn * MathF.Tau), 0, MathF.Sin(turn * MathF.Tau));

    public static ArrayMesh Plant(CropLook look, Material material)
    {
        var soup = new Soup();
        var h = look.Height;
        Color leaf = look.Leaf, top = look.Top, foot = leaf.Darkened(0.35f);
        switch (look.Crop)
        {
            case "mais":
                soup.Blade(Vector3.Zero, new(0, h, 0), 0.1f, foot, top);
                soup.Blade(Vector3.Zero, new(0.02f, h * 0.95f, 0.05f), 0.08f, foot, top);
                for (var i = 0; i < 6; i++)
                {
                    var out_ = Around(i * 0.382f);
                    var at = new Vector3(0, h * (0.15f + 0.11f * i), 0);
                    soup.Blade(at, at + out_ * 0.45f + Vector3.Up * h * 0.16f, 0.16f, leaf.Darkened(0.1f), leaf.Lerp(top, 0.5f));
                }
                if (h > 2) soup.Lump(new(0.08f, h * 0.55f, 0), 0.06f, 0.32f, Rgb(0xd8b84e), Rgb(0xe8cc66));
                break;
            case "graan":
                for (var i = 0; i < 9; i++)
                {
                    var out_ = Around(i * 0.618f) * (0.07f + 0.035f * i);
                    var tip = out_ * 1.25f + Vector3.Up * h * (0.85f + 0.03f * (i % 5));
                    soup.Blade(out_, tip, 0.07f, foot.Lerp(top, 0.3f), top);
                    soup.Blade(tip - Vector3.Up * 0.04f, tip + Vector3.Up * 0.16f, 0.07f, top, top.Lightened(0.15f));
                }
                break;
            case "koolzaad":
                for (var i = 0; i < 5; i++)
                {
                    var tip = Around(i * 0.618f) * 0.22f + Vector3.Up * h * (0.8f + 0.05f * i);
                    soup.Blade(Vector3.Zero, tip, 0.08f, foot, leaf);
                    soup.Lump(tip, 0.14f, 0.16f, top.Darkened(0.15f), top);
                }
                break;
            case "aardappelen":
                for (var i = 0; i < 3; i++)
                {
                    var at = Around(i / 3f) * h * 0.3f + Vector3.Up * h * 0.45f;
                    soup.Lump(at, h * 0.6f, h * 0.95f, leaf.Darkened(0.15f), top);
                }
                break;
            case "fruit":
                soup.Blade(Vector3.Zero, new(0, h * 0.6f, 0), 0.16f, Rgb(0x5a4028), Rgb(0x6b4a2b));
                soup.Blade(Vector3.Zero, new(0.01f, h * 0.6f, 0.08f), 0.16f, Rgb(0x5a4028), Rgb(0x6b4a2b));
                soup.Lump(new(0, h * 0.66f, 0), 0.75f, h * 0.7f, leaf.Darkened(0.2f), leaf.Lightened(0.1f));
                for (var i = 0; i < 6; i++) soup.Lump(Around(i * 0.618f) * 0.6f + Vector3.Up * h * (0.56f + 0.04f * i), 0.07f, 0.12f, Rgb(0xc8503a), Rgb(0xd8604a));
                break;
            case "stoppel":
                for (var i = 0; i < 4; i++) soup.Blade(Around(i / 4f) * 0.12f, Around(i / 4f) * 0.15f + Vector3.Up * h, 0.05f, leaf, top);
                break;
            case "aarde":
                soup.Lump(new(0, 0.03f, 0), 0.2f, h, leaf, top);
                break;
            default:
                // beet, onion and grass: a fan of leaves
                for (var i = 0; i < 7; i++)
                {
                    var out_ = Around(i * 0.618f);
                    var tip = out_ * h * (look.Crop == "uien" ? 0.25f : 0.55f) + Vector3.Up * h * (0.7f + 0.05f * i);
                    soup.Blade(out_ * 0.04f, tip, look.Crop == "bieten" ? 0.24f : 0.06f, leaf.Darkened(0.2f), top);
                }
                break;
        }
        return soup.Build(material);
    }
}
