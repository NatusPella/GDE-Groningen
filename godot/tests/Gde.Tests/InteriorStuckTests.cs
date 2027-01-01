using Gde.Core;
using Gde.Interiors;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

/// <summary>Nobody stays stuck in a shop or a house (#2067).</summary>
public static class InteriorStuckTests
{
    private static InteriorPlan Shop(long id, double doorX, double depth = 14.8, double width = 8.7) => new(id, "winkel", "elektronica", 1,
        new DoorFrame(doorX, 0, 1, 0, 0, -1),
        new Layout { Hall = new Rect(-width / 2, width / 2, 0.3, 0.3 + depth), Height = 3, Palette = new Palette("#fff", "#fff", "#fff") });

    [Test]
    public static void TheRoomOneStandsInIsNeverDroppedForTheNeighbours()
    {
        var own = Shop(1, 0);
        // the back of a deep shop: both neighbours have their door nearer than one's own
        var here = new WorldPos(0, 13);
        InteriorPlan left = Shop(2, -6), right = Shop(3, 5);
        Check.That(InteriorWalking.MakeRoom([own, left], right, here, own.Building, 2, out var drop), "a neighbour nearby is built");
        Check.Equal(left.Building, drop!.Building, "and the other neighbour goes, not the shop one is in");
        // not built yet, as after loading a save: it goes first, however far its door is
        Check.That(InteriorWalking.MakeRoom([left, right], own, here, own.Building, 2, out drop) && drop is not null, "room for the own shop");
        Check.That(!InteriorWalking.MakeRoom([left, right], Shop(4, 40), here, 0, 2, out _), "outside a farther door drops nothing");
    }

    [Test]
    public static void AStepIntoAWallSlidesAlongIt()
    {
        var layout = Shop(1, 0).Layout;
        // against the front wall beside the door, walking out at an angle: along the wall into the doorway and out
        var (u, v) = InteriorWalking.Move(layout, 2, 0.65, -2, -0.6, 0);
        Check.That(u < 0.6 && u >= -0.6, $"came along the wall to the door, u {u}");
        (u, v) = InteriorWalking.Move(layout, u, v, 0, -1, 0);
        Check.That(v < 0, $"out through the door, v {v}");
    }

    [Test]
    public static void ALongFrameEndsWhereShortFramesDo()
    {
        var layout = Shop(1, 0).Layout;
        layout.Items.Add(new Item("gondola", 0, 7, 3, 0.7, 1.4, 0, Face.Door, true, false));
        var (u, v) = InteriorWalking.Move(layout, 0, 3, 0, 8, 0);
        Check.That(v < 7, $"not through the shelf in one long frame, v {v}");
        var (a, b) = (0.0, 3.0);
        for (var i = 0; i < 80; i++) (a, b) = InteriorWalking.Move(layout, a, b, 0, 0.1, 0);
        Check.That(Math.Abs(b - v) < 0.2, $"as far as in short frames: {v} and {b}");
        // whoever stands in a shelf walks out of it
        Check.That(InteriorWalking.Move(layout, 0, 7, 0, -2, 0).V < 6, "not caught");
        // out through the front door in one long frame stops in front of it, not nowhere
        var out_ = InteriorWalking.Move(layout, 0, 1, 0, -3, 0);
        Check.That(out_.V is < 0 and > -InteriorPlan.DoorStep, $"stops in the doorway: {out_}");
    }

    [Test]
    public static void PutOnTheStreetLeavesTheBuilding()
    {
        var rig = new Rig();
        rig.KickOpen();
        rig.Enter();
        rig.Put(rig.Me, rig.Home.Frame.ToWorld(0, 3));
        Check.Equal(rig.Home.Building, rig.System.InsideOf(rig.Me), "inside");
        // the nearest road, a few metres before the door: what unstuck did, and what such a save holds
        rig.Put(rig.Me, rig.Home.Frame.ToWorld(2.16, -7.6));
        rig.Step();
        Check.Equal(0L, rig.System.InsideOf(rig.Me), "out");
    }

    [Test]
    public static void ASaveStuckOnTheStreetComesLoose()
    {
        var rig = new Rig();
        rig.KickOpen();
        rig.Enter();
        var save = rig.Sim.Save();
        var street = rig.Home.Frame.ToWorld(2.16, -7.6);
        (save["players"]![0]!["x"], save["players"]![0]!["y"]) = (street.X, street.Y);
        rig.Sim.Load(save);
        rig.Sim.Join(rig.Me, "a");
        rig.Step();
        Check.Equal(0L, rig.System.InsideOf(rig.Me), "out");
    }
}
