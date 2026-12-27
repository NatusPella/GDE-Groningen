using Godot;

namespace Gde.Game.Atmosphere;

public enum QualityName { Laag, Middel, Hoog, Ultra }

/// <summary>What a graphics level sets (after game/js/qualityladder.js). A setting of this device, never shared.</summary>
public sealed record QualityLevel(
    bool Shadows, float ShadowDistance, int ShadowAtlas, DirectionalLight3D.ShadowMode Splits,
    bool Bloom, bool Clouds, bool Ssao, bool Ssr, bool Vignette,
    Viewport.Msaa Msaa, Viewport.ScreenSpaceAAEnum ScreenAa, float Resolution,
    int RainDrops, int LampLights, float Puddles, int HeadLights)
{
    /// <summary>Grass and shrubs round the player (game/js/grass.js QUALITY): none on the lowest level.</summary>
    public float GrassDensity { get; init; }
    public float GrassMost { get; init; }
    public float GrassRadius { get; init; }
    public float ShrubRadius { get; init; }

    public static QualityLevel Of(QualityName name) => name switch
    {
        QualityName.Laag => new(false, 0, 1024, DirectionalLight3D.ShadowMode.Orthogonal, false, false, false, false, false,
            Viewport.Msaa.Disabled, Viewport.ScreenSpaceAAEnum.Fxaa, 0.75f, 1800, 0, 0, 0),
        QualityName.Middel => new(true, 140, 2048, DirectionalLight3D.ShadowMode.Parallel2Splits, true, true, false, false, true,
            Viewport.Msaa.Disabled, Viewport.ScreenSpaceAAEnum.Fxaa, 1, 3000, 8, 0.4f, 3) { GrassDensity = 0.45f, GrassMost = 2.5f, GrassRadius = 28, ShrubRadius = 50 },
        QualityName.Hoog => new(true, 250, 4096, DirectionalLight3D.ShadowMode.Parallel4Splits, true, true, false, true, true,
            Viewport.Msaa.Msaa2X, Viewport.ScreenSpaceAAEnum.Disabled, 1, 4000, 16, 0.55f, 6) { GrassDensity = 1, GrassMost = 6, GrassRadius = 40, ShrubRadius = 70 },
        _ => new(true, 400, 4096, DirectionalLight3D.ShadowMode.Parallel4Splits, true, true, true, true, true,
            Viewport.Msaa.Msaa4X, Viewport.ScreenSpaceAAEnum.Disabled, 1, 6000, 32, 0.55f, 10) { GrassDensity = 1, GrassMost = 6, GrassRadius = 40, ShrubRadius = 70 },
    };
}
