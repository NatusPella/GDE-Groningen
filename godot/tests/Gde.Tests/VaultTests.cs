using Gde.Breakables;
using Gde.Moves;
using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Jumping over and climbing onto things on foot (issue 959).</summary>
public static class VaultTests
{
    private const double Tick = 1.0 / 30, North = 0;

    // one thing across the way, three metres north of the start
    private sealed class Thing(double top, double radius, bool wall) : IWallSource
    {
        public int Walls(double x, double y, double reach, Span<Obstacle> found)
        {
            found[0] = wall ? new Obstacle(-5, 3, 5, 3, 0, top) : Obstacle.Circle(0, 3, radius, top);
            return 1;
        }
    }

    private static WalkerBody Body(IWallSource thing)
    {
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, []));
        world.LowWalls.Add(thing);
        var body = new WalkerBody(world, new Stance());
        body.Place(0, 1.8, 0);
        return body;
    }

    private static void Run(WalkerBody body, double seconds, double pace = 3, bool jump = false)
    {
        for (var i = 0; i < seconds / Tick; i++) body.Step(Tick, new WalkInput(North, pace, false, false, jump && i == 0, false), []);
    }

    [Test]
    public static void AFenceIsStoppedAtAndVaulted()
    {
        var body = Body(new Thing(1.1, 0, true));
        Run(body, 1);
        Check.That(body.Y < 3, $"walked through: {body.Y}");
        body.Place(0, 2.4, 0);
        Run(body, 0.1, jump: true);
        Check.That(body.Vaulting, "no vault");
        Run(body, 0.6, 0);
        Check.That(body.Y > 3.3 && !body.Vaulting && !body.Stance.Airborne, $"not over: {body.Y}");
    }

    [Test]
    public static void ABaleIsClimbedStoodOnAndLeft()
    {
        var body = Body(new Thing(1.5, 0.95, false));
        Run(body, 0.1, 0, true);
        Check.That(body.Climbing, "no climb");
        Run(body, 0.8, 0);
        Check.That(body.OnLedge && Math.Abs(body.Stance.Height - 1.5) < 1e-6, $"not on top: {body.Stance.Height}");
        Run(body, 2);
        Check.That(!body.OnLedge && body.Stance.Height == 0 && body.Y > 4, $"still up: {body.Y} {body.Stance.Height}");
    }

    [Test]
    public static void AContainerStaysTooHigh()
    {
        var body = Body(new Thing(2.6, 1.2, false));
        Run(body, 0.1, 0, true);
        Check.That(!body.Climbing && !body.Vaulting, "got up a container");
    }
}
