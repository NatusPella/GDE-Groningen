using Gde.Core;
using Gde.SideJobs;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Rules ported for godot/dekking/deel-5.tsv.</summary>
public static class DekkingVijfTests
{
    [Test]
    public static void AQuietRidePaysTheShortcutBonus()
    {
        Check.Equal(TaxiRun.ShortcutBonus, TaxiRun.Shortcut(100, 400));
        Check.Equal(0.0, TaxiRun.Shortcut(400, 100));
        Check.Equal(0.0, TaxiRun.Shortcut(0, 200));
    }

    [Test]
    public static void GustsStayWithinTheirBandAndDrift()
    {
        var wind = new Gde.Activities.Wind(0, 6);
        for (var i = 0; i < 40; i++)
        {
            var f = Gde.Activities.Gust.Factor(i * 37, i * 11, i, wind);
            Check.That(f >= Gde.Activities.Gust.Min && f <= Gde.Activities.Gust.Max, "band");
        }
        Check.That(Math.Abs(Gde.Activities.Gust.Factor(100, 100, 0, wind) - Gde.Activities.Gust.Factor(100, 100, 30, wind)) > 1e-6, "drifts");
    }

    [Test]
    public static void TheSweetSpotKeepsAShotLow()
    {
        var sweet = Gde.Football.Match.ShotHeight(0.7);
        Check.That(sweet < Gde.Football.Match.ShotHeight(0.2) && sweet < Gde.Football.Match.ShotHeight(1), "low in the sweet spot");
    }

    [Test]
    public static void WorkCruiseKeepsTheJobsPace()
    {
        var hold = new SpeedHold();
        Check.That(!hold.ToggleWork(0.2, 4.5) && hold.ToggleWork(1, 4.5), "needs to roll");
        Check.Equal(1.0, hold.Throttle(0, 0, 1));
        Check.Equal(4.5, hold.Target);
        hold.Throttle(0, 1, 4);
        Check.That(!hold.On, "brake lets go");
    }
}
