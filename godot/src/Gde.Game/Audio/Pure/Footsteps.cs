using Gde.Core;

namespace Gde.Game.Audio;

public readonly record struct FootStep(double Gain, double Rate, bool Running);

/// <summary>Rhythm and recordings of footsteps (footfeel.js, sfx/steps.js). Pure; one per walker.</summary>
public sealed class FootstepClock
{
    private const int Variants = 6;
    private const double Teleport = 5;
    private WorldPos? _last;
    private double _phase, _since;
    private int _previous = -1;

    public static double Stride(double speed, bool crouch) =>
        crouch ? 0.55 : Math.Max(0.4, speed / (2 * Math.Min(2.1, 0.42 + 0.3 * speed)));

    /// <summary>Forgets where the feet were: after getting in a vehicle or being moved.</summary>
    public void Reset() => (_last, _phase, _since) = (null, 0, 0);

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
