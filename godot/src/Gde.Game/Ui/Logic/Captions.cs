using Gde.Core;

namespace Gde.Ui;

/// <summary>A sound put into words. Arrow is empty when it is here or nowhere in particular.</summary>
public readonly record struct Caption(TextKey Text, string Arrow, bool Far);

/// <summary>
/// Captions for sounds that matter, for who cannot hear them (soundcaptions.js): the same waiting time per sound,
/// at most three at once, nothing beyond earshot. Speech has its own subtitles.
/// </summary>
public sealed class Captions
{
    public const double Cooldown = 2.2, Life = 2.6, FarMetres = 60, HeardMetres = 150, NearMetres = 3;
    public const int MaxShown = 3;

    // the start of a key of data-src/audio/sfx.json, and what it is
    private static readonly (string Prefix, string Id)[] Sounds =
    [
        ("synth_crash", "crash"), ("synth_explosion", "explosion"), ("synth_carbid", "explosion"), ("synth_punch", "punch"),
        ("synth_ricochet", "shot"), ("synth_gun_pistol", "shot"), ("synth_gun_rapid", "shot"), ("synth_gun_shotgun", "shot"), ("synth_howl", "howl"), ("synth_swing", "swing"), ("siren", "siren"),
        ("horn", "horn"), ("car_horn", "horn"), ("toeter", "horn"), ("alarm", "alarm"), ("trein_hoorn", "train_horn"),
        ("trein_deur", "train_door"), ("trein_remmen", "train_brake"), ("scheepshoorn", "ship_horn"), ("tram_bel", "bell"),
        ("church_bell", "church_bell"), ("door_bell", "door_bell"), ("winkelbel", "shop_bell"), ("shop_door_chime", "shop_bell"),
        ("fluitje", "whistle"), ("referee_whistle", "whistle"), ("band_", "tyres"), ("donder", "thunder"), ("plons", "splash"),
        ("vuurwerk", "fireworks"), ("phone_ringtone", "phone"), ("phone_message", "message"), ("dog_bark", "dog"),
        ("applaus", "applause"), ("gejuich", "cheer"), ("crowd_goal", "cheer"),
    ];

    private static readonly string[] Arrows = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];

    private readonly List<(Caption Caption, double Until)> _shown = [];
    private readonly Dictionary<string, double> _last = [];
    private double _now;

    /// <summary>Changes when the shown captions change.</summary>
    public int Version { get; private set; }

    public IEnumerable<Caption> Shown => _shown.Select(s => s.Caption);

    public static string? IdOf(string key)
    {
        foreach (var (prefix, id) in Sounds)
            if (key.StartsWith(prefix, StringComparison.Ordinal)) return id;
        return null;
    }

    /// <summary>The arrow to a sound, from a listener looking along the camera yaw (atan2(east, south)); up is ahead.</summary>
    public static string ArrowTo(double dx, double dy, double yaw)
    {
        if (Math.Sqrt(dx * dx + dy * dy) < NearMetres) return "";
        double fx = Math.Sin(yaw), fy = Math.Cos(yaw);
        var angle = Math.Atan2(dx * -fy + dy * fx, dx * fx + dy * fy);
        return Arrows[((int)Math.Round(angle / (Math.PI / 4)) % 8 + 8) % 8];
    }

    public void Add(string key, WorldPos? source, WorldPos listener, double yaw)
    {
        if (IdOf(key) is not { } id) return;
        double dx = source is { } s ? s.X - listener.X : 0, dy = source is { } t ? t.Y - listener.Y : 0;
        var distance = Math.Sqrt(dx * dx + dy * dy);
        if (distance > HeardMetres && id != "thunder" || _last.TryGetValue(id, out var at) && _now - at < Cooldown) return;
        _last[id] = _now;
        _shown.Add((new Caption(new TextKey("ui.caption." + id), source is null ? "" : ArrowTo(dx, dy, yaw), distance > FarMetres), _now + Life));
        while (_shown.Count > MaxShown) _shown.RemoveAt(0);
        Version++;
    }

    public void Tick(double delta)
    {
        _now += delta;
        if (_shown.RemoveAll(s => s.Until <= _now) > 0) Version++;
    }
}
