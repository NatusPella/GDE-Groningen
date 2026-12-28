using System.Text.Json;

namespace Gde.Game.Audio;

// The radio's rules (radiochannels.js, musicpick.js, radioflow.js, radiolevel.js), pure: no Godot, no files.

public sealed record Track(string File, string Id, string[] Stations, string Time, double Weight, bool Nieuw, double Lufs, double Peak, double Start, double End, string Artist = "");

public sealed record ProgrammeDef(string Id, int From, int To, string Music, bool Jingles, int Every, string[] Talk);

public sealed record ChannelDef(string Id, string Frequency, string Speaker, string[] Lines, bool Schedule, string? ManifestStation,
    string[]? Styles, string[]? Files, int MinPool, double MinMinutes, string? Secret, ProgrammeDef? Programme);

public sealed record NewsDef(string Id, string Profile);
public sealed record ProfileDef(string Speaker, string[] Channels);
public sealed record SpotDef(string Id, string Firm, string Speaker, string Tone);

public sealed record RadioData(int MinPool, Dictionary<string, string[]> Styles, ChannelDef[] Channels, ProgrammeDef[] Programmes,
    NewsDef[] News, Dictionary<string, ProfileDef> Profiles, SpotDef[] Spots, Dictionary<string, string[]> Tones)
{
    public static RadioData Parse(string json) => JsonSerializer.Deserialize<RadioData>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    public static List<Track> ParseTracks(string manifest)
    {
        using var document = JsonDocument.Parse(manifest);
        var tracks = new List<Track>();
        foreach (var entry in document.RootElement.GetProperty("tracks").EnumerateArray())
        {
            var file = entry.GetProperty("file").GetString()!;
            double Number(string name, double fallback) => entry.TryGetProperty(name, out var v) ? v.GetDouble() : fallback;
            var stations = entry.TryGetProperty("stations", out var s) ? s.EnumerateArray().Select(x => x.GetString()!).ToArray() : ["gmusic"];
            var time = entry.TryGetProperty("time", out var t) ? t.GetString()! : "any";
            var nieuw = entry.TryGetProperty("nieuw", out var n) && n.GetBoolean();
            tracks.Add(new Track(file, Path.GetFileNameWithoutExtension(file), stations, time, Number("weight", 1), nieuw,
                Number("lufs", double.NaN), Number("peak", double.NaN), Number("start", 0), Number("end", 0),
                entry.TryGetProperty("artist", out var a) ? a.GetString() ?? "" : ""));
        }
        return tracks;
    }

    public ProgrammeDef ProgrammeAt(double hour)
    {
        var h = (hour % 24 + 24) % 24;
        return Programmes.FirstOrDefault(p => p.From < p.To ? h >= p.From && h < p.To : h >= p.From || h < p.To) ?? Programmes[1];
    }

    public ProgrammeDef ProgrammeFor(ChannelDef channel, double hour) => channel.Schedule ? ProgrammeAt(hour) : channel.Programme!;

    /// <summary>The records a channel plays; a scheduled channel follows the pool of its programme.</summary>
    public List<Track> Pool(ChannelDef channel, ProgrammeDef programme, IReadOnlyList<Track> tracks)
    {
        if (channel.Files is { } files)
            return files.Select(f => new Track(f, Path.GetFileNameWithoutExtension(f), [], "any", 1, false, double.NaN, double.NaN, 0, 0)).ToList();
        if (!channel.Schedule)
            return tracks.Where(t => channel.ManifestStation is { } m ? t.Stations.Contains(m) : Styles.GetValueOrDefault(t.Id)?.Intersect(channel.Styles!).Any() ?? false).ToList();
        var own = tracks.Where(t => t.Stations.Contains(programme.Music)).ToList();
        if (own.Count >= MinPool) return own;
        // too few of its own: the rest is borrowed and comes by less often (musicpick.js)
        return [.. own, .. tracks.Except(own).Where(t => !t.Stations.Contains("veenvuur")).Select(t => t with { Weight = t.Weight * 0.35 })];
    }
}

public static class RadioRules
{
    private const double TargetLufs = -13, PeakCeiling = -0.5;

    /// <summary>Linear gain that levels a measured file (radiolevel.js).</summary>
    public static double TrimGain(double lufs, double peak, double target = TargetLufs)
    {
        if (!double.IsFinite(lufs)) return 1;
        var db = target - lufs;
        if (double.IsFinite(peak)) db = Math.Min(db, PeakCeiling - peak);
        return Math.Pow(10, Math.Clamp(db, -4, 4) / 20);
    }

    public static bool IsNight(double hour) => (hour % 24 + 24) % 24 is >= 22 or < 6;

    /// <summary>Picks the next record; history holds ids, newest last.</summary>
    public static Track? Pick(IReadOnlyList<Track> pool, IReadOnlyList<string> history, double hour, Func<double> random, bool fresh = false)
    {
        if (pool.Count <= 1) return pool.Count == 0 ? null : pool[0];
        var inPool = pool.Select(t => t.Id).ToHashSet();
        var own = history.Where(inPool.Contains).ToList();
        var window = Math.Max(1, Math.Min(pool.Count - 1, (int)(pool.Count * 0.6)));
        var recent = own.TakeLast(window).ToHashSet();
        var candidates = pool.Where(t => !recent.Contains(t.Id)).ToList();
        if (fresh)
        {
            var unheard = pool.Where(t => t.Nieuw && !history.Contains(t.Id)).ToList();
            if (unheard.Count > 0) return unheard[(int)(random() * unheard.Count) % unheard.Count];
        }
        var weights = new double[candidates.Count];
        var total = 0.0;
        for (var i = 0; i < candidates.Count; i++)
        {
            var t = candidates[i];
            var at = own.LastIndexOf(t.Id);
            var ago = at < 0 ? pool.Count : own.Count - 1 - at;
            var w = t.Weight;
            if (t.Nieuw && own.Count(id => id == t.Id) < 3) w *= 8;
            if (t.Time != "any") w *= (t.Time == "night") == IsNight(hour) ? 2 : 0.5;
            // the same act as just now less often
            if (t.Artist.Length > 0 && own.Count > 0 && pool.FirstOrDefault(p => p.Id == own[^1])?.Artist == t.Artist) w *= 0.3;
            total += weights[i] = w * (1 + Math.Min(ago, pool.Count) / (double)pool.Count);
        }
        var r = random() * total;
        for (var i = 0; i < candidates.Count; i++)
            if ((r -= weights[i]) <= 0) return candidates[i];
        return candidates[^1];
    }
}

public sealed record Bulletin(string Speaker, NewsDef[] Items);

/// <summary>When a news bulletin or an advert spot takes a talk break (radioflow.js).</summary>
public sealed class RadioFlow(RadioData data, Func<double> random)
{
    private static readonly Dictionary<string, (double Low, double High)> NewsEvery = new()
    {
        ["stad"] = (240, 420), ["nacht"] = (360, 480), ["land"] = (300, 480), ["jong"] = (240, 360), ["zwaar"] = (300, 480),
    };

    private readonly Dictionary<string, double> _due = [];
    private readonly Dictionary<string, double> _heard = [];
    private readonly List<string> _spots = [];
    private int _records, _sinceSpot, _spotEvery;
    private string? _lastFirm;
    private bool _lastWasNews;

    public void NoteRecords(int count)
    {
        _records += count;
        _sinceSpot += count;
    }

    private string ProfileOf(string channel) => data.Profiles.FirstOrDefault(p => p.Value.Channels.Contains(channel)).Key ?? "stad";
    private double Between((double Low, double High) range) => range.Low + random() * (range.High - range.Low);
    private bool SpotDue => _records >= 4 && _sinceSpot >= (_spotEvery == 0 ? 3 : _spotEvery);

    public Bulletin? News(string channel, double now)
    {
        var profile = ProfileOf(channel);
        var every = NewsEvery.GetValueOrDefault(profile, (240, 420));
        if (!_due.TryGetValue(channel, out var due)) _due[channel] = due = now + Between(every) / 2;
        if (now < due) return null;
        var own = data.News.Where(n => n.Profile == profile).ToList();
        var count = 2 + (int)(random() * 3);
        var items = new List<NewsDef>();
        while (items.Count < count && items.Count < own.Count)
        {
            var candidates = own.Where(n => !items.Contains(n) && (!_heard.TryGetValue(n.Id, out var at) || now - at >= 3600)).ToList();
            if (candidates.Count == 0) candidates = own.Where(n => !items.Contains(n)).OrderBy(n => _heard.GetValueOrDefault(n.Id)).Take(5).ToList();
            var item = candidates[(int)(random() * candidates.Count) % candidates.Count];
            items.Add(item);
            _heard[item.Id] = now;
        }
        _due[channel] = now + Between(every);
        return items.Count == 0 ? null : new Bulletin(data.Profiles[profile].Speaker, [.. items]);
    }

    public SpotDef? Spot(string channel)
    {
        if (!SpotDue) return null;
        var tones = data.Tones.GetValueOrDefault(ProfileOf(channel)) ?? data.Tones["stad"];
        var fits = data.Spots.Where(s => tones.Contains(s.Tone) && s.Id != _spots.LastOrDefault()).ToList();
        var candidates = fits.Where(s => !_spots.Contains(s.Id) && s.Firm != _lastFirm).ToList();
        if (candidates.Count == 0) candidates = fits;
        if (candidates.Count == 0) return null;
        var spot = candidates[(int)(random() * candidates.Count) % candidates.Count];
        _spots.Add(spot.Id);
        if (_spots.Count > 14) _spots.RemoveAt(0);
        (_lastFirm, _sinceSpot, _spotEvery) = (spot.Firm, 0, 3 + (int)(random() * 3));
        return spot;
    }

    /// <summary>News goes first, unless the previous break already had news and a spot is waiting.</summary>
    public (Bulletin? News, SpotDef? Spot) Break(string channel, double now)
    {
        if (_lastWasNews && SpotDue && Spot(channel) is { } waiting)
        {
            _lastWasNews = false;
            return (null, waiting);
        }
        var news = News(channel, now);
        _lastWasNews = news is not null;
        return news is not null ? (news, null) : (null, Spot(channel));
    }
}
