using Gde.Cutscenes;

namespace Gde.Tests;

public static class FilmSightTests
{
    // a camera at eye height looking ten metres east at somebody
    private static double Gap(double x, double y, double top = 12, double eyeHeight = 1.6) =>
        FilmSight.Gap(0, eyeHeight, 0, 10, 1.6, 0, x, y, 1, top, 1);

    [Test]
    public static void PlantsBetweenCameraAndSubjectAreInTheWay()
    {
        Check.That(Gap(5, 0.5) < 0, "a tree on the sight line");
        Check.That(Gap(-1, 0.5) < 0, "a tree over the camera");
        Check.That(Gap(5, 4) > 0, "a tree beside the sight line");
        Check.That(Gap(14, 0) > 0, "a tree behind the subject");
        Check.That(Gap(5, 0, top: 1) > 0, "a shrub under the sight line");
        Check.That(Gap(8, 0, eyeHeight: 30) < 0, "a tall tree under a high camera, where the line comes down");
        Check.That(Gap(1, 0, eyeHeight: 30) > 0, "the line is still above the tree");
    }

    [Test]
    public static void AHeadRightBeforeTheCameraLooms()
    {
        var camera = new CameraPose(new(0, 0, 1.4), new(3, 0, 1.4), 30);
        Check.That(FilmSight.Looms(camera, new(0.9, 0.2, 1.3), 0.16), "a head at arm's length fills the picture");
        Check.That(!FilmSight.Looms(camera, new(3, 0, 1.4), 0.16), "a head across the table");
        Check.That(!FilmSight.Looms(camera, new(0.9, 3, 1.4), 0.16), "a head out of the picture");
        Check.That(!FilmSight.Looms(camera, new(-0.9, 0, 1.4), 0.16), "a head behind the camera");
    }

    [Test]
    public static void WallsPullTheCameraIn()
    {
        // a wall along x = 6 hides everything beyond it
        bool Clear(double ax, double ay, double bx, double by) => ax < 6 == bx < 6;
        Check.That(FilmSight.PullIn((0, 0), (10, 0), [], Clear) < 0.6, "the camera stays behind the wall");
        Check.Equal(1.0, FilmSight.PullIn((0, 0), (5, 0), [(1, 1)], Clear), "a free camera is moved:");

        // a post that only hides the second person, when the camera is far to the side
        bool Post(double ax, double ay, double bx, double by) => !(ax == 3 && by > 5);
        var part = FilmSight.PullIn((0, 0), (0, 10), [(3, 0)], Post);
        Check.That(part is > 0.25 and <= 0.5, "the second person stays hidden: " + part);
        Check.Equal(1.0, FilmSight.PullIn((0, 0), (0, 10), [], (_, _, _, _) => false), "nowhere free:");
    }
}
