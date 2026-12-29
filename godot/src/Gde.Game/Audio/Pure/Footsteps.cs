using Gde.Core;

namespace Gde.Game.Audio;

public readonly record struct FootStep(double Gain, double Rate, bool Running);

/// <summary>What the walker's body is doing; only feet on the ground make steps.</summary>
public enum FootMode { Ground, Air, Swim, Climb }

public enum FootKind { Step, Jump, Land, Stroke, ClimbOut }

public readonly record struct FootEvent(FootKind Kind, double Gain = 1, bool Running = false);

/// <summary>Rhythm and recordings of footsteps (footfeel.js, sfx/steps.js). Pure; one per walker.</summary>
public sealed class FootstepClock
{
    private const int Variants = 6;
    private const double Teleport = 5;
    private WorldPos? _last;
    private double _phase, _since;
    private int _previous = -1;
    private FootMode _mode;
    private double _air, _stroke;

    /// <summary>A drop off a kerb is no landing; a jump is this long in the air or longer.</summary>
    private const double LandAfter = 0.18;

    public static double Stride(double speed, bool crouch) =>
        crouch ? 0.55 : Math.Max(0.4, speed / (2 * Math.Min(2.1, 0.42 + 0.3 * speed)));

    /// <summary>Forgets where the feet were: after getting in a vehicle or being moved.</summary>
    public void Reset() => (_last, _phase, _since, _mode, _air, _stroke) = (null, 0, 0, FootMode.Ground, 0, 0);

    /// <summary>
    /// Call every frame with where the walker stands; a step when a foot comes down. Frames without movement in between
    /// (positions that update slower than the screen) do not count as standing still.
    /// </summary>
    public FootStep? Tick(WorldPos position, double delta, bool crouch = false)
    {
        if (_last is not { } from || !(delta > 0))
        {
            (_last, _since) = (position, 0);
            return null;
        }
        var moved = from.DistanceTo(position);
        _since += delta;
        if (moved < 1e-4 && _since < 0.1) return null;
        var speed = moved / _since;
        (_last, _since) = (position, 0);
        if (moved > Teleport) return null;
        if (speed <= 0.3)
        {
            _phase = Math.Min(_phase, 0.5);
            return null;
        }
        var stride = Stride(speed, crouch);
        if ((_phase += moved) < stride) return null;
        _phase %= stride;
        var running = speed > 4.5;
        return new FootStep(crouch ? 0.4 : running ? 1.5 : 1, running ? 0.96 : 1, running);
    }

    /// <summary>
    /// Call every frame with what the body does: steps while the feet are on the ground, a push off and a landing
    /// around a jump or a fall, strokes while swimming, and the water running off who climbs out.
    /// <paramref name="rising"/> is true while a jump goes up.
    /// </summary>
    public FootEvent? Move(FootMode mode, WorldPos position, double delta, bool crouch = false, bool rising = false)
    {
        var was = _mode;
        _mode = mode;
        if (mode == FootMode.Ground)
        {
            var air = _air;
            _air = 0;
            if (was == FootMode.Air && air >= LandAfter)
            {
                (_last, _phase, _since) = (position, 0, 0);
                return new FootEvent(FootKind.Land, Math.Clamp(0.8 + air, 1, 2));
            }
            return Tick(position, delta, crouch) is { } step ? new FootEvent(FootKind.Step, step.Gain, step.Running) : null;
        }
        var from = _last;
        (_last, _phase, _since) = (position, 0, 0);
        if (mode == FootMode.Air)
        {
            _air += Math.Max(0, delta);
            return was == FootMode.Ground && rising ? new FootEvent(FootKind.Jump, 0.8) : null;
        }
        _air = 0;
        if (mode == FootMode.Climb) return was == FootMode.Swim ? new FootEvent(FootKind.ClimbOut, 0.6) : null;
        // the first stroke follows soon after the splash of going in
        if (was != FootMode.Swim) _stroke = 0.4;
        var speed = from is { } f && delta > 0 ? f.DistanceTo(position) / delta : 0;
        if (speed is <= 0.3 or > 20) return null;
        _stroke += delta;
        if (_stroke < (speed > 2.4 ? 0.65 : 0.95)) return null;
        _stroke = 0;
        return new FootEvent(FootKind.Stroke);
    }

    /// <summary>The recorded set for what the map, countryside or an interior calls the ground.</summary>
    public static string Surface(string surface, bool running)
    {
        var known = surface switch
        {
            "klinkers" or "asfalt" or "gras" or "wood" or "wet" or "grind" or "zand" or "metaal" or "binnen" => surface,
            "strand" or "duin" => "zand",
            "pad" or "split" or "erf" or "onverhard" => "grind",
            "parket" or "huis" or "kantoor" => "binnen",
            "tegels" or "stoep" or "tegel" => "klinkers",
            "beton" or "fietspad" or "weg" => "asfalt",
            "aarde" or "akker" => "gras",
            "vloer" or "deck" or "steiger" => "wood",
            "metal" or "rooster" => "metaal",
            "water" => "wet",
            _ => "klinkers",
        };
        return running && known is "klinkers" or "asfalt" or "binnen" ? "ren" : known;
    }

    /// <summary>The key of the next recording, never the same one twice in a row.</summary>
    public string Key(string surface, bool running, double random)
    {
        var variant = (int)(random * Variants) % Variants;
        if (variant == _previous) variant = (variant + 1) % Variants;
        _previous = variant;
        return $"stap_{Surface(surface, running)}_{variant}";
    }
}
