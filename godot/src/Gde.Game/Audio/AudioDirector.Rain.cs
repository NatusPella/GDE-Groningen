using Godot;

namespace Gde.Game.Audio;

/// <summary>The layers of the rain (RainMix): loops that glide, single drips, and the hiss of a passing car on a wet road.</summary>
public sealed partial class AudioDirector
{
    private const string RainBus = "GdeRain";

    // in the order of RainLayer
    private static readonly string[] RainKeys =
    [
        "regen_motregen", "regen_bui", "regen_plens", "regen_straat", "regen_goot", "regen_plassen", "regen_water",
        "regen_dak", "regen_raam", "regen_auto", "regen_busdak", "regen_boot", "regen_tent", "regen_paraplu", "regen_blik", "regen_nadrup",
    ];

    private readonly Loop[] _rain = new Loop[(int)RainLayer.Count];
    private AudioEffectLowPassFilter _rainMuffle = null!;
    private int _rainBus;
    private double _rainCutoff = RainLevels.Open, _dripIn = 1, _hissed;

    private void SetupRain()
    {
        if (AudioServer.GetBusIndex(RainBus) < 0)
        {
            AudioServer.AddBus();
            AudioServer.SetBusName(AudioServer.BusCount - 1, RainBus);
            AudioServer.SetBusSend(AudioServer.BusCount - 1, AmbienceBus);
        }
        // under the surroundings, so speech and "Echte omgeving" hold for the rain as well
        _rainBus = AudioServer.GetBusIndex(RainBus);
        if (AudioServer.GetBusEffectCount(_rainBus) == 0) AudioServer.AddBusEffect(_rainBus, new AudioEffectLowPassFilter());
        _rainMuffle = (AudioEffectLowPassFilter)AudioServer.GetBusEffect(_rainBus, 0);
        AudioServer.SetBusEffectEnabled(_rainBus, 0, false);
        for (var i = 0; i < _rain.Length; i++)
            _rain[i] = SampleLoop(RainKeys[i], i < (int)RainLayer.Roof ? RainBus : AmbienceBus);
    }

    private void UpdateRain(double delta)
    {
        var e = _environment;
        var scene = e.Around ?? new RainScene { Spot = e.Indoors ? RainSpot.Room : e.ClosedCabin ? RainSpot.Car : RainSpot.Outside };
        var levels = RainMix.For(e.Rain, scene);
        // through a door or a car window the sound opens and closes in a glide, in octaves
        _rainCutoff *= Math.Pow(levels.CutoffHz / _rainCutoff, Math.Min(1, delta / 0.5));
        var muffled = _rainCutoff < RainLevels.Open * 0.9;
        if (AudioServer.IsBusEffectEnabled(_rainBus, 0) != muffled) AudioServer.SetBusEffectEnabled(_rainBus, 0, muffled);
        if (muffled) _rainMuffle.CutoffHz = (float)_rainCutoff;
        for (var i = 0; i < _rain.Length; i++)
        {
            var loop = _rain[i];
            var target = levels[(RainLayer)i] * (_sfx.GetValueOrDefault(RainKeys[i])?.Gain ?? 1);
            // two slow swells that never line up, so the ear does not catch where the loop comes round
            target *= 1 + 0.08 * Math.Sin(_now * 0.37 + i * 1.7) + 0.05 * Math.Sin(_now * 0.89 + i);
            // and it does not start at the same drop every time
            if (!loop.Player.Playing && target > 0 && loop.Player.Stream is { } stream)
                loop.From = (float)(_random.NextDouble() * stream.GetLength());
            loop.Update(target, delta, 0.7);
        }
        if (levels.DripEvery <= 0) _dripIn = 1;
        else if ((_dripIn -= delta) <= 0)
        {
            _dripIn = levels.DripEvery * (0.5 + _random.NextDouble());
            var (sin, cos) = Math.SinCos(_random.NextDouble() * Math.Tau);
            var distance = 1.5 + _random.NextDouble() * 6;
            PlaySfx("rain_drips", _listener with { X = _listener.X + cos * distance, Y = _listener.Y + sin * distance }, 0.8);
        }
    }

    // the nearest passing car hisses through the water that lies on the road
    private void Hiss(in TrafficSound near, double distance)
    {
        if (_now < _hissed || distance > 16 || Math.Abs(near.Speed) < 5
            || _environment.Around is not { Wet: > 0.25, Spot: RainSpot.Outside or RainSpot.OpenRide } around) return;
        _hissed = _now + 2.5 + _random.NextDouble() * 2;
        PlaySfx("regen_sis", near.Position, Math.Min(1, Math.Abs(near.Speed) / 16) * Math.Min(1, around.Wet));
    }
}
