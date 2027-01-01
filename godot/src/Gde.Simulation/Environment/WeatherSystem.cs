using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Environment;

public enum WeatherKind { Helder, Bewolkt, Mist, Motregen, Regenbui, Onweer }

public enum Region { Stad, Noord, Oost, Zuid, West }

public enum Surface { Asphalt, Klinkers, Grass }

/// <summary>The weather at a place, ready for the picture. Always summer: rain at most, never frost or snow.</summary>
public readonly record struct WeatherSample(
    Region Region, WeatherKind Kind, double Rain, double Overcast, double Mist, bool Thunder, double Wet,
    double WindAngle, double WindStrength, SummerLayer Summer)
{
    /// <summary>Water standing in puddles 0..1: fills slower than the surface gets wet and drains much slower.</summary>
    public double Pool { get; init; }

    /// <summary>How parched the grass is 0..1 after hot days (<see cref="Summer.Drought"/>).</summary>
    public double Drought { get; init; }

    /// <summary>A downpour, with or without thunder.</summary>
    public bool Heavy => Rain >= HeavyRain;

    /// <summary>A hot, bright stretch of the day: heat above the road, light clothes, people looking for shade.</summary>
    public bool Heatwave => Summer.Heat > 0.4 && Rain < 0.05 && Overcast < 0.5;

    public const double HeavyRain = 0.7;

    public TextKey Name => new("env.weather." + (Thunder ? "onweer" : Heavy ? "hoosbui" : Heatwave ? "hitte" : Kind.ToString().ToLowerInvariant()));
}

public sealed record WeatherChanged(Region Region, WeatherKind Kind) : IEvent;

/// <summary>
/// One weather machine for all regions (game/js/weatherstate.js), so every player sees the same shower in the
/// same place. Uses its own random stream: other systems cannot change the weather.
/// </summary>
public sealed class WeatherSystem : ISystem
{
    private const double CityRadius = 4000;
    private const int RegionCount = 5;
    private const double DownpourRain = 0.82;
    /// <summary>m/s at a wind strength of 1.</summary>
    public const double MaxWind = 4.6;

    private static readonly double[] LookRain = [0, 0, 0, 0.3, 0.6, 0.85];
    private static readonly double[] LookOvercast = [0, 0.4, 0.3, 0.55, 0.75, 0.95];
    private static readonly double[] LookMist = [0, 0, 0.6, 0, 0, 0];
    private static readonly (double Min, double Max)[] Duration = [(120, 300), (60, 180), (60, 150), (40, 90), (40, 80), (50, 90)];
    private static readonly double[] Wetter = [1, 1.15, 0.9, 0.95, 1.05];
    private static readonly double[] RegionX = [0, 0, 22000, 0, -22000];

    private struct State
    {
        public WeatherKind Kind, Shown;
        public double Age, Duration, Rain, Overcast, Mist, Wet, Pool;
    }

    private readonly ClockSystem _clock;
    private readonly DeterministicRandom _random;
    private readonly State[] _regions = new State[RegionCount];
    private double _front, _windAngle;

    public WeatherSystem(ClockSystem clock, ulong seed = 1)
    {
        _clock = clock;
        _random = new DeterministicRandom(seed * 0x9E3779B97F4A7C15 + 1);
        for (var i = 0; i < RegionCount; i++)
        {
            var kind = _random.NextDouble() < 0.6 ? WeatherKind.Helder : WeatherKind.Bewolkt;
            var k = (int)kind;
            _regions[i] = new State
            {
                Kind = kind, Shown = kind, Duration = Span(k) * (0.3 + _random.NextDouble() * 0.7),
                Rain = LookRain[k], Overcast = LookOvercast[k], Mist = LookMist[k],
            };
        }
        _front = 0.35 + _random.NextDouble() * 0.3;
        _windAngle = _random.NextDouble() * Math.PI * 2;
    }

    public string Key => "environment.weather";

    /// <summary>A streek keeps the sky like this everywhere; null is ordinary weather.</summary>
    public WeatherKind? Forced { get; set; }

    /// <summary>The forced sky at once, with the road as it belongs to it: a trailer shot does not inherit the shower before it.</summary>
    public void Settle()
    {
        if (Forced is not { } forced) return;
        var k = (int)forced;
        foreach (ref var r in _regions.AsSpan())
        {
            (r.Kind, r.Age, r.Rain, r.Overcast, r.Mist) = (forced, 0, LookRain[k], LookOvercast[k], LookMist[k]);
            (r.Wet, r.Pool) = (Math.Min(1, r.Rain * 1.4), Math.Clamp((r.Rain - 0.15) * 1.6, 0, 1));
        }
    }

    /// <summary>Compass sectors round the city centre; x east, y south.</summary>
    public static Region RegionAt(double x, double y)
    {
        if (!double.IsFinite(x) || !double.IsFinite(y) || Math.Sqrt(x * x + y * y) < CityRadius) return Region.Stad;
        if (Math.Abs(x) > Math.Abs(y)) return x > 0 ? Region.Oost : Region.West;
        return y < 0 ? Region.Noord : Region.Zuid;
    }

    private double Span(int kind) => Duration[kind].Min + _random.NextDouble() * (Duration[kind].Max - Duration[kind].Min);

    // the sun is a little earlier in the east (4 minutes per 65 km)
    private double SunAt(int region) => Sun.ElevationDegrees(_clock.Hour + RegionX[region] / 65000 * 4 / 60, Calendar.SunDeclinationDegrees(_clock.Day));

    private WeatherKind Next(WeatherKind previous, int region)
    {
        var f = (0.4 + _front * 1.2) * Wetter[region];
        var sun = SunAt(region);
        var morning = _clock.Hour < 12 && sun > -14 && sun < 18;
        var afternoon = _clock.Hour >= 12 && sun > 0;
        Span<double> w = stackalloc double[6];
        w.Clear();
        if (previous is WeatherKind.Motregen or WeatherKind.Regenbui or WeatherKind.Onweer)
            (w[0], w[1], w[3]) = (40, 55, 5 * f);
        else if (previous == WeatherKind.Mist)
            (w[0], w[1]) = (60, 40);
        else
        {
            w[0] = previous == WeatherKind.Helder ? 25 : 45;
            w[1] = previous == WeatherKind.Bewolkt ? 20 : 35;
            w[2] = morning ? 14 : 0;
            w[3] = 8 * f;
            w[4] = 6 * f;
            w[5] = afternoon ? 3 * f * f : 0;
        }
        double total = 0;
        foreach (var v in w) total += v;
        var r = _random.NextDouble() * total;
        for (var k = 0; k < w.Length; k++)
        {
            r -= w[k];
            if (r <= 0 && w[k] > 0) return (WeatherKind)k;
        }
        return WeatherKind.Helder;
    }

    private static double Approach(double value, double target, double step) => target > value ? Math.Min(target, value + step) : Math.Max(target, value - step);

    /// <summary>While this holds it is a heatwave under a clear sky everywhere (the opening of a story).</summary>
    public Func<bool>? Scorcher { get; set; }

    private SummerLayer Scorched(SummerLayer layer) => (Scorcher?.Invoke() ?? false)
        ? layer with { Kind = SummerKind.Hitte, TempC = Math.Max(29, layer.TempC), Heat = 1, Overcast = 0, Rain = 0, Thunder = false, Mist = 0 }
        : layer;

    /// <summary>Holds how wet it is and how full the puddles stand; only for pictures of one moment.</summary>
    public (double Wet, double Pool)? Soaked { get; set; }

    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        _front = Math.Clamp(_front + (_random.NextDouble() - 0.5) * 0.02 * dt, 0, 1);
        _windAngle += (_random.NextDouble() - 0.5) * 0.05 * dt;
        var declination = Calendar.SunDeclinationDegrees(_clock.Day);
        var layer = Summer.Layer(_clock.Day, _clock.Hour, declination);
        for (var i = 0; i < RegionCount; i++)
        {
            ref var r = ref _regions[i];
            r.Age += dt;
            if (Forced is { } forced) (r.Kind, r.Age) = (forced, 0);
            else if (r.Age >= r.Duration || (r.Kind == WeatherKind.Mist && (_clock.Hour >= 12 || SunAt(i) >= 25)))
            {
                r.Kind = Next(r.Kind, i);
                r.Age = 0;
                r.Duration = Span((int)r.Kind);
            }
            var k = (int)r.Kind;
            // one shower in three comes down hard; follows from how long it lasts, so a save needs nothing extra
            var target = r.Kind == WeatherKind.Regenbui && Fract(r.Duration * 7.31) < 0.34 ? DownpourRain : LookRain[k];
            r.Rain = Approach(r.Rain, target, dt / 9);
            r.Overcast = Approach(r.Overcast, LookOvercast[k], dt / 20);
            r.Mist = Approach(r.Mist, LookMist[k], dt / 25);

            var now = Combine(i, layer);
            // the road gets wet in seconds and dries slowly, much faster in the heat; puddles fill and drain slower still
            var wetting = Math.Min(1, now.Rain * 1.4);
            var drying = 110 - 75 * layer.Heat + 70 * now.Overcast;
            r.Wet += (wetting - r.Wet) * Math.Min(1, dt / (wetting > r.Wet ? 7 : drying));
            var filling = Math.Clamp((now.Rain - 0.15) * 1.6, 0, 1);
            r.Pool += (filling - r.Pool) * Math.Min(1, dt / (filling > r.Pool ? 30 : drying * 2.5));
            if (Soaked is { } soaked) (r.Wet, r.Pool) = soaked;
            if (now.Kind == r.Shown) continue;
            r.Shown = now.Kind;
            context.Publish(new WeatherChanged((Region)i, now.Kind));
        }
    }

    private WeatherSample Combine(int i, SummerLayer layer)
    {
        layer = Scorched(layer);
        var r = _regions[i];
        if (layer.Kind == SummerKind.Hitte && (Scorcher?.Invoke() ?? false))
            (r.Kind, r.Rain, r.Overcast, r.Mist, r.Wet, r.Pool) = (WeatherKind.Helder, 0, 0, 0, 0, 0);
        var region = (Region)i;
        var coast = region == Region.Noord ? 1.4 : region == Region.Stad ? 0.9 : 1;
        var damp = layer.Kind == SummerKind.Hitte ? 0.25 : layer.Kind == SummerKind.Helder ? 0.6 : 1;
        var rain = Math.Min(Summer.MaxRain, Math.Max(r.Rain * damp, layer.Rain));
        var overcast = Math.Clamp(Math.Max(r.Overcast * damp, layer.Overcast), 0, 1);
        var mist = Math.Clamp(Math.Max(r.Mist, layer.Mist), 0, 1);
        var thunder = rain >= 0.75 && (r.Kind == WeatherKind.Onweer || layer.Thunder);
        var kind = thunder ? WeatherKind.Onweer : rain > 0.45 ? WeatherKind.Regenbui : rain > 0.15 ? WeatherKind.Motregen
            : mist > 0.3 ? WeatherKind.Mist : overcast > 0.3 ? WeatherKind.Bewolkt : WeatherKind.Helder;
        return new WeatherSample(region, kind, rain, overcast, mist, thunder, r.Wet, _windAngle, Math.Clamp(layer.Wind * coast, 0, 1), layer)
        { Pool = r.Pool, Drought = Summer.Drought(_clock.Day, _clock.Hour) };
    }

    /// <summary>The weather where a player or camera is.</summary>
    public WeatherSample At(double x, double y) => In(RegionAt(x, y));

    public WeatherSample In(Region region) => Combine((int)region, Summer.Layer(_clock.Day, _clock.Hour, Calendar.SunDeclinationDegrees(_clock.Day)));

    /// <summary>
    /// The wind in m/s where the flying is done, with gusts that follow from the clock, so host, server and a
    /// loaded game all feel the same one.
    /// </summary>
    public (double X, double Y) WindVelocity(double x, double y)
    {
        var now = At(x, y);
        var t = DayClock.ToDaySeconds(_clock.Hour);
        var speed = now.WindStrength * MaxWind * (1 + 0.3 * Math.Sin(t * 0.37) * Math.Sin(t * 0.11) + 0.15 * Math.Sin(t * 0.9));
        return (Math.Cos(now.WindAngle) * speed, Math.Sin(now.WindAngle) * speed);
    }

    /// <summary>Tyre grip 0..1: a wet road loses a little, standing water a lot (game/js/weather.js roadGrip).</summary>
    public double RoadGrip(double x, double y, Surface surface)
    {
        var region = _regions[(int)RegionAt(x, y)];
        var wet = region.Wet;
        if (surface == Surface.Grass) return 0.85 - 0.2 * wet;
        var grip = 1 - (surface == Surface.Klinkers ? 0.22 : 0.15) * wet - 0.55 * Puddle(x, y, region.Pool);
        return Math.Clamp(grip, 0.3, 1);
    }

    private static double Fract(double x) => x - Math.Floor(x);

    private static double Hash(double x, double y)
    {
        double a = Fract(x * 0.1031), b = Fract(y * 0.1031), c = a;
        var d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
        return Fract((a + d + b + d) * (c + d));
    }

    private static double Noise(double x, double y)
    {
        double ix = Math.Floor(x), iy = Math.Floor(y), fx = x - ix, fy = y - iy;
        double ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        double a = Hash(ix, iy), b = Hash(ix + 1, iy), c = Hash(ix, iy + 1), d = Hash(ix + 1, iy + 1);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }

    /// <summary>Same puddle noise as the ground shader, so the slippery spots are the ones you see.</summary>
    public static double Puddle(double x, double y, double wet, bool soft = false)
    {
        if (wet < 0.02) return 0;
        // grass drinks the rain: only its low spots stand under water (gde_soft_level in the shader)
        if (soft) wet = 0.18 * Math.Sqrt(wet);
        var p = Noise(x * 0.21, y * 0.21) * 0.7 + Noise(x * 0.83, y * 0.83) * 0.3;
        var edge = 0.74 - 0.2 * wet;
        return Sun.SmoothStep(edge, edge + 0.02, p) * Math.Min(1, wet * 5);
    }

    public JsonNode Save()
    {
        var regions = new JsonArray();
        foreach (var r in _regions)
            regions.Add(new JsonArray((int)r.Kind, (int)r.Shown, r.Age, r.Duration, r.Rain, r.Overcast, r.Mist, r.Wet, r.Pool));
        return new JsonObject { ["random"] = _random.State, ["front"] = _front, ["wind"] = _windAngle, ["regions"] = regions };
    }

    public void Load(JsonNode data)
    {
        _random.State = data["random"].ULong(_random.State);
        _front = data["front"].Num(_front);
        _windAngle = data["wind"].Num(_windAngle);
        var regions = data["regions"].Items().ToList();
        for (var i = 0; i < RegionCount && i < regions.Count; i++)
        {
            var r = regions[i];
            double N(int k) => r.At(k).Num();
            _regions[i] = new State
            {
                Kind = (WeatherKind)r.At(0).Int(), Shown = (WeatherKind)r.At(1).Int(),
                Age = N(2), Duration = N(3), Rain = N(4), Overcast = N(5), Mist = N(6), Wet = N(7),
                // a save from before the puddles: as full as the road was wet
                Pool = r.AsArray().Count > 8 ? N(8) : N(7),
            };
        }
    }
}
