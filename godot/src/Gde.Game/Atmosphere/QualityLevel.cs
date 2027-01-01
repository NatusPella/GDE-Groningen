using Godot;

namespace Gde.Game.Atmosphere;

public enum QualityName { Laag, Middel, Hoog, Ultra }

/// <summary>What a graphics level sets (after game/js/qualityladder.js). A setting of this device, never shared.</summary>
public sealed record QualityLevel(
    bool Shadows, float ShadowDistance, int ShadowAtlas, DirectionalLight3D.ShadowMode Splits, RenderingServer.ShadowQuality ShadowFilter,
    bool Bloom, bool Clouds, bool SurfaceDetail, bool Ssao, bool Ssil, bool Ssr, bool Vignette,
    float Resolution,
    int RainDrops, int LampLights, float Puddles, int HeadLights)
{
    /// <summary>Grass and shrubs round the player (game/js/grass.js QUALITY): none on the lowest level.</summary>
    public float GrassDensity { get; init; }
    public float GrassMost { get; init; }
    public float GrassRadius { get; init; }
    public float ShrubRadius { get; init; }
    /// <summary>Where the parts of the sun's shadow end, as shares of <see cref="ShadowDistance"/>: a nearer end is a sharper shadow there.
    /// The first one close by, so contact shadows of people and kerbs stay crisp.</summary>
    public (float First, float Second, float Third) ShadowSplits { get; init; } = (0.06f, 0.16f, 0.42f);
    /// <summary>Soft GPUParticles3D for dust, smoke and spray instead of the plain quads.</summary>
    public bool GpuParticles { get; init; }
    /// <summary>Ray steps through the volumetric clouds; 0 keeps the flat ones.</summary>
    public int CloudSteps { get; init; }
    /// <summary>The air above a hot road ripples.</summary>
    public bool HeatHaze { get; init; }
    /// <summary>A second layer of thin clouds, and light along the edges of the clouds.</summary>
    public bool RichSky { get; init; }
    /// <summary>Fluff and petals on the wind at most (SummerDrift).</summary>
    public int Motes { get; init; }
    /// <summary>Morning mist as volumetric fog; the size of its grid, 0 without.</summary>
    public int MistGrid { get; init; }
    /// <summary>A reflection probe for windows and car paint.</summary>
    public bool Probe { get; init; }

    public static QualityLevel Of(QualityName name) => name switch
    {
        QualityName.Laag => new(false, 0, 1024, DirectionalLight3D.ShadowMode.Orthogonal, RenderingServer.ShadowQuality.Hard,
            false, false, false, false, false, false, false,
            0.75f, 1800, 0, 1, 0),
        QualityName.Middel => new(true, 140, 2048, DirectionalLight3D.ShadowMode.Parallel2Splits, RenderingServer.ShadowQuality.SoftLow,
            true, true, true, false, false, true, true,
            1, 3000, 8, 1, 3) { GrassDensity = 0.45f, GrassMost = 2.5f, GrassRadius = 34, ShrubRadius = 50, GpuParticles = true, MistGrid = 48, Motes = 60 },
        QualityName.Hoog => new(true, 250, 8192, DirectionalLight3D.ShadowMode.Parallel4Splits, RenderingServer.ShadowQuality.SoftMedium,
            true, true, true, true, false, true, true,
            1, 4000, 16, 1, 6) { GrassDensity = 1, GrassMost = 6, GrassRadius = 52, ShrubRadius = 70, GpuParticles = true, MistGrid = 64, Probe = true, RichSky = true, Motes = 130, CloudSteps = 18, HeatHaze = true },
        _ => new(true, 400, 8192, DirectionalLight3D.ShadowMode.Parallel4Splits, RenderingServer.ShadowQuality.SoftHigh,
            true, true, true, true, true, true, true,
            1, 6000, 32, 1, 10) { GrassDensity = 1, GrassMost = 6, GrassRadius = 52, ShrubRadius = 70, GpuParticles = true, MistGrid = 96, Probe = true, RichSky = true, Motes = 200, CloudSteps = 34, HeatHaze = true, ShadowSplits = (0.04f, 0.12f, 0.35f) },
    };

    /// <summary>The level to start with on this machine; the choice in the settings wins.</summary>
    public static QualityName Recommended() => Device.Phone || OS.HasFeature("mobile") ? QualityName.Laag : RenderingServer.GetVideoAdapterType() switch
    {
        RenderingDevice.DeviceType.DiscreteGpu => Gde.Settings.WeakGpu.Is(RenderingServer.GetVideoAdapterName()) ? QualityName.Laag : QualityName.Hoog,
        RenderingDevice.DeviceType.Cpu or RenderingDevice.DeviceType.VirtualGpu => QualityName.Laag,
        _ => QualityName.Middel,
    };
}
