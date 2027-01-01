namespace Gde.Game.Audio;

/// <summary>Where the ears are, for the rain.</summary>
public enum RainSpot : byte { Outside, Room, Hall, Cellar, Car, Cab, Boat, Plane, OpenRide }

/// <summary>The layers of the rain. Those before <see cref="Roof"/> fall outside and are muffled through walls.</summary>
public enum RainLayer : byte
{
    Light, Shower, Pour, Street, Gutter, Puddle, Water,
    Roof, Window, CarRoof, CabRoof, Boat, Canvas, Umbrella, Metal, AfterGutter, Count,
}

/// <summary>What is round the ears when it rains. Distances in metres; <see cref="Far"/> means none.</summary>
public sealed record RainScene
{
    public const double Far = 1000;
    public RainSpot Spot { get; init; }
    /// <summary>How wet the ground is and how full the puddles stand, 0..1: they outlast the shower.</summary>
    public double Wet { get; init; }
    public double Pool { get; init; }
    /// <summary>Indoors: to the nearest window and the nearest open outside door, and how far in from the facade.</summary>
    public double Window { get; init; } = Far;
    public double Door { get; init; } = Far;
    public double Depth { get; init; }
    /// <summary>The roof is right overhead (top floor, attic, one storey), and whether it is of metal or glass (shed, garage, greenhouse).</summary>
    public bool UnderRoof { get; init; }
    public bool ThinRoof { get; init; }
    /// <summary>Outdoors: 0 an open square, 1 walls close on both sides.</summary>
    public double Narrow { get; init; }
    public bool Passage { get; init; }
    public double Tree { get; init; } = Far;
    /// <summary>A market stall, tent or café parasol.</summary>
    public double Canvas { get; init; } = Far;
    public double BusShelter { get; init; } = Far;
    public double Umbrella { get; init; } = Far;
    public double ParkedCar { get; init; } = Far;
    public double Water { get; init; } = Far;
    /// <summary>Speed of the own vehicle in m/s.</summary>
    public double Speed { get; init; }
    /// <summary>Height of the ears above the ground: from high up the street is not heard.</summary>
    public double Height { get; init; } = 1.7;
}

/// <summary>Levels of the rain layers (0..1), the low pass on what falls outside, and how often a single drop is heard.</summary>
public struct RainLevels
{
    public const double Open = 20000;
    /// <summary>Seconds between two drips close by; 0 is none.</summary>
    public double DripEvery;
    public double CutoffHz;
    private Layers _layers;

    [System.Runtime.CompilerServices.InlineArray((int)RainLayer.Count)]
    private struct Layers { private double _first; }

    public double this[RainLayer layer]
    {
        readonly get => _layers[(int)layer];
        set => _layers[(int)layer] = value;
    }
}

/// <summary>What the rain sounds like where the ears are. Pure: every player works out their own.</summary>
public static class RainMix
{
    private static double Smooth(double a, double b, double x)
    {
        var t = Math.Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }

    // 1 closer than `full`, 0 beyond `none`, gliding in between
    private static double Near(double distance, double full, double none) => 1 - Smooth(full, none, distance);

    public static RainLevels For(double rain, RainScene scene)
    {
        var r = double.IsFinite(rain) ? Math.Clamp(rain, 0, 1) : 0;
        var levels = new RainLevels { CutoffHz = RainLevels.Open };
        // how hard it comes down on a surface: from nothing, quickly audible, then rising with the shower
        var hit = Smooth(0, 0.12, r) * (0.4 + 0.6 * r);
        // what runs and drips once it has stopped
        var after = Math.Clamp(scene.Wet, 0, 1) * (1 - Smooth(0.02, 0.15, r));
        var running = Math.Max(r, after * 0.7);
        var loops = Mix.Rain(r);
        var speed = Math.Clamp(Math.Abs(scene.Speed) / 30, 0, 1);

        void Sky(ref RainLevels l, double share)
        {
            l[RainLayer.Light] = loops.Light * 0.26 * share;
            l[RainLayer.Shower] = loops.Shower * 0.28 * share;
            l[RainLayer.Pour] = loops.Pour * 0.3 * share;
        }

        switch (scene.Spot)
        {
            case RainSpot.Outside or RainSpot.OpenRide:
            {
                var tree = Near(scene.Tree, 1.5, 4.5);
                var canvas = Near(scene.Canvas, 1.5, 9);
                var shelter = Near(scene.BusShelter, 1, 6);
                var car = Near(scene.ParkedCar, 1.5, 7);
                // under a roof or a crown the open sky is further off
                var under = scene.Passage ? 1 : Math.Max(tree * 0.5, Math.Max(Near(scene.BusShelter, 1.2, 2.5), Near(scene.Canvas, 1.5, 2.8)) * 0.7);
                var ground = 1 - Smooth(8, 45, scene.Height);
                var narrow = Math.Clamp(scene.Narrow, 0, 1);
                Sky(ref levels, (1 - 0.6 * under) * (1 - 0.2 * narrow));
                levels[RainLayer.Street] = hit * 0.24 * (1 - 0.5 * under) * ground;
                levels[RainLayer.Gutter] = (hit * (0.04 + 0.2 * narrow) + after * (0.05 + 0.1 * narrow)) * ground;
                levels[RainLayer.AfterGutter] = after * (0.08 + 0.16 * narrow) * ground;
                levels[RainLayer.Puddle] = hit * Math.Clamp(scene.Pool, 0, 1) * 0.18 * ground;
                levels[RainLayer.Water] = hit * 0.3 * Near(scene.Water, 4, 35) * ground;
                levels[RainLayer.Canvas] = hit * 0.34 * canvas;
                levels[RainLayer.Umbrella] = hit * 0.3 * Near(scene.Umbrella, 0.8, 4);
                levels[RainLayer.Metal] = hit * 0.22 * Math.Max(car, shelter) * ground;
                if (scene.Passage) levels.CutoffHz = 2200;
                var dripping = Math.Max(tree, Math.Max(shelter, canvas));
                levels.DripEvery = after > 0.1 ? (dripping > 0.3 ? 0.5 : 1.4) / Math.Min(1, after * 1.5)
                    : r > 0.1 ? (dripping > 0.3 ? 0.9 : 3) : 0;
                break;
            }
            case RainSpot.Room or RainSpot.Hall:
            {
                var hall = scene.Spot == RainSpot.Hall;
                var door = Near(scene.Door, 1, 8);
                var window = Near(scene.Window, 0.8, 6);
                var deep = Smooth(2, 14, scene.Depth);
                // through the walls little of the sky is left; an open door lets it in
                var walls = (hall ? 0.16 : 0.15) * (1 - 0.75 * deep);
                Sky(ref levels, walls + (0.8 - walls) * door);
                var cutoff = 650 + 250 * window;
                levels.CutoffHz = cutoff * Math.Pow(16000 / cutoff, door);
                levels[RainLayer.Street] = hit * 0.2 * door;
                levels[RainLayer.Gutter] = running * 0.14 * Math.Max(door, window * 0.3);
                levels[RainLayer.AfterGutter] = after * 0.14 * Math.Max(door, window * 0.25);
                levels[RainLayer.Puddle] = hit * Math.Clamp(scene.Pool, 0, 1) * 0.1 * door;
                levels[RainLayer.Window] = hit * 0.4 * window;
                levels[RainLayer.Roof] = hit * (hall ? 0.22 : scene.UnderRoof ? 0.32 : 0.07 * (1 - deep));
                levels[RainLayer.Metal] = scene.ThinRoof ? hit * 0.3 : hall ? hit * 0.06 : 0;
                levels.DripEvery = after > 0.1 && door > 0.3 ? 1.5 : 0;
                break;
            }
            case RainSpot.Cellar:
                Sky(ref levels, 0.03);
                levels[RainLayer.Roof] = hit * 0.02;
                levels.CutoffHz = 350;
                break;
            case RainSpot.Car:
                Sky(ref levels, 0.08);
                levels.CutoffHz = 900;
                levels[RainLayer.CarRoof] = r * 0.34;
                // the faster, the harder it hits the glass
                levels[RainLayer.Window] = hit * (0.08 + 0.18 * speed);
                break;
            case RainSpot.Cab:
                Sky(ref levels, 0.08);
                levels.CutoffHz = 1000;
                levels[RainLayer.CabRoof] = r * 0.34;
                levels[RainLayer.Window] = hit * (0.12 + 0.18 * speed);
                break;
            case RainSpot.Boat:
                Sky(ref levels, 0.5);
                levels.CutoffHz = 9000;
                levels[RainLayer.Boat] = r * 0.34;
                levels[RainLayer.Water] = hit * 0.26;
                break;
            case RainSpot.Plane:
                Sky(ref levels, 0.04);
                levels.CutoffHz = 800;
                levels[RainLayer.CabRoof] = hit * 0.14;
                levels[RainLayer.Window] = hit * (0.14 + 0.26 * Math.Clamp(Math.Abs(scene.Speed) / 60, 0, 1));
                break;
        }
        return levels;
    }

    /// <summary>The spot that a film names for a shot ("straat", "binnen", "auto", ...), or null for a word that is none.</summary>
    public static RainScene? Named(string? hear) => hear switch
    {
        "straat" => new RainScene { Narrow = 0.4, Canvas = 5, ParkedCar = 4 },
        "plein" => new RainScene(),
        "water" => new RainScene { Water = 3 },
        "raam" => new RainScene { Spot = RainSpot.Room, Window = 0.8, Depth = 1 },
        "binnen" => new RainScene { Spot = RainSpot.Room, Window = 3, Depth = 4 },
        "deur" => new RainScene { Spot = RainSpot.Room, Door = 1.5, Window = 3, Depth = 2 },
        "zolder" => new RainScene { Spot = RainSpot.Room, Window = 3, Depth = 3, UnderRoof = true },
        "schuur" => new RainScene { Spot = RainSpot.Room, Depth = 3, UnderRoof = true, ThinRoof = true },
        "hal" => new RainScene { Spot = RainSpot.Hall, Window = 6, Depth = 8 },
        "kelder" => new RainScene { Spot = RainSpot.Cellar },
        "auto" => new RainScene { Spot = RainSpot.Car },
        "bus" => new RainScene { Spot = RainSpot.Cab },
        "boot" => new RainScene { Spot = RainSpot.Boat },
        "vliegtuig" => new RainScene { Spot = RainSpot.Plane },
        "paraplu" => new RainScene { Umbrella = 0.5 },
        "tent" => new RainScene { Canvas = 1 },
        _ => null,
    };
}
