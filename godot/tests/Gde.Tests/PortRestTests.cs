using Gde.Ui;

namespace Gde.Tests;

public static class PortRestTests
{
    [Test]
    public static void FreeplayMessagesWaitForQuietAndKeepTheirDistance()
    {
        var queue = new FreeplayQueue<string>();
        var release = new List<string>();
        queue.Offer("a", 0);
        queue.Offer("b", 0);
        queue.Step(20, 20, true, release);
        Check.Equal(0, release.Count);
        queue.Step(10, 30, false, release);
        Check.Equal(1, release.Count);
        release.Clear();
        queue.Step(10, 40, false, release);
        Check.Equal(0, release.Count);
        queue.Step(10, 200, false, release);
        Check.Equal("b", release[0]);
    }

    [Test]
    public static void AnOldMessageIsNeverLost()
    {
        var queue = new FreeplayQueue<string>();
        var release = new List<string>();
        queue.Offer("a", 0);
        queue.Step(1, FreeplayQueue<string>.MaxWaitSeconds + 1, true, release);
        Check.Equal(1, release.Count);
    }

    [Test]
    public static void TheHazeThinsOnlyHighUp()
    {
        Check.That(FlightView.Haze(2) == 1, "street level unchanged");
        Check.That(Math.Abs(FlightView.Haze(600) - FlightView.ThinnestShare) < 1e-9, "thinnest high up");
        Check.That(FlightView.Haze(120) is > 0.3 and < 1, "in between");
    }

    [Test]
    public static void ASideJobGoalNamesItsPlaceOnce()
    {
        Check.Equal("Rij drie melkritten in Warffum", GoalPlace.With("Rij drie melkritten", "Warffum"));
        Check.Equal("Ga naar de kade", GoalPlace.With("Ga naar de kade", "Warffum"));
        Check.Equal("Werk bij de bakker", GoalPlace.With("Werk bij de bakker", "Warffum"));
        Check.Equal("Rij in Warffum", GoalPlace.With("Rij in Warffum", "Warffum"));
    }

    [Test]
    public static void TheFacadeCountsForAGoalInsideABuilding()
    {
        static bool House(double x, double y) => x is > 10 and < 40 && y is > -5 and < 5;
        Check.That(Gde.Story.GoalReach.AtFacade(3, 0, 25, 0, House), "seven metres from the wall");
        Check.That(!Gde.Story.GoalReach.AtFacade(-10, 0, 25, 0, House), "too far from the wall");
    }

    [Test]
    public static void TheBurglaryMeterFillsAndKeepsQuietWithoutAResident()
    {
        Check.Equal("▮▮▮▮▮▯▯▯▯▯", Gde.Interiors.BurglaryMeter.Bar(0.5));
        Check.Equal("▯▯▯▯▯▯▯▯▯▯", Gde.Interiors.BurglaryMeter.Bar(double.NaN));
    }

    [Test]
    public static void TheDepartureLineGrowsInQuartersAndMarksWithShapes()
    {
        Check.That(DepartureLine.Horizon([new(100, false, false)]) == DepartureLine.Shortest, "a quarter at least");
        Check.That(DepartureLine.Horizon([new(9000, false, false)]) == DepartureLine.Longest, "an hour at most");
        var line = DepartureLine.Draw([new(0, false, false), new(450, true, false), new(900, false, true)]);
        Check.That(line.StartsWith("nu ●") && line.Contains('◆') && line.Contains("✕ +15 min"), line);
    }
}

public static class PortRestSceneTests
{
    [Test]
    public static void ALineCanBeCutOffPausedOrOverlapped()
    {
        var plain = new Gde.Story.LineDef("a", "b", "stem", null, 2);
        Check.Equal(2.25, Gde.Story.DialogueForm.UntilNext(plain));
        Check.Equal(1.0, Gde.Story.DialogueForm.UntilNext(plain with { Cut = 1 }));
        Check.Equal(2.8, Gde.Story.DialogueForm.UntilNext(plain with { Pause = 0.8 }));
        Check.Equal(1.5, Gde.Story.DialogueForm.UntilNext(plain with { Overlap = 0.5 }));
        Check.Equal(2.25, Gde.Story.DialogueForm.UntilNext(plain with { Overlap = 0.5, Clip = "x.mp3" }));
        Check.Equal("Ja maar...", Gde.Story.DialogueForm.Shown(plain with { Cut = 1 }, "Ja maar."));
    }
}

public static class PortRestFacadeTests
{
    [Test]
    public static void AShopFrontSnapsToTheWallBehindIt()
    {
        var wall = Gde.Ui.FacadeSnap.Against(0, 0, 5, 0, (x, _) => x >= 10);
        Check.That(wall is { } w && w.X is > 9.4 and < 10 && Math.Abs(w.Y) < 0.1 && Math.Abs(Math.Abs(w.Facing) - Math.PI) < 0.1, "in front of the wall, looking back");
        Check.That(Gde.Ui.FacadeSnap.Against(0, 0, 5, 0, (_, _) => false) is null, "no building, no move");
    }
}

public static class PortRestFlightTests
{
    [Test]
    public static void AHeliWithoutPowerGlidesAndFlaresOnce()
    {
        Check.Equal(10.0, Gde.Vehicles.Autorotation.Sink(0, false));
        Check.Equal(6.0, Gde.Vehicles.Autorotation.Sink(20, false));
        var first = Gde.Vehicles.Autorotation.Flare(0, false, true, 5, 0.1);
        Check.That(first is { Left: 3.2, Used: true }, "close above the ground the pull brakes");
        Check.That(Gde.Vehicles.Autorotation.Flare(0, true, true, 5, 0.1).Left == 0, "only once");
        Check.Equal("good", Gde.Ui.LandingGuide.Advice(2, 5, 1, 2));
        Check.Equal("fast", Gde.Ui.LandingGuide.Advice(2, 5, 9, 2));
    }
}

public static class PortRestSpotTests
{
    [Test]
    public static void TheMissionHeliStandsClearOfAnother()
    {
        Check.Equal((0.0, 0.0), Gde.Aviation.HeliSpot.Find(0, 0, 0, []));
        var moved = Gde.Aviation.HeliSpot.Find(0, 0, 0, [(1, 0)]);
        Check.That(Math.Sqrt((moved.X - 1) * (moved.X - 1) + moved.Y * moved.Y) >= Gde.Aviation.HeliSpot.Clear, "clear of the other");
    }
}

public static class PortRestCounterTests
{
    [Test]
    public static void TheGoalMovesToTheDeskAtTheDoor()
    {
        Check.That(!Gde.Ui.CounterGoal.AtDesk(6, false, false), "still on the way");
        Check.That(Gde.Ui.CounterGoal.AtDesk(4, false, false), "at the door");
        Check.That(Gde.Ui.CounterGoal.AtDesk(6, false, true), "no flipping back");
        Check.That(Gde.Ui.CounterGoal.AtDesk(20, true, false), "inside");
    }
}

public static class PortRestGarageTests
{
    [Test]
    public static void TheGarageArrowGoesToTheDoorFirst()
    {
        Check.Equal((5.5, 0.0), Gde.Ui.GarageGuide.Door(0, 0, 20, 0));
        Check.That(!Gde.Ui.GarageGuide.Arrived(30, false) && Gde.Ui.GarageGuide.Arrived(8, false) && Gde.Ui.GarageGuide.Arrived(30, true), "stays on the box");
    }
}

public static class PortRestGolfTests
{
    [Test]
    public static void SirCedricHasTheHonourUntilTheOtherDoesBetter()
    {
        var round = new Gde.Activities.GolfEtiquette();
        Check.Equal("playerBetter", round.AfterHole(-1, 0.3));
        Check.That(!round.SirHasHonour && round.Stroke(0) is null, "the player goes first");
        Check.Equal("sirBetter", round.AfterHole(2, 0.3));
        Check.That(round.Stroke(0) == "order" && round.Stroke(0) is null, "one remark when hitting too early");
    }
}

public static class PortRestKartTests
{
    [Test]
    public static void TheIdealLineCutsTheBends()
    {
        var square = new (double X, double Y)[] { (0, 0), (10, 0), (10, 10), (0, 10) };
        var line = Gde.Ui.RacingLine.Of(square, 4);
        Check.That(line.Length == 4 && line[0].X > 0 && line[0].Y > 0 && line[2].X < 10, "moved inwards");
    }
}

public static class PortRestFairTests
{
    [Test]
    public static void AGoldRideGetsEverybodyCheering()
    {
        var gold = Gde.Ui.FairCrowd.Reaction(3);
        Check.That(gold.Seconds == 7 && gold.Cheer && Enumerable.Range(0, 50).All(i => Gde.Ui.FairCrowd.Joins(i, gold.Share)), "everyone");
        Check.That(!Gde.Ui.FairCrowd.Reaction(0).Cheer, "no medal, a shrug");
    }
}

public static class PortRestPlatformTests
{
    [Test]
    public static void TravellersStandRoundTheStationInTheSameSpots()
    {
        Check.Equal(Gde.Transit.PlatformRoundSystem.Spot("Zuidhorn", 2, 0, 0), Gde.Transit.PlatformRoundSystem.Spot("Zuidhorn", 2, 0, 0));
        Check.That(Gde.Transit.PlatformRoundSystem.Answer("Zuidhorn", 0) is "ok" or "search" or "machine", "a known answer");
    }
}

public static class PortRestHaulTests
{
    [Test]
    public static void ALongHaulHasLegsAndATightDeadline()
    {
        Check.Equal(Gde.Ui.FreightTrip.State.Tight, Gde.Ui.FreightTrip.Urgency(600, 500).State);
        Check.Equal(Gde.Ui.FreightTrip.State.Late, Gde.Ui.FreightTrip.Urgency(600, 700).State);
        Check.Equal((1, 1), Gde.Ui.FreightTrip.Leg(900, 100));
        Check.Equal((2, 3), Gde.Ui.FreightTrip.Leg(5400, 2000));
    }
}

public static class PortRestHomeTests
{
    [Test]
    public static void TheHomeGrowsWithTheStory()
    {
        Check.Equal("", string.Join(' ', Gde.Ui.HomeGrowth.Shown(_ => false)));
        Check.Equal("cabinet beppe", string.Join(' ', Gde.Ui.HomeGrowth.Shown(s => s is "M03" or "N3")));
    }
}

public static class PortRestIdleTests
{
    [Test]
    public static void WaitingPeopleDoSomethingNowAndThen()
    {
        var seen = Enumerable.Range(0, 400).Select(i => Gde.Ui.IdleGestures.Of(i, 1)).Distinct().Count();
        Check.That(seen >= 4, "several gestures");
        Check.Equal(Gde.Ui.IdleGestures.Of(0, Gde.Ui.IdleGestures.Lasts + 1), Gde.Ui.IdleGesture.None);
    }
}

public static class PortRestSightTests
{
    [Test]
    public static void OnlyWhoStandsBehindAnOpeningIsSeen()
    {
        var openings = new (double A, double B)[] { (-0.6, 0.6) };
        Check.That(Gde.Ui.InteriorSight.Through(openings, 0, -3, 0, 4), "straight through the door");
        Check.That(!Gde.Ui.InteriorSight.Through(openings, 0, -3, 6, 2), "behind the wall");
        Check.That(Gde.Ui.InteriorSight.Through(openings, 0, 1, 6, 2), "inside sees all");
    }
}

public static class PortRestBoatTests
{
    [Test]
    public static void TheEscapeBoatPointsAtOpenWater()
    {
        Check.Equal(0.0, Gde.Story.BoatHeading.Pick(0, 0, 0, (_, _) => true));
        // water only to the north (negative y)
        var heading = Gde.Story.BoatHeading.Pick(0, 0, 0, (x, y) => Math.Abs(x) < 1 && y <= 0.5);
        Check.That(Math.Abs(Math.Sin(heading) + 1) < 0.01, "turned to the water");
    }
}

public static class PortRestDiveTests
{
    [Test]
    public static void ADiverSinksAndComesUpWhenTheBreathIsGone()
    {
        var s = Gde.Ui.DiveState.Start;
        for (var i = 0; i < 100; i++) s = Gde.Ui.DiveRules.Step(s, true, false, 3, 0.1);
        Check.That(s.Depth == 3, "at the floor");
        for (var i = 0; i < 200; i++) s = Gde.Ui.DiveRules.Step(s, true, false, 3, 0.1);
        Check.That(s.Forced || s.Depth < 3, "out of breath, up");
    }
}

public static class PortRestBudgetTests
{
    [Test]
    public static void ThePartsFitTheFrame()
    {
        var sum = new[] { "Net", "Extras", "Tick", "World", "Fill", "Tiles", "Camera", "Sky", "Actors", "Views", "Modules", "Hud", "Sound" }.Sum(Gde.Ui.FrameBudget.Of);
        Check.That(sum <= Gde.Ui.FrameBudget.Total + 0.001, "the budgets add up to at most a frame");
        Check.Equal(2, Gde.Ui.FrameBudget.Over("Net", new float[] { 0.1f, 1, 2 }));
    }
}

public static class PortRestFarmhandTests
{
    [Test]
    public static void TheFarmhandStaysInTheField()
    {
        for (var s = 0.0; s < 4000; s += 37)
        {
            var (x, y, _) = Gde.Ui.FarmhandRules.At(100, 200, 2, s);
            Check.That(Math.Abs(x - 100) <= 71 && Math.Abs(y - 200) <= 71, "inside the field");
        }
        Check.That(Gde.Ui.FarmhandRules.Works(9) && !Gde.Ui.FarmhandRules.Works(22), "works by day");
    }
}

public static class PortRestFieldTests
{
    [Test]
    public static void AFieldMovesAwayFromADitch()
    {
        Func<double, double, bool> ditch = (x, _) => x is > 20 and < 23;
        var at = Gde.SideJobs.FieldSite.Find(new Gde.Core.WorldPos(0, 0), 60, 4, ditch);
        Check.That(Gde.SideJobs.FieldSite.Free(at, 60, 4, ditch), "free of the ditch");
    }
}

public static class PortRestFurnitureTests
{
    [Test]
    public static void TheModelsFitTheirItems()
    {
        var models = Gde.Ui.FurnitureModel.Read(File.ReadAllText(Path.Combine(ActivityBed.Root(), "data-src", "interiors", "meubels.json")));
        foreach (var model in models.Values)
        {
            Check.That(model.Indices.All(i => i < model.Count), "indices in range");
            for (var i = 0; i < model.Count; i++)
            {
                var (a, y, c, _) = model.Corner(i, 2, 1, 1);
                Check.That(Math.Abs(a) <= 1.001 && y is >= 0 and <= 1.001 && Math.Abs(c) <= 0.501, "inside the item");
            }
        }
        // the back of the chair ends up at the back
        var chair = models["chair"];
        var back = Enumerable.Range(0, chair.Count).Select(i => chair.Corner(i, 1, 1, 1)).Where(p => p.Y > 0.8).Average(p => p.C);
        Check.That(back < 0, "the back is at -z");
    }
}

public static class PortRestHallTests
{
    [Test]
    public static void TheHallCanBeWalkedFromArrivalToExit()
    {
        Check.That(Gde.Ui.GaragePlan.Free(Gde.Ui.GaragePlan.Arrive.U, Gde.Ui.GaragePlan.Arrive.V, Gde.Ui.GaragePlan.Bays), "arrival is free in a full garage");
        for (var u = Gde.Ui.GaragePlan.Arrive.U; u > 1; u -= 0.25) Check.That(Gde.Ui.GaragePlan.Free(u, -8, Gde.Ui.GaragePlan.Bays), "the aisle is open");
        Check.That(Gde.Ui.GaragePlan.Exit(1, -3), "the exit zone");
        var (bu, bv) = Gde.Ui.GaragePlan.Bay(0);
        Check.That(!Gde.Ui.GaragePlan.Free(bu, bv, 1), "a parked car is in the way");
    }
}

public static class PortRestGarageLevelTests
{
    [Test]
    public static void APremiumPartNeedsABigGarage()
    {
        Check.Equal(2, Gde.Economy.GarageLevels.Tier(60));
        var seen = Enumerable.Range(0, 200).Select(i => Gde.Economy.GarageLevels.Of(i * 37, i * 11)).Distinct().Count();
        Check.Equal(3, seen);
    }
}

public static class PortRestFarmStaffTests
{
    [Test]
    public static void TheHandsHaveTheirOwnNamesAndRates()
    {
        Check.That(new Gde.Economy.FarmWorker(0, 1).Name != new Gde.Economy.FarmWorker(12, 1).Name, "names differ");
        Check.Equal(95L, Gde.Economy.FarmStaffSystem.Wage(2));
        Check.Equal(60d, Gde.Economy.FarmStaffSystem.Capacity(3));
    }
}

public static class PortRestFarmDriveTests
{
    [Test]
    public static void AMachineCoversTheRowsFasterThanAWalker()
    {
        var walker = Gde.Ui.FarmhandRules.At(0, 0, 4, 10);
        var machine = Gde.Ui.FarmhandRules.At(0, 0, 4, 10, Gde.Ui.FarmhandRules.DrivePace);
        Check.That(machine.X > walker.X, "further along the first row");
    }
}
