using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>Boats that players sail report to the bridges and take their turn at the locks (bridges, sluizen.js).</summary>
public sealed partial class GameSession
{
    private const double LockApproach = 60;
    private readonly HashSet<long> _sailing = [];

    public static BoatPose BoatPoseOf(Vehicle v) => new(v.Id.Value, v.X, v.Y, v.Heading, v.Speed, v.Spec.Length / 2,
        v.Spec.Id is "zeilboot" or "kajuitboot" or "rondvaartboot");

    private void SailBoats()
    {
        if (Bridges is null || Locks is null || Simulation.TickCount % 6 != 0) return;
        foreach (var v in Vehicles.Vehicles)
        {
            if (v.Spec.Family != VehicleFamily.Boat) continue;
            if (v.Driver is not { } driver)
            {
                if (_sailing.Remove(v.Id.Value)) Bridges.Remove(v.Id.Value);
                continue;
            }
            _sailing.Add(v.Id.Value);
            Bridges.Report(BoatPoseOf(v));
            for (var i = 0; i < Locks.Count; i++)
            {
                var view = Locks.View(i);
                var l = view.Lock;
                double dx = v.X - l.X, dy = v.Y - l.Y;
                double u = dx * Math.Cos(l.Angle) + dy * Math.Sin(l.Angle), across = -dx * Math.Sin(l.Angle) + dy * Math.Cos(l.Angle);
                if (Math.Abs(u) > l.Length / 2 + LockApproach || Math.Abs(across) > l.Width) continue;
                if (Math.Abs(u) >= l.Length / 2) Simulation.Enqueue(new RequestLockCommand(driver, l.Id, u < 0 ? 0 : 1));
                else
                {
                    Simulation.Enqueue(new RequestLockCommand(driver, l.Id, view.Side));
                    Simulation.Enqueue(new EnterLockCommand(driver, l.Id));
                }
            }
        }
    }
}
