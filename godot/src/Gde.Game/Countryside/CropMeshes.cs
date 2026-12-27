using Gde.Countryside;
using Gde.Game.Nature;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>
/// One plant per crop and growth stage (game/js/farmcrops3d.js): fruit tree, rape, maize, potato, beet and onion, grain
/// and grass, each as seedling, growing, nearly ripe and ripe, plus stubble and a ploughed ridge. Also how close they stand.
/// </summary>
public static class CropMeshes
{
    public const int StubbleStage = 4, PloughedStage = 5;
    private static Material? _material;

    /// <summary>Metres across the rows and along them, and the size of a plant (farmcrops3d.js LAYOUT).</summary>
    public static (float Across, float Along, float Size) Layout(string crop, int stage) => stage == PloughedStage ? (1.4f, 4f, 1f) : crop switch
    {
        "aardappelen" => (1.3f, 1.8f, 1.35f),
        "bieten" or "uien" => (1.3f, 1.8f, 1.3f),
        "graan" => (1.4f, 1.6f, 1.15f),
        "fruit" => (2.6f, 3.2f, 1.15f),
        "koolzaad" => (1.4f, 1.4f, 1.1f),
        "mais" => (1.8f, 1.2f, 1.15f),
        _ => (1.4f, 1.6f, 1.2f),
    };

    public static Mesh Create(string crop, int stage)
    {
        if (_material is null)
        {
            var shader = new ShaderMaterial { Shader = GD.Load<Shader>("res://Nature/green.gdshader") };
            shader.SetShaderParameter("fade_from", 1000f);
            shader.SetShaderParameter("fade_to", 1001f);
            _material = shader;
        }
        var m = new PlantMesh();
        Build(m, crop, stage);
        return m.Build(_material);
    }

    private static Color Mix(int a, int b, float t) => PlantMesh.Rgb(a).Lerp(PlantMesh.Rgb(b), t);

    private static void Cone(PlantMesh m, Vector3 foot, Vector3 top, float radius, int sides, Color color) =>
        m.Stem(foot, top, radius, 0, sides, color, new(Math.Min(1, foot.Y), 0), new(Math.Min(1, top.Y), 0));

    private static void Ball(PlantMesh m, Vector3 at, Vector3 radius, Color color) => m.Lump(at, radius, false, 0.1f, color, at.Y * 0.2f, 0);

    private static Vector3 Around(int i, float distance, float y) => new(MathF.Cos(i * 1.256f) * distance, y, MathF.Sin(i * 1.256f) * distance);

    private static void Build(PlantMesh m, string crop, int stage)
    {
        if (stage == PloughedStage)
        {
            // a low ridge of earth along the row
            var earth = PlantMesh.Rgb(0x5a4330);
            Vector2 still = Vector2.Zero;
            foreach (var side in (ReadOnlySpan<float>)[-0.17f, 0.17f])
            {
                Vector3 a = new(-1.95f, 0, side), b = new(1.95f, 0, side), c = new(1.95f, 0.16f, 0), d = new(-1.95f, 0.16f, 0);
                m.Triangle(a, b, c, earth, still, still, still, Vector3.Zero);
                m.Triangle(a, c, d, earth, still, still, still, Vector3.Zero);
            }
            return;
        }
        if (stage == StubbleStage)
        {
            for (var i = 0; i < 4; i++) Cone(m, Around(i, 0.12f, 0), Around(i, 0.14f, 0.14f), 0.035f, 3, PlantMesh.Rgb(0xc9b062));
            return;
        }

        var t = stage / 3f;
        var (young, ripe) = crop switch
        {
            "aardappelen" => (0x5fa043, 0x8fb04a),
            "bieten" => (0x4a9a3c, 0x3d8a34),
            "graan" => (0x8fb04a, 0xd9b84a),
            "mais" => (0x6aa24c, 0xb8a848),
            "uien" => (0x6aa24c, 0xc9a24f),
            "koolzaad" => (0x6aa24c, 0xd9c92a),
            "fruit" => (0x6aa24c, 0x4f8a34),
            _ => (0x5fb04a, 0x7fc24f),
        };
        var leaf = Mix(young, ripe, t);
        switch (crop)
        {
            case "fruit":
            {
                var high = new[] { 0.3f, 0.7f, 1.1f, 1.3f }[stage] * 1.5f;
                m.Stem(Vector3.Zero, new Vector3(0, high * 0.55f, 0), 0.05f + 0.02f * stage, 0.035f + 0.015f * stage, 5, PlantMesh.Rgb(0x6b4a2b), Vector2.Zero, Vector2.Zero);
                var crown = stage == 0 ? 0.14f : 0.2f + 0.1f * stage;
                m.Lump(new Vector3(0, high * 0.8f, 0), new Vector3(crown, crown * 0.85f, crown), stage == 3, 0.2f, leaf, 0.2f, 0);
                for (var i = 0; stage >= 2 && i < (stage == 3 ? 5 : 3); i++)
                    Ball(m, Around(i, crown * 0.9f, high * (0.7f + 0.05f * (i % 2))), Vector3.One * 0.045f, PlantMesh.Rgb(stage == 3 ? 0xc8503a : 0x9bb04a));
                break;
            }
            case "koolzaad":
            {
                // strong stems with side shoots; green to brown pods in summer
                var high = new[] { 0.14f, 0.45f, 0.95f, 1.15f }[stage];
                var pod = stage == 3 ? PlantMesh.Rgb(0xb89a4a) : stage == 2 ? PlantMesh.Rgb(0xa4a84a) : leaf;
                Cone(m, Vector3.Zero, new Vector3(0, high, 0), 0.035f, 4, leaf);
                for (var i = 0; stage >= 1 && i < (stage == 1 ? 3 : 5); i++)
                    Cone(m, Around(i, 0.04f, high * 0.35f), Around(i, 0.04f + high * 0.3f, high * 0.82f), 0.03f, 3, stage == 1 ? leaf : pod);
                if (stage >= 2) Ball(m, new Vector3(0, high * 0.92f, 0), new Vector3(0.11f, 0.09f, 0.11f), pod);
                break;
            }
            case "mais":
            {
                var high = new[] { 0.2f, 0.8f, 1.55f, 1.95f }[stage];
                Cone(m, Vector3.Zero, new Vector3(0, high, 0), 0.03f, 4, stage == 3 ? PlantMesh.Rgb(0xa8b04a) : leaf);
                var blades = stage == 0 ? 2 : 4;
                for (var i = 0; i < blades; i++)
                {
                    var y = high * (0.35f + 0.1f * (i % 2));
                    var turn = i * MathF.Tau / blades;
                    var away = new Vector3(MathF.Cos(turn), 0, MathF.Sin(turn));
                    var side = new Vector3(-away.Z, 0, away.X) * 0.07f;
                    Vector3 from = away * 0.02f + Vector3.Up * y, to = away * high * 0.3f + Vector3.Up * (y + high * 0.2f);
                    m.Triangle(from - side, to, from + side, leaf, new(0.3f, 0), new(1, 0), new(0.3f, 0));
                }
                if (stage == 3) Cone(m, new Vector3(0.05f, high * 0.5f, 0), new Vector3(0.12f, high * 0.5f + 0.3f, 0), 0.05f, 4, PlantMesh.Rgb(0xe3c25a));
                break;
            }
            case "aardappelen":
            {
                var high = new[] { 0.12f, 0.26f, 0.38f, 0.34f }[stage];
                var foliage = stage >= 2 ? Mix(0x6aa043, 0xb7b04a, stage == 3 ? 1 : 0.4f) : leaf;
                for (var i = 0; i < (stage == 0 ? 2 : 3); i++)
                    Ball(m, Around(i * 2, high * 0.45f, high * 0.5f), new Vector3(high * 0.55f, high * 0.42f, high * 0.55f), foliage);
                if (stage == 3) Ball(m, new Vector3(0.12f, 0.05f, 0.06f), new Vector3(0.13f, 0.08f, 0.1f), PlantMesh.Rgb(0xb58a52));
                break;
            }
            case "bieten" or "uien":
            {
                var high = new[] { 0.1f, 0.24f, 0.36f, 0.42f }[stage];
                for (var i = 0; i < (stage == 0 ? 3 : 5); i++) Cone(m, Around(i, 0.07f, 0.04f), Around(i, 0.07f + high * 0.35f, high), 0.07f + 0.03f * stage * 0.5f, 4, leaf);
                // the root or bulb comes above the ground as it grows
                var bulb = 0.06f + 0.045f * stage;
                if (stage >= 1) Ball(m, new Vector3(0, 0.02f + 0.03f * stage, 0), new Vector3(bulb, bulb * 0.9f, bulb), PlantMesh.Rgb(crop == "uien" ? 0xc9a24f : 0xb8587a));
                break;
            }
            default:
            {
                var grass = crop != "graan";
                var high = grass ? new[] { 0.1f, 0.2f, 0.3f, 0.38f }[stage] : new[] { 0.14f, 0.4f, 0.75f, 0.95f }[stage];
                var stalk = grass ? leaf : stage == 3 ? PlantMesh.Rgb(0xd9b84a) : stage == 2 ? Mix(0x8fb04a, 0xd2bd52, 0.5f) : leaf;
                for (var i = 0; i < (stage == 0 ? 3 : 5); i++)
                {
                    var foot = Around(i, 0.1f, 0);
                    var top = Around(i, 0.1f + high * 0.18f, high);
                    Cone(m, foot, top, grass ? 0.045f : 0.03f, 3, stalk);
                    if (!grass && stage >= 2) Cone(m, top * new Vector3(1, 0.92f, 1), top + Vector3.Up * (stage == 3 ? 0.14f : 0.08f), 0.04f, 3, PlantMesh.Rgb(stage == 3 ? 0xe6c75a : 0xa6bb52));
                }
                break;
            }
        }
    }
}
