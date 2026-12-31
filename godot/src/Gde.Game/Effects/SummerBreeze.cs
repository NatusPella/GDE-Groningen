using Gde.Game.Atmosphere;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// Summer on the wind: a few leaves, petals and bits of fluff round the player. Only picture, each screen its own.
/// None on the lowest graphics level or a phone, none indoors or in rain.
/// </summary>
public partial class SummerBreeze : Node3D
{
    private const float Lifetime = 11;
    private GpuParticles3D? _leaves;
    private ShaderMaterial? _process;
    private int _amount = -1;

    public static int AmountFor(QualityName quality, bool phone) => phone ? 0 : quality switch
    {
        QualityName.Laag => 0,
        QualityName.Middel => 40,
        QualityName.Hoog => 90,
        _ => 140,
    };

    /// <param name="focus">The player, in the space of the picture; its y is the ground.</param>
    public void Update(QualityName quality, Vector3 focus, bool calm)
    {
        var amount = calm ? 0 : AmountFor(quality, Device.Phone || OS.HasFeature("mobile"));
        if (amount != _amount) Build(_amount = amount);
        if (_leaves is null) return;
        _leaves.Position = focus + Vector3.Up * 3.5f;
        _process!.SetShaderParameter("ground_y", focus.Y);
    }

    private void Build(int amount)
    {
        _leaves?.QueueFree();
        _leaves = null;
        if (amount <= 0) return;
        _process = new ShaderMaterial { Shader = GD.Load<Shader>("res://Effects/breeze.gdshader") };
        AddChild(_leaves = new GpuParticles3D
        {
            Amount = amount, Lifetime = Lifetime, Preprocess = 7, LocalCoords = false, Interpolate = false,
            ProcessMaterial = _process, DrawPass1 = Leaf(), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            VisibilityAabb = new Aabb(new Vector3(-60, -15, -60), new Vector3(120, 30, 120)),
        });
    }

    // two folded triangles, about the size of a child's palm
    private static ArrayMesh Leaf()
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        Vector3 tip = new(0, 0, -0.07f), stem = new(0, 0, 0.06f), left = new(-0.038f, 0.012f, 0), right = new(0.038f, 0.012f, 0);
        foreach (var v in new[] { tip, left, stem, tip, stem, right }) tool.AddVertex(v);
        tool.GenerateNormals();
        tool.SetMaterial(new StandardMaterial3D
        {
            VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
            // blended, not hashed: without temporal smoothing a hashed leaf close to the lens is a square of noise
            Transparency = BaseMaterial3D.TransparencyEnum.Alpha, Roughness = 0.8f,
            // and none right in front of the camera
            DistanceFadeMode = BaseMaterial3D.DistanceFadeModeEnum.PixelAlpha, DistanceFadeMinDistance = 1.5f, DistanceFadeMaxDistance = 3.5f,
            // a leaf lets the sun through
            BacklightEnabled = true, Backlight = new Color(0.35f, 0.35f, 0.2f),
        });
        return tool.Commit();
    }
}
