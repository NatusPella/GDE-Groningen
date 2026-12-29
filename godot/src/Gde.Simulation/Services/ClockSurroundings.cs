using Gde.Core;
using Gde.Environment;

namespace Gde.Services;

/// <summary>Surroundings backed by the shared clock and weather; override what the rest of the game knows.</summary>
public class ClockSurroundings(IClock clock, WeatherSystem? weather = null) : IServiceSurroundings
{
    public int Day => clock.Day;
    public double Hour => clock.Hour;
    public virtual double Wetness(WorldPos where) => weather?.At(where.X, where.Y).Wet ?? 0;
    public virtual bool Busy(PlayerId player) => false;
    public virtual bool Indoors(PlayerId player) => false;
    public virtual double Speed(PlayerId player) => 0;
    public virtual bool Swimming(PlayerId player) => false;
    public virtual bool SirenVehicle(PlayerId player) => false;
    public virtual bool InWater(double x, double y) => false;
    public virtual string? Area(WorldPos where) => null;

    public virtual bool TryFindSpot(SpotKind kind, WorldPos near, DeterministicRandom random, out WorldPos spot, out double angle)
    {
        (spot, angle) = (default, 0);
        return false;
    }
}
