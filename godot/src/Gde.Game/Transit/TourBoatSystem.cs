using Gde.Core;
using Gde.Environment;
using Gde.Transit;

namespace Gde.Game.Transit;

/// <summary>
/// Tells the bridges where the tour boats are, so no bridge closes through a hull. The boats follow from the clock,
/// so this system has nothing to save. Add it before the bridge system.
/// </summary>
public sealed class TourBoatSystem(ServiceLine line, ClockSystem clock, BridgeSystem bridges) : ISystem
{
    public const double HalfLength = 9;
    private const long IdBase = 7_000_000;
    private readonly ServiceVehicle[] _boats = new ServiceVehicle[32];
    private int _count;

    public string Key => "transit.tourboat";

    public void Tick(SimContext context)
    {
        var count = line.Active(clock.DaySeconds, _boats);
        for (var i = 0; i < count; i++)
        {
            var b = _boats[i];
            // low enough for every bridge: it never asks for an opening
            bridges.Report(new BoatPose(IdBase + i, b.Position.X, b.Position.Y, b.Heading, b.AtStop ? 0 : line.Speed, HalfLength, false));
        }
        for (var i = count; i < _count; i++) bridges.Remove(IdBase + i);
        _count = count;
    }
}
