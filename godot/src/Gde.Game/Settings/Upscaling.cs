namespace Gde.Settings;

/// <summary>What actually brings the picture to the size of the screen. The names go into reports and statistics.</summary>
public enum UpscaleMethod { Bilinear, Fsr1, Fsr2, MetalFxSpatial, MetalFxTemporal }

/// <summary>What this machine and this renderer can do.</summary>
/// <param name="Rich">The full desktop renderer on a flat screen; OpenGL, a phone and VR only stretch the picture.</param>
public readonly record struct UpscaleMachine(bool Rich, bool MetalFxSpatial, bool MetalFxTemporal);

/// <summary>
/// "Opschalen": which technique goes with a choice and how small the world is drawn now. "Snel" works on one picture,
/// "Scherp" on several; each takes the system's own technique where there is one. "Automatisch" does nothing at full
/// resolution and takes over once the world is drawn smaller, by the player's level or by "Zelf bijstellen". It only
/// takes the one-picture kind: over several pictures moving cars got ragged edges and leftovers, and the overhead
/// wires smeared, compared at full size at 70% (2027-01-01).
/// </summary>
public sealed class Upscaling
{
    /// <summary>From this scale down there is something to upscale.</summary>
    public const double Full = 0.999;

    public UpscaleMethod Method { get; private set; }

    public static bool Temporal(UpscaleMethod method) => method is UpscaleMethod.Fsr2 or UpscaleMethod.MetalFxTemporal;

    /// <param name="scale">The size the world is drawn at, as a share of the screen.</param>
    public UpscaleMethod Update(Upscaler choice, UpscaleMachine machine, double scale) => Method = !machine.Rich ? UpscaleMethod.Bilinear : choice switch
    {
        Upscaler.Fsr1 => machine.MetalFxSpatial ? UpscaleMethod.MetalFxSpatial : UpscaleMethod.Fsr1,
        Upscaler.Fsr2 => machine.MetalFxTemporal ? UpscaleMethod.MetalFxTemporal : UpscaleMethod.Fsr2,
        Upscaler.Auto when scale < Full => machine.MetalFxSpatial ? UpscaleMethod.MetalFxSpatial : UpscaleMethod.Fsr1,
        _ => UpscaleMethod.Bilinear,
    };
}
