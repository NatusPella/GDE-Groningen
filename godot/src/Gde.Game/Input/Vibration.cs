using System.Text.Json;

namespace Gde.Game.Controls;

/// <summary>
/// Vibration mixer: one continuous layer with attack and release plus one event that fades out. The sum is capped,
/// at most one effect starts per 100 ms and an effect is short, so it ends by itself when the source stops.
/// </summary>
public sealed class Vibration
{
    private sealed record Profile(double[] Strong, double[] Weak, double[] Ms);
    private sealed record Table(Dictionary<string, Profile> Events);

    private const double Cap = 0.6, Gap = 0.1, Hold = 0.16, Attack = 0.15, Release = 0.08, Step = 0.03;

    private readonly Dictionary<string, Profile> _profiles;
    private double _strong, _weak, _eventStrong, _eventWeak, _eventEnd, _eventLength, _lastAt = double.NegativeInfinity, _sentStrong, _sentWeak, _beat;
    private bool _playing;

    public Vibration(string json) =>
        _profiles = JsonSerializer.Deserialize<Table>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!.Events;

    private double Level(double now) => _eventEnd > now && _eventLength > 0 ? (_eventEnd - now) / _eventLength : 0;

    /// <summary>A named jolt, k from 0 to 1. A new one only counts when clearly stronger than what still sounds.</summary>
    public bool Event(string name, double k, double now)
    {
        if (!_profiles.TryGetValue(name, out var p)) return false;
        k = Math.Clamp(k, 0, 1);
        double strong = p.Strong[0] + p.Strong[1] * k, weak = p.Weak[0] + p.Weak[1] * k;
        var level = Level(now);
        if (level > 0 && Math.Max(strong, weak) < Math.Max(_eventStrong, _eventWeak) * level + 0.1) return false;
        (_eventStrong, _eventWeak) = (strong, weak);
        _eventLength = Math.Clamp(p.Ms[0] + p.Ms[1] * k, 20, 600) / 1000;
        _eventEnd = now + _eventLength;
        return true;
    }

    /// <summary>The heartbeat while the police are after you: faster with more stars.</summary>
    public void Heartbeat(int stars, double delta, double now)
    {
        if (stars <= 0)
        {
            _beat = 0;
            return;
        }
        if ((_beat -= delta) > 0) return;
        var w = Math.Clamp(stars, 1, 5);
        _beat = 1.3 - w * 0.12;
        Event("beat", (w - 1) / 4.0, now);
    }

    /// <summary>
    /// Call every frame with the continuous target (rough ground, rotor). Returns the effect to start, if any;
    /// stop is true when a running effect has to end now.
    /// </summary>
    public (double Strong, double Weak, double Seconds)? Update(double strong, double weak, double scale, double delta, double now, out bool stop)
    {
        stop = false;
        if (!(scale > 0))
        {
            stop = Stop();
            return null;
        }
        var step = Math.Clamp(delta, 0, 0.1);
        _strong += (strong - _strong) * (1 - Math.Exp(-step / (strong > _strong ? Attack : Release)));
        _weak += (weak - _weak) * (1 - Math.Exp(-step / (weak > _weak ? Attack : Release)));
        var level = Level(now);
        double s = Math.Clamp(Math.Min(Cap, _strong + _eventStrong * level) * scale, 0, 1),
            w = Math.Clamp(Math.Min(Cap, _weak + _eventWeak * level) * scale, 0, 1);
        if (s < 0.01 && w < 0.01)
        {
            stop = _playing && Stop();
            return null;
        }
        if (now - _lastAt < Gap) return null;
        if (_playing && now - _lastAt < Hold - 0.045 && Math.Abs(s - _sentStrong) < Step && Math.Abs(w - _sentWeak) < Step) return null;
        (_lastAt, _sentStrong, _sentWeak, _playing) = (now, s, w, true);
        return (s, w, Hold);
    }

    /// <summary>Forget everything (pause, focus lost, pad gone). True when something was running.</summary>
    public bool Stop()
    {
        var was = _playing;
        _strong = _weak = _eventStrong = _eventWeak = _eventEnd = _sentStrong = _sentWeak = 0;
        _playing = false;
        return was;
    }
}
