using Gde.Core;

namespace Gde.Vehicles;

/// <summary>How a bonnet or boot lid is: <see cref="Sprung"/> is bent open by a crash, <see cref="Off"/> is torn off.</summary>
public enum PanelState : byte { Shut, Open, Sprung, Off }

/// <summary>
/// The bonnet and the boot lid (hatch) of a car. World state, the same for every player: it follows from the dents and
/// from who stands behind the parked car, so nothing is saved and a repair puts everything back. The code travels in
/// the spare high bits of the arm number of the snapshot, which older readers mask away.
/// </summary>
public static class VehiclePanels
{
    /// <summary>One hit adds at most 1: a hard one (about 45 km/h) springs a lid, a second hard one tears it off.</summary>
    public const double BonnetSprung = 0.9, BonnetOff = 1.9, BootSprung = 1.0, BootOff = 2.0;
    private const double Behind = 0.8, Near = 1.5;

    public static int Code(PanelState bonnet, PanelState boot) => (int)bonnet | (int)boot << 2;

    public static (PanelState Bonnet, PanelState Boot) Of(int code) => ((PanelState)(code & 3), (PanelState)(code >> 2 & 3));

    /// <summary>The panels of a vehicle now; <paramref name="players"/> are whoever may stand at the boot.</summary>
    public static int Code(Vehicle v, IReadOnlyList<Player> players)
    {
        if (v.Spec.Family != VehicleFamily.Car) return 0;
        var dents = v.Dents;
        var bonnet = dents.Front >= BonnetOff ? PanelState.Off : dents.Front >= BonnetSprung ? PanelState.Sprung : PanelState.Shut;
        var boot = dents.Rear >= BootOff ? PanelState.Off : dents.Rear >= BootSprung ? PanelState.Sprung
            : LoadingAt(v, players) ? PanelState.Open : PanelState.Shut;
        return Code(bonnet, boot);
    }

    // somebody on foot behind the parked car opens the boot, as for the load one sees in it
    private static bool LoadingAt(Vehicle v, IReadOnlyList<Player> players)
    {
        if (v.Driver is not null || v.Wrecked || Math.Abs(v.Speed) > 0.1) return false;
        var back = v.Spec.Length / 2 + Behind;
        double x = v.X - Math.Cos(v.Heading) * back, y = v.Y - Math.Sin(v.Heading) * back;
        for (var i = 0; i < players.Count; i++)
        {
            var at = players[i].Position;
            if ((at.X - x) * (at.X - x) + (at.Y - y) * (at.Y - y) < Near * Near && Math.Abs(at.Height - v.Z) < 2) return true;
        }
        return false;
    }

    // the arm and implement code use twenty bits
    private const int Shift = 24;

    public static int Pack(int arm, int code) => arm | code << Shift;

    public static int Unpack(int arm) => arm >> Shift & 15;
}
