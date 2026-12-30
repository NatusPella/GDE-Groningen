using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// Fluff, seeds and the odd petal drifting on the wind of a summer day, round the camera. Only picture: everyone
/// has their own. Not at night, in the rain or indoors.
/// </summary>
public sealed partial class SummerDrift : GpuParticles3D
{
    private readonly ParticleProcessMaterial _process = new()
    {
        EmissionShape = ParticleProcessMaterial.EmissionShapeEnum.Box, EmissionBoxExtents = new Vector3(16, 2.5f, 16),
        Direction = Vector3.Up, Spread = 180, InitialVelocityMin = 0.05f, InitialVelocityMax = 0.45f,
        ScaleMin = 0.5f, ScaleMax = 1.2f, DampingMin = 0.3f, DampingMax = 0.6f,
    };

    private int _count;

    public override void _Ready()
    {
        var colours = new Gradient { InterpolationMode = Gradient.InterpolationModeEnum.Constant };
        colours.Offsets = [0, 0.6f, 0.85f];
        // no white: a white dot in the air reads as snow, or as dirt on the lens
        colours.Colors = [new Color(0.8f, 0.68f, 0.34f, 0.75f), new Color(0.52f, 0.62f, 0.24f, 0.8f), new Color(0.9f, 0.5f, 0.55f, 0.8f)];
        _process.ColorInitialRamp = new GradientTexture1D { Gradient = colours, Width = 64 };
        var fade = new Gradient();
        fade.Offsets = [0, 0.15f, 0.8f, 1];
        fade.Colors = [new Color(1, 1, 1, 0), Colors.White, Colors.White, new Color(1, 1, 1, 0)];
        _process.ColorRamp = new GradientTexture1D { Gradient = fade };
        ProcessMaterial = _process;
        var round = new Gradient();
        round.Offsets = [0, 0.55f, 1];
        round.Colors = [Colors.White, Colors.White, new Color(1, 1, 1, 0)];
        DrawPass1 = new QuadMesh
        {
            Size = new Vector2(0.035f, 0.025f),
            Material = new StandardMaterial3D
            {
                ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
                BillboardMode = BaseMaterial3D.BillboardModeEnum.Particles, VertexColorUseAsAlbedo = true,
                // close to the eye one seed would be a big pale orb
                DistanceFadeMode = BaseMaterial3D.DistanceFadeModeEnum.PixelAlpha, DistanceFadeMinDistance = 2.5f, DistanceFadeMaxDistance = 6,
                AlbedoTexture = new GradientTexture2D
                {
                    Gradient = round, Width = 16, Height = 16, Fill = GradientTexture2D.FillEnum.Radial,
                    FillFrom = new Vector2(0.5f, 0.5f), FillTo = new Vector2(1, 0.5f),
                },
            },
        };
        Lifetime = 9;
        Preprocess = 6;
        CastShadow = ShadowCastingSetting.Off;
        VisibilityAabb = new Aabb(new Vector3(-40, -15, -40), new Vector3(80, 30, 80));
        Emitting = false;
        Visible = false;
    }

    /// <param name="count">As many as the graphics level allows; none on the lowest.</param>
    /// <param name="share">0 to 1: how much of them this moment has.</param>
    public void Update(int count, float share, Vector3 camera, Vector3 forward, Vector2 wind)
    {
        var on = count > 0 && share > 0.05f;
        if (on && count != _count) Amount = _count = count;
        if (Visible != on) (Visible, Emitting) = (on, on);
        if (!on) return;
        AmountRatio = Math.Min(1, share);
        // mostly in front of the eyes, where they are seen
        Position = camera + new Vector3(forward.X, 0, forward.Z) * 9;
        _process.Gravity = new Vector3(wind.X * 2.4f, -0.04f, wind.Y * 2.4f);
    }

    /// <summary>How much drifts at this hour: nothing at night or in rain, more on a breezy day.</summary>
    public static float Share(double night, double rain, double wind) =>
        (float)(Math.Clamp(1 - night * 1.6, 0, 1) * Math.Clamp(1 - rain * 8, 0, 1) * (0.5 + 0.8 * Math.Clamp(wind, 0, 1)));
}
