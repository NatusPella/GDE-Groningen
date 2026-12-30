using Gde.Interiors;

namespace Gde.Tests;

public static class MuseumInsideTests
{
    private static void Near(double expected, double actual, double within) =>
        Check.That(Math.Abs(expected - actual) <= within, $"expected {expected}, got {actual}");

    // walks towards a spot given from the stair axis, in frames of a walker
    private static MuseumSpot Walk(MuseumSpot from, double u, double v, bool open = true)
    {
        var (x, y) = MuseumInside.At(u, v);
        for (var i = 0; i < 2000; i++)
        {
            double dx = x - from.X, dy = y - from.Y, d = Math.Sqrt(dx * dx + dy * dy);
            if (d < 0.05) break;
            var step = Math.Min(0.075, d);
            from = MuseumInside.Step(from.X, from.Y, from.Z, dx / d * step, dy / d * step, open)
                ?? new MuseumSpot(from.X + dx / d * step, from.Y + dy / d * step, from.Z);
        }
        return from;
    }

    private static MuseumSpot Spot(double u, double v, double z = 0)
    {
        var (x, y) = MuseumInside.At(u, v);
        return new MuseumSpot(x, y, z);
    }

    // down (turning one way) or up (the other way), once round the post from the mouth in the west
    private static MuseumSpot Round(MuseumSpot from, int way)
    {
        for (var i = 1; i <= 16; i++)
        {
            var a = way * i * Math.Tau / 16;
            from = Walk(from, -Math.Cos(a) * 1.6, -Math.Sin(a) * 1.6);
        }
        return from;
    }

    [Test]
    public static void TheDeckIsLeftToTheHallAndTheStreet() =>
        Check.That(MuseumInside.Step(MuseumInside.Entrance.X - 5, MuseumInside.Entrance.Y, 0, 0.1, 0, true) is null, "the hall floor");

    [Test]
    public static void DownTheStairThroughTheCorridorsToBothPavilionsAndBack()
    {
        var at = Round(Walk(Spot(-5, 0), -1.6, 0), 1);
        Near(-MuseumInside.Storey, at.Z, 0.1);
        at = Walk(Walk(at, -4, 0), -60, 0);
        Near(MuseumInside.At(-60, 0).X, at.X, 0.1);
        Near(-MuseumInside.Storey, at.Z, 0.1);
        // round the stair and east
        at = Walk(Walk(Walk(Walk(at, -4, 0), -3.5, 3.5), 3.5, 3.5), 5, 0);
        at = Walk(at, 45, 0);
        Near(MuseumInside.At(45, 0).X, at.X, 0.1);
        at = Walk(Walk(Walk(Walk(at, 5, 0), 3.5, 3.5), -3.5, 3.5), -4, 0);
        at = Round(Walk(at, -1.6, 0), -1);
        Near(0, at.Z, 0.1);
    }

    [Test]
    public static void UpToTheRoomInTheTowerAndDownAgain()
    {
        var at = Round(Walk(Spot(-5, 0), -1.6, 0), -1);
        Near(MuseumInside.Storey, at.Z, 0.1);
        at = Walk(Walk(at, -4, 0), -9, 2);
        Near(MuseumInside.Storey, at.Z, 0.1);
        at = Round(Walk(Walk(at, -4, 0), -1.6, 0), 1);
        Near(0, at.Z, 0.1);
    }

    [Test]
    public static void TheRailingAndTheWallsStopAWalker()
    {
        // into the stair from the side
        var side = Walk(Spot(0, 4), 0, 1.6);
        Near(0, side.Z, 0.01);
        Check.That(Math.Abs(side.Y - MuseumInside.At(0, MuseumInside.Outer).Y) < 0.3, $"at the railing: {side}");
        // through the wall of a corridor under water
        var corridor = Walk(Spot(-20, 0, -MuseumInside.Storey), -20, 10);
        Check.That(corridor.Y < MuseumInside.At(-20, 2).Y, $"inside the corridor: {corridor}");
    }

    [Test]
    public static void AShutStairIsNotTakenButLeft()
    {
        var at = Walk(Spot(-5, 0), -1.6, 0, open: false);
        Check.That(at.X <= MuseumInside.At(-MuseumInside.Outer, 0).X + 0.05, $"before the stair: {at}");
        // somebody who is under water already gets back up
        var below = Round(Walk(Spot(-5, 0), -1.6, 0), 1);
        below = Walk(below, -1.6, 0, open: false);
        Near(-MuseumInside.Storey, below.Z, 0.1);
    }

    [Test]
    public static void ASwimmerInTheCanalIsNoVisitor() =>
        Check.That(MuseumInside.Step(MuseumInside.At(-20, 0).X, MuseumInside.At(-20, 0).Y, -2.3, 0.1, 0, true) is null, "swimming");

    [Test]
    public static void TheCameraStaysInTheRoomAndUnderItsCeiling()
    {
        var at = Spot(-20, 0, -MuseumInside.Storey);
        for (var yaw = 0.0; yaw < Math.Tau; yaw += 0.4)
        {
            var camera = MuseumInside.Camera(at.X, at.Y, at.Z, yaw, 6);
            Check.That(MuseumInside.Lower.Any(r => r.Has(camera.X, camera.Y)), $"camera outside at yaw {yaw:0.0}");
            Check.That(camera.Z > at.Z + 1.5 && camera.Z < at.Z + MuseumInside.LowerHeight, $"camera height {camera.Z}");
        }
    }
}
