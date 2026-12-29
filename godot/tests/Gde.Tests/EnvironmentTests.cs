using System.Text.Json;
using Gde.Core;
using Gde.Environment;

namespace Gde.Tests;

// The game namespace Gde.Environment hides System.Environment inside Gde.*; the test harness uses it.
internal static class Environment
{
    public static string? GetEnvironmentVariable(string name) => System.Environment.GetEnvironmentVariable(name);
}

public static class EnvironmentTests
{
    private static (Simulation Sim, ClockSystem Clock, WeatherSystem Weather) Game(int players = 1, ulong seed = 3)
    {
        var sim = new Simulation(seed);
        var clock = new ClockSystem();
        var weather = new WeatherSystem(clock, seed);
        sim.Add(clock);
        sim.Add(weather);
        for (var i = 1; i <= players; i++) sim.Join(new PlayerId(i), "p" + i);
        return (sim, clock, weather);
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    private static readonly PlayerId One = new(1), Two = new(2), Three = new(3);

    [Test]
    public static void ADayLasts1440SecondsAndNightsRunFaster()
    {
        for (var h = 0.0; h < 24; h += 0.25) Check.That(Math.Abs(DayClock.ToHour(DayClock.ToDaySeconds(h)) - h) < 1e-9, $"roundtrip {h}");
        var night = DayClock.ToDaySeconds(3) - DayClock.ToDaySeconds(2);
        var noon = DayClock.ToDaySeconds(13) - DayClock.ToDaySeconds(12);
        Check.That(Math.Abs(night - 24) < 1e-9 && noon > 60, $"night {night} noon {noon}");
    }

    [Test]
    public static void SummerSunIsHighAtNoonAndDownAtOne()
    {
        var declination = Calendar.SunDeclinationDegrees(1);
        Check.That(Sun.ElevationDegrees(12, declination) > 45, "noon");
        Check.That(Sun.NightFactor(Sun.ElevationDegrees(1, declination)) > Sun.NightOn, "night");
        Check.Equal(DayPart.Day, Sun.Part(12, Sun.ElevationDegrees(12, declination)));
        Check.Equal(Calendar.SunDeclinationDegrees(19), Calendar.SunDeclinationDegrees(200), "nazomer holds");
    }

    [Test]
    public static void TheSunStandsWhereItDoesAboveGroningen()
    {
        static (double Elevation, double Bearing, (double X, double Y, double Z) Towards) At(double hour, double declination)
        {
            var elevation = Sun.ElevationDegrees(hour, declination);
            var bearing = Sun.BearingDegrees(Sun.HourAngle(Sun.SolarHour(hour)), declination);
            return (elevation, bearing, Sun.Towards(bearing, elevation));
        }
        // the longest day, outside the game calendar: 60 degrees high in the south
        var june = At(13.62, 23.44);
        Check.That(Math.Abs(june.Elevation - 60.2) < 0.5 && Math.Abs(june.Bearing - 180) < 0.5, $"june noon {june.Elevation} {june.Bearing}");
        // the first game day, 14 August, in summer time: highest about 13:37, so shadows point north (-z)
        var declination = Calendar.SunDeclinationDegrees(1);
        var noon = At(13.62, declination);
        Check.That(Math.Abs(noon.Elevation - 51.2) < 1 && noon.Towards.Z > 0, $"noon {noon.Elevation}");
        Check.That(noon.Elevation > At(12, declination).Elevation && noon.Elevation > At(15.2, declination).Elevation, "highest");
        // up about 06:12 in the north east, down about 21:03 in the north west
        var rise = At(6.2, declination);
        var set = At(21.05, declination);
        Check.That(Math.Abs(rise.Elevation) < 1.5 && rise.Bearing is > 45 and < 80, $"sunrise {rise.Elevation} {rise.Bearing}");
        Check.That(Math.Abs(set.Elevation) < 1.5 && set.Bearing is > 280 and < 315, $"sunset {set.Elevation} {set.Bearing}");
        // in the morning the light comes from the east, so shadows point west
        Check.That(At(9, declination).Towards.X > 0.5 && At(18, declination).Towards.X < -0.5, "east and west swapped");
        // street lamps and windows follow the height of the sun
        Check.Equal(0.0, Sun.NightFactor(At(19, declination).Elevation), "lamps before sunset");
        Check.That(Sun.NightFactor(At(22, declination).Elevation) > Sun.NightOn, "no lamps after dusk");
        Check.That(Sun.NightFactor(At(5, declination).Elevation) > Sun.NightOn, "no lamps before dawn");
        Check.Equal(0.0, Sun.NightFactor(At(7, declination).Elevation), "lamps after sunrise");
    }

    [Test]
    public static void CalendarMatchesTheStory()
    {
        Check.Equal(5, Calendar.WeekdayOf(1), "day 1 is a Friday");
        Check.Equal("ontzet", Calendar.Special(Calendar.OntzetDay)!.Id);
    }

    [Test]
    public static void MidnightBringsTheNextDayWithinStoryBounds()
    {
        var (sim, clock, _) = Game();
        Run(sim, DayClock.DaySeconds);
        Check.Equal(2, clock.Day);
        clock.StageHour(23.99);
        clock.SetStoryBounds(2, 2, new SimContext(sim));
        Run(sim, 5);
        Check.Equal(2, clock.Day);
    }

    [Test]
    public static void SleepingAloneSkipsAtOnce()
    {
        var (sim, clock, _) = Game();
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 8));
        sim.Step();
        Check.Equal(2, clock.Day);
        Check.That(Math.Abs(clock.Hour - 8) < 0.01, $"hour {clock.Hour}");
        Check.That(sim.LastEvents.OfType<TimeSkipped>().Single().FromDay == 1, "event");
    }

    [Test]
    public static void LogicFixNobodyGoesToBedWhileThePoliceLook()
    {
        var (sim, clock, _) = Game();
        clock.SleepRefused = _ => new TextKey("env.skip.refused_police");
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 8));
        sim.Step();
        Check.Equal(1, clock.Day);
        Check.That(sim.LastEvents.OfType<TimeSkipRefused>().Any(), "no refusal");
    }

    [Test]
    public static void WaitingUntilLaterTodayKeepsTheDay()
    {
        var (sim, clock, _) = Game();
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Wait, 22));
        sim.Step();
        Check.Equal(1, clock.Day);
        Check.That(Math.Abs(clock.Hour - 22) < 0.01, $"hour {clock.Hour}");
    }

    [Test]
    public static void SkippingIsAGroupVote()
    {
        var (sim, clock, _) = Game(players: 3);
        sim.Enqueue(new ProposeTimeSkipCommand(Two, SkipKind.Sleep, 8));
        sim.Step();
        var id = clock.OpenProposal;
        Check.That(id != 0 && clock.Day == 1, "waits for the others");
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 9));
        sim.Step();
        Check.Equal(id, clock.OpenProposal);
        sim.Enqueue(new AnswerTimeSkipCommand(One, id, false));
        sim.Enqueue(new AnswerTimeSkipCommand(Three, id, false));
        sim.Step();
        Check.That(clock.OpenProposal == 0 && clock.Day == 1, "two against one is no");

        sim.Enqueue(new ProposeTimeSkipCommand(Two, SkipKind.Sleep, 8));
        sim.Step();
        sim.Enqueue(new AnswerTimeSkipCommand(Three, clock.OpenProposal, true));
        sim.Step();
        Check.Equal(2, clock.Day);
    }

    [Test]
    public static void SilenceIsNoAndATieIsForTheProposer()
    {
        var (sim, clock, _) = Game(players: 4);
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Wait, 22));
        Run(sim, ClockSystem.VoteSeconds + 1);
        Check.That(clock.OpenProposal == 0 && clock.Hour < 19, "one of four is not enough");
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Wait, 22));
        sim.Step();
        sim.Enqueue(new AnswerTimeSkipCommand(Two, clock.OpenProposal, true));
        sim.Step();
        Check.That(clock.Hour > 21.9, "two of four is yes");
    }

    [Test]
    public static void PlayersLeavingAreNotCounted()
    {
        var (sim, clock, _) = Game(players: 3);
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Wait, 22));
        sim.Step();
        sim.Leave(Two);
        sim.Step();
        Check.That(clock.Hour > 21.9, "one of two left is a tie for the proposer");
        sim.Join(Two, "p2");
        sim.Enqueue(new ProposeTimeSkipCommand(Two, SkipKind.Sleep, 8));
        sim.Step();
        sim.Leave(Two);
        sim.Step();
        Check.That(clock.OpenProposal == 0 && clock.Day == 1, "the proposer left");
    }

    [Test]
    public static void SameSeedSameWeatherAndSaveContinuesIt()
    {
        var a = Game(seed: 9);
        var b = Game(seed: 9);
        Run(a.Sim, 700);
        Run(b.Sim, 700);
        Check.Equal(a.Weather.Save().ToJsonString(), b.Weather.Save().ToJsonString());
        var c = Game(seed: 1);
        c.Sim.Load(JsonNodeRoundTrip(a.Sim.Save()));
        Run(a.Sim, 300);
        Run(c.Sim, 300);
        Check.Equal(a.Weather.Save().ToJsonString(), c.Weather.Save().ToJsonString(), "weather");
        Check.Equal(a.Clock.Save().ToJsonString(), c.Clock.Save().ToJsonString(), "clock");
    }

    private static System.Text.Json.Nodes.JsonObject JsonNodeRoundTrip(System.Text.Json.Nodes.JsonObject save) =>
        System.Text.Json.Nodes.JsonNode.Parse(save.ToJsonString())!.AsObject();

    [Test]
    public static void OpenVoteSurvivesSaving()
    {
        var a = Game(players: 3);
        a.Sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 8));
        a.Sim.Step();
        var b = new ClockSystem();
        b.Load(System.Text.Json.Nodes.JsonNode.Parse(a.Clock.Save().ToJsonString())!);
        Check.Equal(a.Clock.OpenProposal, b.OpenProposal);
    }

    [Test]
    public static void AllWeatherIsSummerAndShowersHappen()
    {
        var wet = false;
        for (var day = 1; day <= 60; day++)
        for (var hour = 0.0; hour < 24; hour += 0.5)
        {
            var layer = Summer.Layer(day, hour, Calendar.SunDeclinationDegrees(day));
            Check.That(layer.TempC >= Summer.MinTempC && layer.Rain <= Summer.MaxRain, $"day {day} hour {hour}");
            wet |= layer.Rain > 0.3;
        }
        Check.That(wet, "no shower in 60 days");
    }

    [Test]
    public static void RegionsAndRoadGrip()
    {
        Check.Equal(Region.Stad, WeatherSystem.RegionAt(10, 10));
        Check.Equal(Region.Noord, WeatherSystem.RegionAt(0, -20000));
        Check.Equal(Region.Oost, WeatherSystem.RegionAt(20000, 100));
        var (_, _, weather) = Game();
        Check.Equal(1.0, weather.RoadGrip(0, 0, Surface.Asphalt));
    }

    [Test]
    public static void ClockAndWeatherDoNotAllocatePerTick()
    {
        var (sim, _, weather) = Game(players: 2);
        Run(sim, 2);
        var context = new SimContext(sim);
        var clock = new ClockSystem();
        var quiet = new WeatherSystem(clock, 4);
        quiet.Tick(context);
        Check.Equal(0L, Check.Allocated(() =>
        {
            clock.Tick(context);
            quiet.Tick(context);
            _ = weather.At(100, 100);
        }));
    }

    [Test]
    public static void EveryTextKeyIsInTheDutchTable()
    {
        var root = TransitTests.Root();
        using var table = JsonDocument.Parse(File.ReadAllText(Path.Combine(root, "godot", "text", "environment.nl.json")));
        bool Has(TextKey key) => table.RootElement.TryGetProperty(key.Id, out _);
        foreach (var day in SpecialDay.All)
            Check.That(Has(day.Name) && (!day.HasCard || (Has(day.CardTitle) && Has(day.CardBody))), day.Id);
        foreach (var kind in Enum.GetNames<WeatherKind>()) Check.That(Has(new TextKey("env.weather." + kind.ToLowerInvariant())), kind);
    }
}
