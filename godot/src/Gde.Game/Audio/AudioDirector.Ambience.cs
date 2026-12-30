using Godot;

namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    private enum Bed { Birds, CityBirds, Insects, RainLight, RainShower, RainPour, RainCabin, RainRoof, City, Wind, Water, Crowd, Frogs, Room, Fair, Traffic, Industry, Surf, Reed, Harbour, Terrace, Bikes, Machine, Count }

    private static readonly string[] BedKeys =
    [
        "zomer_vogels", "zomer_stadsvogels", "zomer_insecten", "regen_motregen", "regen_bui", "regen_plens", "regen_auto", "regen_dak",
        "stad_nacht_nl", "wind_gras", "golfjes_oever", "menigte_gemurmel", "kikkers_nacht", "ruimte_binnen", "kermis_lawaai",
        "synth_traffic", "synth_industry", "synth_surf", "synth_reed", "synth_harbour", "synth_terrace", "synth_bikes", "synth_machine",
    ];

    private readonly Loop[] _beds = new Loop[(int)Bed.Count];
    private readonly double[] _targets = new double[(int)Bed.Count];
    private EnvironmentState _environment = new();

    private void SetupAmbience()
    {
        for (var i = 0; i < _beds.Length; i++) _beds[i] = BedKeys[i].StartsWith("synth_", StringComparison.Ordinal)
            ? MakeLoop(_clips.Synthetic(BedKeys[i], loop: true), AmbienceBus)
            : SampleLoop(BedKeys[i], AmbienceBus);
    }

    /// <summary>Time, weather and surroundings; also drives the radio's programme schedule.</summary>
    public void SetEnvironment(EnvironmentState environment) => _environment = environment;

    private AudioEffectReverb? _reverb;
    private ReverbSpace _space;

    // the reverb sits on the world bus: everything in the world rings in the space it is heard in, the radio and the
    // voices do not
    private void UpdateReverb(double delta)
    {
        if (_reverb is null)
        {
            // the low pass of the menu is effect 0 of this bus
            if (AudioServer.GetBusEffectCount(_worldBus) < 2) AudioServer.AddBusEffect(_worldBus, new AudioEffectReverb { Dry = 1, Wet = 0, Hipass = 0.15f, Spread = 1 });
            _reverb = (AudioEffectReverb)AudioServer.GetBusEffect(_worldBus, 1);
        }
        var want = Ambience ? _environment.Space : default;
        var step = Math.Min(1, delta / 0.7);
        // a space that is gone fades out with its own size, not by shrinking
        var size = want.Wet > 0 ? want.Size : _space.Size;
        _space = new ReverbSpace(_space.Wet + (want.Wet - _space.Wet) * step, _space.Size + (size - _space.Size) * step,
            want.Wet > 0 ? want.Damping : _space.Damping, want.Wet > 0 ? want.DelayMs : _space.DelayMs);
        // in the open air the effect is off and costs nothing
        var on = _space.Wet > 0.005;
        if (AudioServer.IsBusEffectEnabled(_worldBus, 1) != on) AudioServer.SetBusEffectEnabled(_worldBus, 1, on);
        if (!on) return;
        (_reverb.Wet, _reverb.RoomSize, _reverb.Damping) = ((float)_space.Wet, (float)_space.Size, (float)_space.Damping);
        // a new delay clears the echo: only on a real change of space
        if (Math.Abs(_reverb.PredelayMsec - _space.DelayMs) > 12) _reverb.PredelayMsec = (float)_space.DelayMs;
    }

    /// <summary>The setting "Echte omgeving": birds, wind, water and the street.</summary>
    public bool Ambience { get; set; } = true;

    /// <summary>The real noise maps; null sounds as without them.</summary>
    public NoiseMap? Noise { get; set; }

    private void UpdateAmbience(double delta)
    {
        var e = _environment;
        var night = Mix.Night(e.Hour);
        var dry = 1 - Math.Clamp(e.Rain, 0, 1);
        var cabin = e.ClosedCabin ? 0.45 : 1;
        var inside = e.Indoors || e.ClosedCabin;
        var outside = inside ? 0.1 : 1;
        var rain = Mix.Rain(e.Rain);
        var summer = Mix.Summer(e.Hour, e);
        var room = e.Indoors ? 0.15 : 1;
        _targets[(int)Bed.Birds] = summer.Birds * room;
        _targets[(int)Bed.CityBirds] = summer.CityBirds * room;
        _targets[(int)Bed.Insects] = summer.Insects * room;
        _targets[(int)Bed.RainLight] = rain.Light * 0.26 * outside;
        _targets[(int)Bed.RainShower] = rain.Shower * 0.28 * outside;
        _targets[(int)Bed.RainPour] = rain.Pour * 0.3 * outside;
        _targets[(int)Bed.RainCabin] = e.ClosedCabin ? e.Rain * 0.34 : 0;
        _targets[(int)Bed.RainRoof] = !e.ClosedCabin && e.Indoors ? e.Rain * 0.32 : 0;
        _targets[(int)Bed.City] = e.Density * (1 - e.Rural) * (0.18 - 0.07 * night) * cabin * room;
        var coast = Math.Clamp(e.Coast, 0, 1);
        _targets[(int)Bed.Wind] = Soundscape.Breeze(e.Hour, Math.Max(e.Open, e.Rural), e.Green, coast, e.Rain) * cabin * room;
        var tone = Soundscape.RoomTone(e.Indoors ? e.Room : null);
        var region = Soundscape.Region(e.Rural, coast, e.WaterDistance);
        var day = Soundscape.Rhythm(e.Hour, e.Density, e.Green);
        var here = cabin * room;
        _targets[(int)Bed.Traffic] = e.Traffic * 0.22 * here;
        _targets[(int)Bed.Industry] = e.Industry * 0.2 * here;
        _targets[(int)Bed.Surf] = region.Coast * here;
        _targets[(int)Bed.Reed] = region.Reed * here * dry;
        _targets[(int)Bed.Harbour] = Soundscape.Harbour(e.WaterDistance, e.Industry) * 0.16 * here;
        _targets[(int)Bed.Terrace] = day.Terrace * 0.14 * here * dry;
        _targets[(int)Bed.Bikes] = day.Bikes * 0.1 * here * dry;
        _targets[(int)Bed.Machine] = e.Indoors ? tone.Machine * 0.8 : 0;
        _targets[(int)Bed.Water] = Math.Clamp(1 - e.WaterDistance / 40, 0, 1) * 0.2 * cabin * room;
        _targets[(int)Bed.Crowd] = Math.Clamp(e.Crowd, 0, 1) * 0.25 * cabin * room + (e.Indoors ? tone.Crowd : day.Voices * 0.08 * cabin * dry)
            // the more people round you, the more voices
            + Math.Clamp(e.Busy, 0, 1) * 0.2 * cabin * room;
        _targets[(int)Bed.Frogs] = night * Math.Clamp(1 - e.WaterDistance / 45, 0, 1) * Math.Max(e.Green, e.Rural * 0.8) * 0.2 * dry * cabin * room;
        _targets[(int)Bed.Room] = e.Indoors ? tone.Room * 0.48 : 0;
        _targets[(int)Bed.Fair] = Math.Clamp(e.Fair, 0, 1) * 0.35 * cabin * room * (1 - 0.4 * e.Rain);
        if (Noise is { } noise)
        {
            // the real noise where the player stands only ever adds to the beds above (ambience.js)
            var levels = noise.At(_listener.X, _listener.Y, e.Hour);
            var z = cabin * room;
            void AtLeast(Bed bed, double level) => _targets[(int)bed] = Math.Max(_targets[(int)bed], level * z);
            AtLeast(Bed.City, levels.Road * 0.14 + levels.Industry * 0.09 + levels.Rail * 0.04);
            AtLeast(Bed.Wind, levels.Quiet * 0.1 * (1 - e.Rain * 0.7));
            AtLeast(Bed.Birds, levels.Birds * 0.2 * (1 - e.Rain) * (1 - night));
        }
        for (var i = 0; i < _beds.Length; i++)
            _beds[i].Update(_targets[i] * (_sfx.GetValueOrDefault(BedKeys[i])?.Gain ?? 1), delta, 1.5);
        UpdateReverb(delta);
        // the surroundings give way to speech, down to under half
        BusLevel(_ambienceBus, Ambience ? Mix.Ambience * (1 - 0.55 * _speechLevel) * (1 - _bang) : 0);
    }
}
