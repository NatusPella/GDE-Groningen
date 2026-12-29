namespace Gde.Game.Atmosphere;

/// <summary>
/// Which of the heavier rendering effects are on: what the graphics level allows, the player's own switches and what the
/// renderer can do. Set by <see cref="AtmosphereDirector"/>; read by what draws them. Of this device, never shared.
/// </summary>
public static class RenderEffects
{
    public static bool GpuParticles { get; set; }
    /// <summary>The graphics level of this device.</summary>
    public static QualityName Level { get; set; } = QualityName.Hoog;
    /// <summary>Morning mist as volumetric fog; 0 off, else the size of the fog volume grid.</summary>
    public static int MistGrid { get; set; }
    public static bool Reflections { get; set; }
}
