using System.Text.Json;
using Gde.Linked.Audio;

namespace Gde.Tests;

/// <summary>What the rain sounds like where the ears are: the pure mix.</summary>
public static class RainMixTests
{
    private static RainLevels At(RainScene scene, double rain = 0.8) => RainMix.For(rain, scene);
    private static readonly RainLayer[] All = [.. Enum.GetValues<RainLayer>().Where(l => l != RainLayer.Count)];

    [Test]
    public static void ADryDayIsSilentEverywhere()
    {
        foreach (var spot in Enum.GetValues<RainSpot>())
        {
            var levels = At(new RainScene { Spot = spot, Window = 1, Door = 1, Canvas = 1, Umbrella = 1, Water = 1, ParkedCar = 1, Pool = 1 }, 0);
            Check.That(All.All(l => levels[l] == 0) && levels.DripEvery == 0, $"dry {spot}");
        }
    }

    [Test]
    public static void EveryPlaceHasItsOwnSurface()
    {
        (RainSpot Spot, RainLayer Layer)[] own =
        [
            (RainSpot.Car, RainLayer.CarRoof), (RainSpot.Cab, RainLayer.CabRoof), (RainSpot.Boat, RainLayer.Boat),
            (RainSpot.Plane, RainLayer.Window), (RainSpot.Outside, RainLayer.Street),
        ];
        foreach (var (spot, layer) in own) Check.That(At(new RainScene { Spot = spot })[layer] > 0.1, $"{spot} has {layer}");
        Check.That(At(new RainScene { Spot = RainSpot.Car })[RainLayer.Street] == 0, "no paving in a car");
        Check.That(At(new RainScene { Canvas = 1 })[RainLayer.Canvas] > 0.15 && At(new RainScene { Canvas = 20 })[RainLayer.Canvas] == 0, "a stall is heard close by");
        Check.That(At(new RainScene { Umbrella = 0.5 })[RainLayer.Umbrella] > 0.15, "an umbrella");
        Check.That(At(new RainScene { Water = 3 })[RainLayer.Water] > 0.15 && At(new RainScene())[RainLayer.Water] == 0, "on water");
        Check.That(At(new RainScene { ParkedCar = 1 })[RainLayer.Metal] > 0.1, "on the roof of a parked car");
        Check.That(At(new RainScene { Spot = RainSpot.Car, Speed = 25 })[RainLayer.Window] > At(new RainScene { Spot = RainSpot.Car })[RainLayer.Window], "driving hits the glass harder");
    }

    [Test]
    public static void TheStreetDiffersByWhatIsRoundIt()
    {
        var square = At(new RainScene());
        var alley = At(new RainScene { Narrow = 1 });
        var tree = At(new RainScene { Tree = 0.5 });
        var passage = At(new RainScene { Passage = true });
        Check.That(alley[RainLayer.Gutter] > square[RainLayer.Gutter] * 2, "gutters in an alley");
        Check.That(tree[RainLayer.Shower] < square[RainLayer.Shower] && tree.DripEvery < square.DripEvery, "under a tree less rain and more drips");
        Check.That(passage[RainLayer.Shower] < square[RainLayer.Shower] * 0.5 && passage.CutoffHz < 5000, "under a roof it is muffled");
        Check.That(At(new RainScene { Height = 120 })[RainLayer.Street] == 0, "from the air the paving is not heard");
    }

    [Test]
    public static void IndoorsFollowsWindowsDoorsAndRoof()
    {
        RainScene Room() => new() { Spot = RainSpot.Room, Depth = 3 };
        var outside = At(new RainScene());
        var closed = At(Room());
        var window = At(Room() with { Window = 0.5 });
        var door = At(Room() with { Door = 0.5 });
        var deep = At(Room() with { Depth = 20 });
        Check.That(closed[RainLayer.Shower] < outside[RainLayer.Shower] * 0.25 && closed.CutoffHz < 1000, "muffled through the walls");
        Check.That(closed[RainLayer.Window] == 0 && window[RainLayer.Window] > 0.25, "ticking on the glass near a window");
        Check.That(door[RainLayer.Shower] > closed[RainLayer.Shower] * 4 && door.CutoffHz > 10000, "an open door lets it in");
        Check.That(deep[RainLayer.Shower] < closed[RainLayer.Shower] && deep[RainLayer.Roof] < 0.01, "almost silent deep inside");
        Check.That(At(Room() with { UnderRoof = true })[RainLayer.Roof] > closed[RainLayer.Roof] * 3, "drumming under the roof");
        Check.That(At(Room() with { ThinRoof = true })[RainLayer.Metal] > 0.15, "a shed");
        var cellar = At(new RainScene { Spot = RainSpot.Cellar });
        Check.That(All.All(l => cellar[l] < 0.02) && cellar.CutoffHz < 500, "a cellar");
        Check.That(At(new RainScene { Spot = RainSpot.Hall })[RainLayer.Roof] > 0.1, "on the roof of a hall");
    }

    [Test]
    public static void AfterTheShowerItDripsAndRunsOn()
    {
        var after = At(new RainScene { Wet = 0.9, Narrow = 0.5 }, 0);
        Check.That(after[RainLayer.Shower] == 0 && after[RainLayer.Street] == 0, "the sky is dry");
        Check.That(after[RainLayer.AfterGutter] > 0.05 && after.DripEvery is > 0 and < 5, "gutters and drips");
        Check.Equal(0.0, At(new RainScene { Wet = 0 }, 0).DripEvery);
    }

    [Test]
    public static void TheLevelsMoveSmoothlyAndStayInBounds()
    {
        foreach (var spot in Enum.GetValues<RainSpot>())
        {
            var last = At(new RainScene { Spot = spot }, 0);
            for (var i = 1; i <= 200; i++)
            {
                var scene = new RainScene { Spot = spot, Window = i / 20.0, Door = i / 20.0, Canvas = i / 20.0, Water = i / 5.0 };
                var now = At(scene, i / 200.0);
                foreach (var l in All) Check.That(now[l] is >= 0 and <= 0.6 && (i == 1 || Math.Abs(now[l] - last[l]) < 0.06), $"{spot} {l} at step {i}");
                last = now;
            }
        }
        Check.That(All.All(l => RainMix.For(double.NaN, new RainScene())[l] == 0), "nonsense is dry");
    }

    [Test]
    public static void AFilmNamesItsSpot()
    {
        foreach (var word in "straat plein water raam binnen deur zolder schuur hal kelder auto bus boot vliegtuig paraplu tent".Split(' '))
            Check.That(RainMix.Named(word) is not null, word);
        Check.That(RainMix.Named(null) is null && RainMix.Named("maan") is null, "no word, no spot");
    }

    [Test]
    public static void EveryLayerHasARecording()
    {
        var audio = Path.Combine(RulesSource.Repo, "game", "audio", "sfx");
        using var sfx = JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "audio", "sfx.json")));
        foreach (var name in "motregen bui plens straat goot plassen water dak raam auto busdak boot tent paraplu blik nadrup sis_0 sis_1 sis_2".Split(' '))
            Check.That(File.Exists(Path.Combine(audio, $"regen_{name}.ogg")) && sfx.RootElement.TryGetProperty("regen_" + name, out _), name);
    }
}
