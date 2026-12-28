using Gde.Core;
using Gde.Linked.Craft;

namespace Gde.Tests;

public static class RestTests
{
    [Test]
    public static void ThePigeonReadsDirectionAndDistanceInWords()
    {
        Check.Equal("ahead", PigeonGuide.Direction(0, 0, 0, 10, 0));
        Check.Equal("behind", PigeonGuide.Direction(0, 0, 0, -10, 0));
        Check.Equal("right", PigeonGuide.Direction(0, 0, 0, 0, 10));
        Check.Equal("45 m", PigeonGuide.Distance(43));
        Check.Equal("1,2 km", PigeonGuide.Distance(1234));
    }

    [Test]
    public static void APigeonLandsWalksPecksAndReportsATarget()
    {
        var pigeons = new PigeonSystem();
        var target = new PigeonTarget("k", PigeonSystem.Feeder.X, PigeonSystem.Feeder.Y, 40);
        pigeons.Targets = _ => ("pigeon:test", [target]);
        var sim = new Gde.Core.Simulation();
        sim.Add(pigeons);
        var me = new PlayerId(1);
        sim.Join(me, "a").Position = new WorldPos(PigeonSystem.Feeder.X, PigeonSystem.Feeder.Y);
        sim.Enqueue(new PigeonMode(me, true));
        sim.Step();
        sim.Enqueue(new PigeonControl(me, 0, -1, false));
        var signals = 0;
        for (var i = 0; i < 60 && !pigeons.Of(me)!.Grounded; i++) { sim.Step(); signals += sim.LastEvents.OfType<Gde.Story.StorySignal>().Count(); }
        var bird = pigeons.Of(me)!;
        Check.That(bird.Grounded, "diving down does not land");
        sim.Enqueue(new PigeonControl(me, 0, 0, false));
        (bird.X, bird.Y) = PigeonSystem.Feeder;
        for (var i = 0; i < 30; i++) { sim.Step(); signals += sim.LastEvents.OfType<Gde.Story.StorySignal>().Count(); }
        Check.Equal(1, signals, "the target reports once");
        sim.Enqueue(new PigeonControl(me, 0, 0, true));
        sim.Step();
        Check.Equal(1, bird.Fries);
    }

    [Test]
    public static void TheNoiseMapKnowsTheRoadsOfTheProvince()
    {
        var map = Gde.Linked.Audio.NoiseMap.Parse(File.ReadAllBytes(Path.Combine(RulesSource.Repo, "godot", "data-src", "noise_lden.bin")));
        var loudest = 0.0;
        for (var x = -5000; x <= 5000; x += 250)
            for (var y = -5000; y <= 5000; y += 250)
                loudest = Math.Max(loudest, map.Levels(x, y, 12).Traffic);
        Check.That(loudest > 0.5, "no busy road around the city");
        Check.Equal(30.0, map.Decibel("weg", 10_000_000, 0));
    }

    [Test]
    public static void RoomsBrakesAndTrimsHaveTheirLevels()
    {
        Check.That(Gde.Linked.Audio.Soundscape.RoomTone("kerk").MusicHz < Gde.Linked.Audio.Soundscape.RoomTone(null).MusicHz, "a church muffles");
        Check.Equal(0.0, Gde.Linked.Audio.Soundscape.Brake(0, true, 0.5, 0.1));
        Check.Equal(1.0, Gde.Linked.Audio.Soundscape.Brake(0, true, 5, 0.1));
        Check.That(Gde.Linked.Audio.SampleTrim.Of("weegbrug_klik") > 1, "trim of a quiet recording");
        Check.Equal(1.0, Gde.Linked.Audio.SampleTrim.Of("onbekend"));
    }
}
