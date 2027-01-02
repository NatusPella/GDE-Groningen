using Gde.Countryside;
using Gde.Core;
using Gde.World;

namespace Gde.Tests;

/// <summary>The strip a farm machine leaves behind, as a pure question of the clock.</summary>
public static class FieldWorkTests
{
    private static Fields Fields() => new(CountrysideData.Load(Path.Combine(Root(), "data-src", "countryside")));

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir!.FullName, "Gde.slnx"))) dir = dir.Parent;
        return dir.FullName;
    }

    private static Parcel Square(double x, double y, double side) =>
        new([new Point(x - side / 2, y - side / 2), new Point(x + side / 2, y - side / 2), new Point(x + side / 2, y + side / 2), new Point(x - side / 2, y + side / 2)],
            ParcelUse.Field);

    [Test]
    public static void TheStripRunsWithTheMachine()
    {
        var fields = Fields();
        var parcel = Square(600, 600, 200);
        var pose = fields.Pose(parcel, 60, 10);
        var back = (X: pose.X - Math.Cos(pose.Heading) * 2, Y: pose.Y - Math.Sin(pose.Heading) * 2);
        var ahead = (X: pose.X + Math.Cos(pose.Heading) * 9, Y: pose.Y + Math.Sin(pose.Heading) * 9);
        Check.That(fields.Passed(parcel, pose.Progress, back.X, back.Y), "not done behind the machine");
        Check.That(!fields.Passed(parcel, pose.Progress, ahead.X, ahead.Y), "done in front of the machine");
        var later = fields.Pose(parcel, 60, 10.2);
        Check.That(later.Progress > pose.Progress, "the machine did not get further");
        Check.That(fields.Passed(parcel, later.Progress, back.X, back.Y), "the strip did not stay");
        Check.That(!fields.Passed(parcel, 0, back.X, back.Y), "done before the start");
        var straw = new List<(double X, double Y)>();
        fields.Swaths(parcel, pose.Progress, 2, straw);
        Check.That(straw.Count > 0, "no straw");
        foreach (var at in straw) Check.That(fields.Passed(parcel, pose.Progress, at.X, at.Y), "straw outside the strip");
    }

    [Test]
    public static void WhatWasDoneStaysUntilTheNextWorkingDay()
    {
        var fields = Fields();
        var found = 0;
        for (var k = 0; k < 40; k++)
        {
            var parcel = Square(600 + k * 400, 600, 200);
            for (var day = 1; day < 100; day++)
            {
                if (!fields.Due(parcel, day) || fields.Done(parcel, day, 19) is not { } evening) continue;
                Check.That(fields.Done(parcel, day, 12) <= evening, "further at noon than in the evening");
                Check.Equal(evening, fields.Done(parcel, day, 23)!.Value);
                if (fields.TaskOf(parcel, day + 1) == fields.TaskOf(parcel, day) && !fields.Due(parcel, day + 1) && fields.Done(parcel, day + 1, 12) is { } next)
                {
                    Check.Equal(evening, next);
                    found++;
                }
            }
        }
        Check.That(found > 0, "no strip that lasted to the next day");
    }

    [Test]
    public static void HalfThePloughFieldsAreSown()
    {
        var sown = Enumerable.Range(1, 200).Count(k => FarmRigs.Sows(k, FieldTask.Plough));
        Check.That(sown is > 60 and < 140, "not about half: " + sown);
        Check.That(!FarmRigs.Sows(1, FieldTask.Harvest), "a harvest is no sowing");
    }
}
