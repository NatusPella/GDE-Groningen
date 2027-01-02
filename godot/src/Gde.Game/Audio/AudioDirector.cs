using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Audio;

/// <summary>
/// Everything the local player hears: engines, surroundings, effects, radio with news, and spoken lines. Purely local
/// presentation; it never touches game state. Add it to the scene, then feed it the listener and what happens each frame.
/// </summary>
/// <remarks>
/// Wiring, all local to one player (in multiplayer everyone runs their own director; nothing goes over the net):
/// once after AddChild: Attach(me, places), with places answering where stations, crossings, bridges and players are;
/// every tick: Handle(e) for each of Simulation.LastEvents (not only the local player's);
/// every frame: SetListener, SetMuffled(menu open), SetEnvironment, SetVehicle / SetTraffic / SetSirens as before;
/// on foot SetFeet(position, surface); SetPassersby(walkers nearby), and show Barked as a speech bubble;
/// SetTrains(nearest trains) and SetAircraft(state or null); PlayTheme() on Doorgaan or Nieuw spel, StopTheme() on the title.
/// Menus, shops and activities that have no event call PlaySfx with a key of data-src/audio/sfx.json.
/// </remarks>
public sealed partial class AudioDirector : Node
{
    private const string MasterBus = "GdeMaster", MusicBus = "GdeMusic", VoiceBus = "GdeVoice", WorldBus = "GdeWorld",
        AmbienceBus = "GdeAmbience", EngineBus = "GdeEngine", ScoreBus = "GdeScore";
    private const int Voices = 24, FlatVoices = 8;

    private sealed record SfxInfo(string Category, double Gain, double Reference, double Range, double Gap);

    /// <summary>A looping source whose level and pitch glide towards a target; it stops when it has faded out.</summary>
    private sealed class Loop
    {
        public required AudioStreamPlayer Player;
        public double Level;
        /// <summary>Where in the recording it begins when it starts again, in seconds.</summary>
        public float From;

        public void Update(double target, double delta, double tau = 0.1, double pitch = 1)
        {
            Level += (target - Level) * Math.Min(1, delta / tau);
            if (Player.Stream is null) return;
            if (target <= 0 && Level < 0.001)
            {
                if (Player.Playing) Player.Stop();
                return;
            }
            Player.VolumeDb = Db(Level);
            Player.PitchScale = (float)Math.Clamp(pitch, 0.1, 4);
            if (!Player.Playing) Player.Play(From);
        }
    }

    private readonly Random _random = new();
    private readonly SpeechChannel _speech = new();
    private readonly Dictionary<string, double> _lastPlayed = [];
    private readonly AudioStreamPlayer3D[] _spatial = new AudioStreamPlayer3D[Voices];
    private readonly AudioStreamPlayer[] _flat = new AudioStreamPlayer[FlatVoices];
    private readonly List<(double At, string Key, WorldPos? Position, double Gain)> _delayed = [];
    private Dictionary<string, SfxInfo> _sfx = [];
    private ClipLibrary _clips = null!;
    private Texts _texts = null!;
    private WorldPos _listener;
    private AudioListener3D _ears = null!;
    private int _nextSpatial, _nextFlat;
    private double _bang;
    private double _now, _speechLevel, _master = 1, _music = 1, _sfxVolume = Mix.DefaultSfxSlider, _voiceVolume = 1;
    private bool _muted, _curtained;

    /// <summary>Every sound that is heard, with where it comes from; for the captions.</summary>
    public event Action<string, WorldPos?>? Sounded;

    /// <summary>Folder with the recordings; default game/audio of the repository. Set before the node enters the tree.</summary>
    public string? AudioRoot { get; set; }

    /// <summary>Keep the radio choices and what was heard; off for test and screenshot runs. Set before the node enters the tree.</summary>
    public bool Persist { get; set; }

    private static float Db(double linear) => (float)Mathf.LinearToDb(Math.Max(linear, 0.0001));

    public override void _Ready()
    {
        _clips = new ClipLibrary(AudioRoot ?? GamePaths.Asset("audio"));
        _clips.ReadAhead("sfx");
        _texts = Texts.Load();
        var data = GamePaths.DataSource("audio");
        Gde.Story.VoiceTimes.Load(data);
        _sfx = JsonSerializer.Deserialize<Dictionary<string, SfxInfo>>(File.ReadAllText(Path.Combine(data, "sfx.json")),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        SetupBuses();
        SetupCategories();
        (_masterBus, _musicBus, _voiceBus) = (AudioServer.GetBusIndex(MasterBus), AudioServer.GetBusIndex(MusicBus), AudioServer.GetBusIndex(VoiceBus));
        (_worldBus, _ambienceBus, _engineBus) = (AudioServer.GetBusIndex(WorldBus), AudioServer.GetBusIndex(AmbienceBus), AudioServer.GetBusIndex(EngineBus));
        _scoreBus = AudioServer.GetBusIndex(ScoreBus);
        _ears = new AudioListener3D();
        AddChild(_ears);
        _ears.MakeCurrent();
        for (var i = 0; i < Voices; i++) AddChild(_spatial[i] = Spatial(WorldBus));
        for (var i = 0; i < FlatVoices; i++) AddChild(_flat[i] = new AudioStreamPlayer { Bus = WorldBus });
        SetupVehicle();
        SetupAmbience();
        SetupVoice();
        SetupScore(data);
        SetupPeople(data);
        SetupRadio(File.ReadAllText(Path.Combine(data, "radio.json")));
        SetupUi();
        SetupChatter(data);
        ApplyVolumes();
        Recall();
    }

    private static AudioStreamPlayer3D Spatial(string bus) => new()
    {
        Bus = bus,
        // distance is applied with the game's own curve; Godot only pans
        AttenuationModel = AudioStreamPlayer3D.AttenuationModelEnum.Disabled,
        AttenuationFilterDb = -24,
        AttenuationFilterCutoffHz = 20000,
    };

    private static void SetupBuses()
    {
        foreach (var (name, send) in new[] { (MasterBus, "Master"), (MusicBus, MasterBus), (VoiceBus, MasterBus), (WorldBus, MasterBus), (AmbienceBus, WorldBus), (EngineBus, WorldBus), (ScoreBus, MasterBus), (UiBus, MasterBus) })
        {
            if (AudioServer.GetBusIndex(name) >= 0) continue;
            AudioServer.AddBus();
            var index = AudioServer.BusCount - 1;
            AudioServer.SetBusName(index, name);
            AudioServer.SetBusSend(index, send);
        }
        foreach (var name in new[] { WorldBus, MusicBus })
        {
            var index = AudioServer.GetBusIndex(name);
            if (AudioServer.GetBusEffectCount(index) > 0) continue;
            AudioServer.AddBusEffect(index, new AudioEffectLowPassFilter { CutoffHz = name == MusicBus ? 1400 : 750 });
            AudioServer.SetBusEffectEnabled(index, 0, false);
        }
    }

    // bus indices are looked up once: a lookup by name allocates, and levels are set every frame
    private int _masterBus, _musicBus, _voiceBus, _worldBus, _ambienceBus, _engineBus;

    private static void BusLevel(int bus, double linear) => AudioServer.SetBusVolumeDb(bus, Db(linear));

    /// <summary>The four sliders of the settings menu, each 0..1.</summary>
    public void SetVolumes(double master, double music, double sfx, double voice)
    {
        static double Slider(double v, double fallback) => double.IsFinite(v) ? Math.Clamp(v, 0, 1) : fallback;
        (_master, _music, _sfxVolume, _voiceVolume) = (Slider(master, 1), Slider(music, 1), Slider(sfx, Mix.DefaultSfxSlider), Slider(voice, 1));
        ApplyVolumes();
    }

    public bool Muted
    {
        get => _muted;
        set
        {
            _muted = value;
            ApplyVolumes();
        }
    }

    /// <summary>Silent while the loading screen of a start is up: sound starts with the first picture.</summary>
    public bool Curtained
    {
        get => _curtained;
        set
        {
            if (value == _curtained) return;
            _curtained = value;
            ApplyVolumes();
        }
    }

    private void ApplyVolumes()
    {
        if (_clips is null) return;
        BusLevel(_masterBus, _muted || _curtained ? 0 : Mix.Master * _master);
        BusLevel(_worldBus, _sfxVolume * Mix.Sfx);
        BusLevel(_voiceBus, _voiceVolume);
        AudioServer.SetBusEffectEnabled(_monoBus, 0, _monoWanted);
        BusLevel(_uiBus, _sfxVolume * Mix.Sfx);
    }

    /// <summary>Muffles the world and the radio behind an open menu; after a while the menu has its own loop.</summary>
    public void SetMuffled(bool muffled)
    {
        if (muffled && !_menuOpen) PlaySfx("ui_popup_open_0");
        _menuOpen = muffled;
        AudioServer.SetBusEffectEnabled(_worldBus, 0, muffled);
        // indoors the music goes dull as well, as far as the room asks (binnenklank.js)
        var room = _environment.Indoors ? Soundscape.RoomTone(_environment.Room).MusicHz : 0;
        if (AudioServer.GetBusEffect(_musicBus, 0) is AudioEffectLowPassFilter low) low.CutoffHz = muffled || room == 0 ? 1400 : (float)room;
        AudioServer.SetBusEffectEnabled(_musicBus, 0, muffled || room > 0);
    }

    /// <summary>Where the camera is and where it looks (same heading as the game: atan2(east, south)).</summary>
    public void SetListener(WorldPos position, double heading)
    {
        _listener = position;
        // sources are placed relative to the ears, so the game's origin rebasing does not matter here
        _ears.Rotation = new Vector3(0, (float)(heading + Math.PI), 0);
    }

    private Vector3 Relative(WorldPos p) => new((float)(p.X - _listener.X), (float)(p.Height - _listener.Height), (float)(p.Y - _listener.Y));

    private double Distance(WorldPos p) => Relative(p).Length();

    /// <summary>
    /// Plays a one-shot from game/audio/sfx by its key (data-src/audio/sfx.json). Without a position it is heard flat.
    /// False when the key is unknown, out of range or still cooling down.
    /// </summary>
    public bool PlaySfx(string key, WorldPos? position = null, double gain = 1, double pitch = 1) => Sound(key, position, gain, false, pitch);

    private bool Sound(string key, WorldPos? position, double gain, bool arrived, double pitch = 1)
    {
        var synthetic = key.StartsWith("synth_", StringComparison.Ordinal);
        if (!_sfx.ContainsKey(key) && (!synthetic || Array.IndexOf(Synth.Keys, key) < 0)) key = Variant(key);
        if (!_sfx.TryGetValue(key, out var info))
        {
            if (!synthetic || Array.IndexOf(Synth.Keys, key) < 0) return false;
            var made = Synth.Info(key);
            _sfx[key] = info = new SfxInfo(made.Category, made.Gain, made.Reference, made.Range, made.Gap);
        }
        var distance = position is { } p ? Distance(p) : 0;
        if (distance > info.Range) return false;
        // a far bang is heard late
        if (!arrived && Mix.ArrivalDelay(distance) is > 0.12 and var late)
        {
            _delayed.Add((_now + late, key, position, -gain));
            return true;
        }
        var gap = Math.Max(info.Gap, Soundscape.Cooldown(key));
        if (gap > 0 && _lastPlayed.TryGetValue(key, out var at) && _now - at < gap) return false;
        if ((synthetic ? _clips.Synthetic(key) : _clips.Load($"sfx/{key}.ogg")) is not { } stream) return false;
        _lastPlayed[key] = _now;
        // a shot close by pushes the surroundings back for a moment (duckAmbience of game/js/audio.js)
        if (distance < 12 && key.StartsWith("synth_gun_", StringComparison.Ordinal) && key != "synth_gun_echo")
            _bang = Math.Max(_bang, key.StartsWith("synth_gun_shotgun", StringComparison.Ordinal) ? 0.55 : 0.3);
        Sounded?.Invoke(key, position);
        // a little variation each time: pitch 4 percent, level 1.5 dB
        var rate = (float)((1 + (_random.NextDouble() * 2 - 1) * 0.04) * pitch);
        var level = gain * info.Gain * SampleTrim.Of(key) * Mix.CategoryLevel(info.Category) * Math.Pow(10, (_random.NextDouble() * 2 - 1) * 1.5 / 20);
        if (position is { } source)
        {
            if (Voice(info.Category) is not { } player) return false;
            player.Stream = stream;
            player.Position = Relative(source);
            player.AttenuationFilterCutoffHz = (float)Mix.AirLowpassHz(distance);
            player.VolumeDb = Db(level * Mix.DistanceGain(distance, info.Reference));
            player.PitchScale = rate;
            player.Play();
        }
        else
        {
            var player = _flat[_nextFlat++ % FlatVoices];
            player.Stream = stream;
            player.Bus = info.Category == "ui" ? UiBus : Bus(info.Category);
            player.VolumeDb = Db(level);
            player.PitchScale = rate;
            player.Play();
        }
        return true;
    }

    // a group of recordings ("ui_bag_open"): one of its numbered variants, not the last one again
    private readonly Dictionary<string, List<string>> _variants = [];
    private readonly Dictionary<string, int> _lastVariant = [];

    private string Variant(string group)
    {
        if (!_variants.TryGetValue(group, out var keys))
            _variants[group] = keys = (group.StartsWith("synth_", StringComparison.Ordinal) ? Synth.Keys : (IEnumerable<string>)_sfx.Keys).Where(k => k.StartsWith(group + "_", StringComparison.Ordinal) && int.TryParse(k.AsSpan(group.Length + 1), out _)).ToList();
        if (keys.Count == 0) return group;
        var index = _random.Next(keys.Count);
        if (keys.Count > 1 && index == _lastVariant.GetValueOrDefault(group, -1)) index = (index + 1) % keys.Count;
        _lastVariant[group] = index;
        return keys[index];
    }

    /// <summary>A single footstep: surface is klinkers, asfalt, gras, wood, wet, grind, zand, metaal or binnen (or an alias).</summary>
    public void PlayStep(string surface, bool running = false, WorldPos? position = null, double gain = 1) =>
        PlaySfx(_feet.Key(surface, running, _random.NextDouble()), position, gain);

    /// <summary>Getting in or out: handle, door open, then the slam.</summary>
    public void PlayCarDoor(WorldPos position)
    {
        _delayed.Add((_now, "auto_portiergreep", position, 1));
        _delayed.Add((_now + 0.22, "auto_deur_open", position, 1));
        _delayed.Add((_now + 1.15, _random.Next(2) == 0 ? "auto_deur_dicht_1" : "auto_deur_dicht_2", position, 1));
    }

    /// <summary>Thunder heard from a strike at this distance in metres; it arrives late and dull when far away.</summary>
    public void Thunder(double distance)
    {
        var near = distance < 900;
        var key = near ? $"donder_dichtbij_{_random.Next(3)}" : $"donder_ver_{_random.Next(2)}";
        var gain = near ? Math.Clamp(0.95 - distance / 2400, 0.5, 0.95) : Math.Clamp(0.8 - distance / 9000, 0.4, 0.7);
        _delayed.Add((_now + Math.Clamp(distance / 343, 0.3, 7), key, null, gain));
    }

    public override void _ExitTree()
    {
        GetTree().NodeAdded -= Listen;
        Remember();
        // let go of every stream before the engine counts what is left
        foreach (var child in GetChildren())
        {
            if (child is AudioStreamPlayer flat) (flat.Playing, flat.Stream) = (false, null);
            else if (child is AudioStreamPlayer3D spatial) (spatial.Playing, spatial.Stream) = (false, null);
        }
        _coming.Clear();
        _clips.Clear();
    }

    // the radio choices and what was heard belong to the player on this machine, not to the world
    private const string Memory = "user://audio.json";

    private void Remember()
    {
        if (!Persist) return;
        using var file = Godot.FileAccess.Open(Memory, Godot.FileAccess.ModeFlags.Write);
        file?.StoreString(Save().ToJsonString());
    }

    /// <summary>The file was replaced by an import.</summary>
    public void Reload() => Recall();

    private void Recall()
    {
        if (!Persist || !Godot.FileAccess.FileExists(Memory)) return;
        try
        {
            if (JsonNode.Parse(Godot.FileAccess.GetFileAsString(Memory)) is JsonObject save) Load(save);
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException) { GD.PushWarning($"audio: {Memory} is unreadable"); }
    }

    public override void _Process(double delta)
    {
        _now += delta;
        for (var i = _delayed.Count - 1; i >= 0; i--)
        {
            var (at, key, position, gain) = _delayed[i];
            if (at > _now) continue;
            _delayed.RemoveAt(i);
            // a negative level marks a sound that has already travelled
            Sound(key, position, Math.Abs(gain), gain < 0);
        }
        _speechLevel += (_speech.Duck(_now) - _speechLevel) * Math.Min(1, delta / (_speech.Duck(_now) > _speechLevel ? 0.25 : 1.2));
        UpdateComing();
        UpdateVoice();
        UpdateVehicle(delta);
        UpdateCraft(delta);
        UpdateAmbience(delta);
        UpdateScore(delta);
        UpdateRadio(delta);
        UpdateChatter(delta);
        UpdateOneShots(delta);
        DuckCategories();
        _bang = Math.Max(0, _bang - delta * 1.2);
    }

    /// <summary>The radio choices to keep in the save game.</summary>
    public JsonObject Save() => new()
    {
        ["radio"] = RadioWanted,
        ["banter"] = new JsonArray([.. _banter.Heard.Select(s => (JsonNode)s!)]),
        ["routine"] = new JsonArray([.. _routine.Played.Select(s => (JsonNode)s!)]),
        ["channel"] = Channel,
        ["secrets"] = new JsonArray([.. _secrets.Select(s => (JsonNode)s!)]),
        ["history"] = new JsonArray([.. _history.Select(s => (JsonNode)s!)]),
        ["said"] = new JsonArray([.. _radioTalk.Recent.Select(s => (JsonNode)s!)]),
        ["turns"] = new JsonObject(_radioTalk.Turns.Select(t => KeyValuePair.Create(t.Key, (JsonNode?)t.Value))),
    };

    /// <summary>The moments of the day an old game played (save.dagen: the ones done and the flashbacks).</summary>
    public void HearDays(JsonNode? days)
    {
        foreach (var field in (string[])["gedaan", "flash"])
            _routine.Heard((days?[field] as JsonObject ?? []).Select(p => p.Key));
    }

    public void Load(JsonObject save)
    {
        _secrets.Clear();
        foreach (var secret in save["secrets"]?.AsArray() ?? []) _secrets.Add(secret!.GetValue<string>());
        _history.Clear();
        foreach (var id in save["history"]?.AsArray() ?? []) _history.Add(id!.GetValue<string>());
        _radioTalk.Load(save["said"]?.AsArray().Select(s => s!.GetValue<string>()) ?? [],
            save["turns"]?.AsObject().Select(t => KeyValuePair.Create(t.Key, t.Value!.GetValue<int>())) ?? []);
        _tracker.Reset();
        _feet.Reset();
        SelectChannel(save["channel"]?.GetValue<string>() ?? "gmusic");
        RadioWanted = save["radio"]?.GetValue<bool>() ?? true;
        _banter.Load(save["banter"]?.AsArray().Select(s => s!.GetValue<string>()) ?? []);
        _routine.Load(save["routine"]?.AsArray().Select(s => s!.GetValue<string>()) ?? []);
        _triggers.Reset();
    }
}
