using Gde.Core;
using Godot;

namespace Gde.Game.Audio;

/// <summary>
/// A bus per category of effects, so each gives way to speech by its own measure and no category takes all the voices;
/// and the mono option, which folds the stereo picture together on the master bus.
/// </summary>
public sealed partial class AudioDirector
{
    private readonly int[] _categoryBuses = new int[Mix.Categories.Length];
    private readonly StringName[] _categoryNames = new StringName[Mix.Categories.Length];
    private readonly string[] _voiceCategory = new string[Voices];
    private bool _monoWanted;
    private int _monoBus = -1;

    /// <summary>Both ears hear the same.</summary>
    public bool Mono
    {
        set
        {
            _monoWanted = value;
            ApplyVolumes();
        }
    }

    private void SetupCategories()
    {
        for (var i = 0; i < Mix.Categories.Length; i++)
        {
            var name = "GdeSfx_" + Mix.Categories[i].Name;
            if (AudioServer.GetBusIndex(name) < 0)
            {
                AudioServer.AddBus();
                AudioServer.SetBusName(AudioServer.BusCount - 1, name);
                AudioServer.SetBusSend(AudioServer.BusCount - 1, WorldBus);
            }
            (_categoryNames[i], _categoryBuses[i]) = (name, AudioServer.GetBusIndex(name));
        }
        var master = AudioServer.GetBusIndex(MasterBus);
        if (AudioServer.GetBusEffectCount(master) == 0) AudioServer.AddBusEffect(master, new AudioEffectStereoEnhance { PanPullout = 0 });
        // many sounds at once add up past full scale: hold the peaks instead of clipping (the browser game has one too)
        if (AudioServer.GetBusEffectCount(master) == 1) AudioServer.AddBusEffect(master, new AudioEffectHardLimiter { CeilingDb = -0.5f });
        _monoBus = master;
    }

    private StringName Bus(string category) => Mix.Category(category) is var i and >= 0 ? _categoryNames[i] : WorldBus;

    // a free voice, or one of the same category when that is full; a shot or a bang is never crowded out
    private AudioStreamPlayer3D? Voice(string category)
    {
        var index = Mix.Category(category);
        var cap = index >= 0 ? Mix.Categories[index].Cap : Voices;
        int same = 0, oldest = -1, free = -1;
        for (var i = 0; i < Voices; i++)
        {
            var at = (_nextSpatial + i) % Voices;
            if (!_spatial[at].Playing)
            {
                if (free < 0) free = at;
            }
            else if (_voiceCategory[at] == category)
            {
                same++;
                if (oldest < 0) oldest = at;
            }
        }
        var chosen = same >= cap ? oldest : free >= 0 ? free : category is "explosie" or "wapen" ? _nextSpatial : oldest;
        if (chosen < 0) return null;
        _nextSpatial = (chosen + 1) % Voices;
        _voiceCategory[chosen] = category;
        _spatial[chosen].Bus = Bus(category);
        return _spatial[chosen];
    }

    private void DuckCategories()
    {
        for (var i = 0; i < _categoryBuses.Length; i++) BusLevel(_categoryBuses[i], Mix.SpeechKeep(i, _speechLevel));
    }

    /// <summary>A sound of a film's staging (cutscene fx names).</summary>
    public void PlayFx(string kind, WorldPos? position = null, double gain = 1) => PlaySfx(kind switch
    {
        "bell" => "station_chime",
        "caw" => "dier_meeuw_1",
        "door_open" => "door_interior_open",
        "horn" => "car_horn_short_1",
        "splash" => "plons_groot",
        "flap" => "dier_eend",
        "splat" => "ei_breuk_1",
        "shout" => "npc_gasp",
        "bonk" => "synth_punch",
        "fx" => "cutscene_hit_1",
        _ => kind,
    }, position, gain);
}
