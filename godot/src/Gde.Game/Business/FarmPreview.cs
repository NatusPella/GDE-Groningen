using Godot;

namespace Gde.Game.Business;

/// <summary>
/// A small still of a thing on the farm screens (farmpics.js): the five implements, the animals and a patch of each crop,
/// built from simple shapes and drawn once.
/// </summary>
public sealed partial class FarmPreview : SubViewportContainer
{
    private readonly string _key;

    public FarmPreview(string key)
    {
        _key = key;
        CustomMinimumSize = new Vector2(176, 110);
        Stretch = true;
        MouseFilter = MouseFilterEnum.Ignore;
    }

    public override void _Ready()
    {
        var port = new SubViewport { Size = new Vector2I(176, 110), OwnWorld3D = true, TransparentBg = true, RenderTargetUpdateMode = SubViewport.UpdateMode.Once };
        AddChild(port);
        port.AddChild(new Camera3D { Position = new Vector3(3.2f, 2.6f, 3.6f), Basis = Basis.LookingAt(new Vector3(-3.2f, -2.2f, -3.6f)), Fov = 38 });
        port.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.9f, 0.6f, 0) });
        Build(port);
    }

    private void Build(Node port)
    {
        void Box(float w, float h, float d, float x, float y, float z, string colour) => port.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(w, h, d) }, Position = new Vector3(x, y, z),
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(colour) },
        });
        void Legs(float x, float z, float height, string colour)
        {
            foreach (var sx in (ReadOnlySpan<float>)[-1, 1])
                foreach (var sz in (ReadOnlySpan<float>)[-1, 1]) Box(0.12f, height, 0.12f, sx * x, height / 2, sz * z, colour);
        }
        switch (_key)
        {
            case "ploeg":
                Box(2.6f, 0.14f, 0.14f, 0, 0.7f, 0, "c43d2b");
                for (var i = 0; i < 4; i++) Box(0.12f, 0.6f, 0.45f, -1.1f + i * 0.7f, 0.34f, i * 0.12f - 0.2f, "8a9096");
                break;
            case "zaaimachine":
                Box(1.9f, 0.55f, 0.8f, 0, 0.9f, 0, "2f7d4f");
                for (var i = 0; i < 6; i++) Box(0.07f, 0.6f, 0.07f, -0.8f + i * 0.32f, 0.35f, 0.2f, "4a4f55");
                break;
            case "rooier":
                Box(1.8f, 0.7f, 1.1f, 0, 0.8f, 0, "e0a92b");
                Box(1.9f, 0.25f, 0.3f, 0, 0.25f, 0.7f, "8a9096");
                Box(0.3f, 0.5f, 0.5f, -1.0f, 0.3f, -0.4f, "2b2f36");
                Box(0.3f, 0.5f, 0.5f, 1.0f, 0.3f, -0.4f, "2b2f36");
                break;
            case "cultivator":
                Box(2.2f, 0.12f, 0.9f, 0, 0.65f, 0, "2f6fa8");
                for (var i = 0; i < 10; i++) Box(0.07f, 0.55f, 0.07f, -1 + i % 5 * 0.5f, 0.35f, i < 5 ? -0.3f : 0.3f, "8a9096");
                break;
            case "spuit":
                Box(0.9f, 0.7f, 0.8f, 0, 0.95f, 0, "f2ead8");
                Box(3.0f, 0.08f, 0.08f, 0, 0.55f, 0.45f, "c43d2b");
                for (var i = 0; i < 9; i++) Box(0.04f, 0.14f, 0.04f, -1.4f + i * 0.35f, 0.45f, 0.45f, "4a4f55");
                break;
            case "melkvee":
                Legs(0.55f, 0.22f, 0.55f, "2b2f36");
                Box(1.5f, 0.75f, 0.65f, 0, 0.92f, 0, "f2ead8");
                Box(0.5f, 0.35f, 0.66f, -0.2f, 1.0f, 0, "2b2f36");
                Box(0.45f, 0.45f, 0.4f, 0.9f, 1.25f, 0, "f2ead8");
                break;
            case "schapen":
                Legs(0.35f, 0.18f, 0.4f, "2b2f36");
                Box(1.1f, 0.65f, 0.65f, 0, 0.7f, 0, "e8e2d4");
                Box(0.32f, 0.32f, 0.28f, 0.68f, 0.95f, 0, "3a3530");
                break;
            case "kippen":
                for (var i = 0; i < 3; i++)
                {
                    var x = -0.8f + i * 0.8f;
                    Box(0.45f, 0.35f, 0.3f, x, 0.38f, i == 1 ? 0.3f : -0.2f, i == 1 ? "a5672f" : "f2ead8");
                    Box(0.2f, 0.22f, 0.2f, x + 0.25f, 0.65f, i == 1 ? 0.3f : -0.2f, i == 1 ? "a5672f" : "f2ead8");
                    Box(0.1f, 0.08f, 0.04f, x + 0.25f, 0.8f, i == 1 ? 0.3f : -0.2f, "c43d2b");
                }
                break;
            default:
                Box(3f, 0.12f, 2.2f, 0, 0, 0, "6a4a2c");
                var (leaf, height) = _key switch
                {
                    "aardappelen" => ("4f8a3a", 0.3f), "bieten" => ("3f7a46", 0.35f), "graan" => ("d9b44a", 0.6f),
                    "gras" => ("6fae4a", 0.2f), "uien" => ("8fae6a", 0.4f), _ => ("4f8a3a", 0.9f),
                };
                for (var i = 0; i < 5; i++)
                    for (var j = 0; j < 4; j++) Box(0.3f, height, 0.3f, -1.2f + i * 0.6f, height / 2, -0.8f + j * 0.54f, _key == "fruit" && (i + j) % 3 == 0 ? "c43d2b" : leaf);
                break;
        }
    }
}
