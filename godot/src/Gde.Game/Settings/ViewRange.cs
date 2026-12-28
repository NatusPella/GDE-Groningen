using Gde.Game.Atmosphere;

namespace Gde.Settings;

/// <summary>
/// How far each graphics level draws the landscape in the distance, and what the setting "Zichtafstand" does to it.
/// Further than normal also clears the air, or the haze would hide what is loaded.
/// </summary>
public static class ViewRange
{
    /// <summary>Radius in metres of the horizon blocks.</summary>
    public static double Horizon(QualityName quality, ViewDistance distance) =>
        (quality switch { QualityName.Laag => 12000, QualityName.Middel => 20000, QualityName.Hoog => 30000, _ => 40000 })
        * (distance switch { ViewDistance.Near => 0.6, ViewDistance.Far => 1.5, ViewDistance.Max => 2.2, _ => 1 });

    /// <summary>Factor on the standard reach of the ring of coarse tiles; the widest setting does not add to it, for memory.</summary>
    public static double Reach(ViewDistance distance) => distance switch { ViewDistance.Near => 0.6, ViewDistance.Far or ViewDistance.Max => 1.5, _ => 1 };

    /// <summary>Factor on the haze of a day without mist or rain.</summary>
    public static float Haze(ViewDistance distance) => distance switch { ViewDistance.Far => 0.7f, ViewDistance.Max => 0.4f, _ => 1 };
}
