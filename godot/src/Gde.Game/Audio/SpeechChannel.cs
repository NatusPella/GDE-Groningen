namespace Gde.Game.Audio;

/// <summary>Priority of a spoken line, lowest first (hudbus.js SPEECH_PRIO).</summary>
public enum SpeechClass { Radio, Ambient, React, Job, Banter, Call, Mission, Story }

/// <summary>
/// The one talking channel (speech.js): one line at a time, a more important line cuts a lesser one off, and every class
/// waits its own gap after the previous line. Pure; the caller supplies the clock in seconds.
/// </summary>
public sealed class SpeechChannel
{
    public const double RadioQuiet = 2.5;
    private const double Tail = 0.15, ClipMax = 90;
    private static readonly double[] Gap = [2.5, 1.0, 0.5, 0.3, 0, 0, 0, 0];

    private int _id, _nextId = 1;
    private SpeechClass _class;
    private double _start, _until, _lastEnd = double.NegativeInfinity;
    private Action? _stop;

    private bool Active(double now)
    {
        if (_id != 0 && now >= _until)
        {
            _lastEnd = _until;
            _id = 0;
            _stop = null;
        }
        return _id != 0;
    }

    /// <param name="continues">The next line of the talk that is on: it needs no pause and may come in before the end.</param>
    public bool CanSpeak(SpeechClass speech, double now, bool continues = false)
    {
        if (speech == SpeechClass.Story || continues && (!Active(now) || _class == speech)) return true;
        if (!Active(now)) return now - _lastEnd >= Gap[(int)speech];
        // a bijbaan line or higher cuts a lower one (anything cuts the radio), but never a phone call or above
        return speech > _class && (speech >= SpeechClass.Job || _class == SpeechClass.Radio) && _class < SpeechClass.Call;
    }

    /// <summary>Grants the channel; returns a token, or 0 when the line may not play now.</summary>
    public int Begin(SpeechClass speech, double duration, double now, Action? stop = null, bool continues = false)
    {
        if (!CanSpeak(speech, now, continues)) return 0;
        if (Active(now))
        {
            var cut = _stop;
            _id = 0;
            _stop = null;
            cut?.Invoke();
        }
        (_id, _class, _start, _stop) = (_nextId++, speech, now, stop);
        _until = now + (double.IsFinite(duration) && duration > 0 ? Math.Min(duration, ClipMax) : 2) + Tail;
        return _id;
    }

    /// <summary>Corrects the guessed length once the clip is loaded.</summary>
    public void Extend(int token, double duration)
    {
        if (token != 0 && token == _id && double.IsFinite(duration) && duration >= 0) _until = _start + Math.Min(duration, ClipMax) + Tail;
    }

    public void End(int token, double now)
    {
        if (token == 0 || token != _id) return;
        _id = 0;
        _stop = null;
        _lastEnd = now;
    }

    public bool RadioMayTalk(double now) => !Active(now) && now - _lastEnd >= RadioQuiet;

    /// <summary>How far music and ambience give way: 0 silence, 0.4 ambient or radio chatter, 1 a real line.</summary>
    public double Duck(double now) => !Active(now) ? 0 : _class <= SpeechClass.Ambient ? 0.4 : 1;
}
