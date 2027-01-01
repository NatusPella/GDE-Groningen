using Gde.Core;

namespace Gde.Vehicles;

/// <summary>How a bonnet or boot lid is: <see cref="Sprung"/> is bent open by a crash, <see cref="Off"/> is torn off.</summary>
public enum PanelState : byte { Shut, Open, Sprung, Off }

/// <summary>
/// The bonnet, the boot lid (hatch) and the doors of a car. World state, the same for every player: it follows from the dents and
/// from who stands behind the parked car, so nothing is saved and a repair puts everything back. The code travels in
/// the spare high bits of the arm number of the snapshot, which older readers mask away.
/// </summary>
public static class VehiclePanels
{
    /// <summary>One hit adds at most 1: a hard one (about 45 km/h) springs a lid, a second hard one tears it off.</summary>
    public const double BonnetSprung = 0.9, BonnetOff = 1.9, BootSprung = 1.0, BootOff = 2.0;
    private const double Behind = 0.8, Near = 1.5;

    /// <summary>A front door hangs open after one hard hit on its side, a rear one takes more.</summary>
    public const double DoorSprung = 0.8, DoorOff = 1.8, RearDoorSprung = 1.3, RearDoorOff = 2.3;

    /// <summary>The doors, in the order of the models: front left, front right, rear right, rear left.</summary>
    public const int Doors = 4;

    public static int Code(PanelState bonnet, PanelState boot) => (int)bonnet | (int)boot << 2;

    /// <summary>The bits of one door in a code.</summary>
    public static int DoorCode(int door, PanelState state) => (int)state << (4 + 2 * door);

    public static PanelState DoorState(int code, int door) => (PanelState)(code >> (4 + 2 * door) & 3);

    /// <summary>Whether the door somebody in this seat goes by is off; left is their side of the vehicle.</summary>
    public static bool DoorGone(int code, int seat, bool left) =>
        DoorState(code, seat < 2 ? left ? 0 : 1 : left ? 3 : 2) == PanelState.Off;

    public static (PanelState Bonnet, PanelState Boot) Of(int code) => ((PanelState)(code & 3), (PanelState)(code >> 2 & 3));

    /// <summary>The panels of a vehicle now; <paramref name="players"/> are whoever may stand at the boot.</summary>
    public static int Code(Vehicle v, IReadOnlyList<Player> players)
    {
        if (v.Spec.Family != VehicleFamily.Car) return 0;
        var dents = v.Dents;
        var bonnet = dents.Front >= BonnetOff ? PanelState.Off : dents.Front >= BonnetSprung ? PanelState.Sprung : PanelState.Shut;
        var boot = dents.Rear >= BootOff ? PanelState.Off : dents.Rear >= BootSprung ? PanelState.Sprung
            : LoadingAt(v, players) ? PanelState.Open : PanelState.Shut;
        var code = Code(bonnet, boot);
        double left = dents.Side - dents.Right, right = dents.Right;
        for (var door = 0; door < Doors; door++)
        {
            var hit = door is 0 or 3 ? left : right;
            var (sprung, off) = door < 2 ? (DoorSprung, DoorOff) : (RearDoorSprung, RearDoorOff);
            code |= DoorCode(door, hit >= off ? PanelState.Off : hit >= sprung ? PanelState.Sprung : PanelState.Shut);
        }
        return code;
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

    // the arm and implement code use twenty bits; bonnet and boot sit in bits 24 to 27, the doors around them
    public static int Pack(int arm, int code) => arm | (code & 15) << 24 | (code >> 4 & 15) << 20 | (code >> 8 & 15) << 28;

    public static int Unpack(int arm) => (arm >> 24 & 15) | (arm >> 20 & 15) << 4 | (arm >> 28 & 15) << 8;
}
