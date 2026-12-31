using Gde.Atlas;
using Gde.Combat;
using Gde.Core;
using Gde.Environment;
using Gde.Story;
using Gde.Transit;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>Which loading screen a wait gets (group D, the design prototype of 21-12 "laadschermen").</summary>
public static class UiDTests
{
    private static readonly PlayerId Me = new(1), Other = new(2);

    private static LoadTrip After(params IEvent[] events)
    {
        var watch = new TripWatch();
        watch.Observe(events, Me, 100);
        return watch.Take(5000, 101);
    }

    [Test]
    public static void EveryWayOfTravellingHasItsOwnScreen()
    {
        foreach (var (mode, kind) in new[] { (RideMode.Bus, LoadKind.Bus), (RideMode.Train, LoadKind.Train), (RideMode.Taxi, LoadKind.Taxi) })
        {
            Check.Equal(kind, After(new Travelled(Me, default, default, mode.ToString(), 600)).Kind);
            Check.Equal(kind, After(new JourneyEnded(Me, mode, default)).Kind);
        }
        Check.Equal(600d, After(new Travelled(Me, default, default, "Bus", 600)).Seconds);
        var looks = Enum.GetValues<LoadKind>().Where(k => k != LoadKind.Game).Select(k => new LoadTrip(k).Look).ToList();
        Check.Equal(looks.Count, looks.Distinct().Count());
    }

    [Test]
    public static void ArrestAndHospitalCarryTheAmount()
    {
        var police = After(new PlayerArrested(Me, 2, 250));
        Check.Equal(LoadKind.Police, police.Kind);
        Check.Equal(250L, police.Cost);
        var hospital = After(new PlayerKnockedDown(Me, DamageKind.Melee, null, false), new MoneyChanged(Me, -100, new("x")),
            new PlayerRevived(Me, default, true));
        Check.Equal(LoadKind.Hospital, hospital.Kind);
        Check.Equal(100L, hospital.Cost);
    }

    [Test]
    public static void MissionNightAndWhatIsNobodys()
    {
        Check.Equal(LoadKind.Mission, After(new StoryCarried(Me, default)).Kind);
        Check.Equal(LoadKind.Game, After(new StoryCarried(Other, default), new PlayerArrested(Other, 1, 90)).Kind);
        var watch = new TripWatch();
        watch.Observe(new TimeSkipped(SkipKind.Wait, 1, 8, 1, 9), Me, 0);
        Check.That(watch.TakeSleep() is null, "waiting is no sleeping");
        watch.Observe(new TimeSkipped(SkipKind.Sleep, 1, 23, 2, 8), Me, 0);
        Check.Equal(LoadKind.Sleep, watch.TakeSleep()!.Kind);
        Check.That(watch.TakeSleep() is null, "once");
    }

    [Test]
    public static void WithoutAReasonTheDistanceDecidesAndAReasonGoesStale()
    {
        var watch = new TripWatch();
        Check.Equal(LoadKind.Door, watch.Take(TripWatch.Near - 1, 0).Kind);
        Check.Equal(LoadKind.Game, watch.Take(TripWatch.Near + 1, 0).Kind);
        watch.Observe(new PlayerArrested(Me, 1, 50), Me, 0);
        Check.Equal(LoadKind.Game, watch.Take(5000, 60).Kind);
        watch.Loaded(100);
        Check.Equal(LoadKind.Game, watch.Take(5, 101).Kind);
    }
}
