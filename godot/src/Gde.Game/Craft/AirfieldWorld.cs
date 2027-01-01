using Gde.Vehicles;

namespace Gde.Game.Craft;

/// <summary>The world as the vehicles see it, with the runways marked: without them no aircraft can land.</summary>
public sealed class AirfieldWorld(IVehicleWorld inner, Strip[] strips) : IVehicleWorld
{
    public Surface SurfaceAt(double x, double y)
    {
        foreach (var strip in strips)
            if (strip.Contains(x, y)) return Surface.Runway;
        return inner.SurfaceAt(x, y);
    }

    public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => inner.Obstacles(x, y, radius, found);
    public int Gates(double x, double y, double radius, Span<Obstacle> found) => inner.Gates(x, y, radius, found);
    public int Booms(double x, double y, double radius, Span<Obstacle> found, Span<int> arms) => inner.Booms(x, y, radius, found, arms);
    public void SnapBoom(int arm) => inner.SnapBoom(arm);
    public bool Wades(double x, double y) => inner.Wades(x, y);

    public bool Floatable(double x, double y) => inner.Floatable(x, y);

    /// <summary>False while the ground there is still being read; see <see cref="Gde.Terrain.TerrainWorld.Ready"/>.</summary>
    public bool Ready(double x, double y) => (inner as GameWorld)?.Terrain?.Ready(x, y) ?? true;
    public double WaterLevel(double x, double y) => inner.WaterLevel(x, y);
    public double? FloatHeight(double x, double y) => inner.FloatHeight(x, y);

    public double GroundHeight(double x, double y) => inner.GroundHeight(x, y);
    public double LandingHeight(double x, double y, double z) => inner.LandingHeight(x, y, z);
    public bool Kerb(double fromX, double fromY, double x, double y) => inner.Kerb(fromX, fromY, x, y);
    public double GroundHeight(double x, double y, double from) => inner.GroundHeight(x, y, from);

    public int ObstaclesFor(double x, double y, double z, double radius, Span<Obstacle> found) => inner.ObstaclesFor(x, y, z, radius, found);
    public (double Dx, double Dy) Carry(double x, double y, double z, double seconds) => inner.Carry(x, y, z, seconds);
    public double SpeedCap(double x, double y, double z) => inner.SpeedCap(x, y, z);
    public (double X, double Y, double Z, double Heading)? Dock(double x, double y, double z) => inner.Dock(x, y, z);

    public bool InBank(double x, double y, double z) => inner.InBank(x, y, z);

    public double Grip(double x, double y) => inner.Grip(x, y);

    public double FuelPrice(double x, double y) => inner.FuelPrice(x, y);
}
