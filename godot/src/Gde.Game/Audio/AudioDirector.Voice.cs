using Gde.Core;
using Gde.Story;
using Godot;

namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    private const double SpeechRange = 45;

    // a line that was just heard is not said again because it is also shown
    private const double HeardAgain = 30;
    // for checking playback from the log: GDE_SPEECH_LOG=1
    private static readonly bool SpeechLog = System.Environment.GetEnvironmentVariable("GDE_SPEECH_LOG") == "1";

    private readonly Dictionary<string, double> _heardAt = [];

    // two voices: who talks into another does not cut them off
    private AudioStreamPlayer _voice = null!, _voiceUnder = null!;
    private AudioStreamPlayer3D _voiceSpatial = null!;
    private int _voiceToken;
    private Action? _voiceEnd;
    // where the speech of the line that is said ends in its file
    private double _voiceStops = double.MaxValue;

    private void SetupVoice()
    {
        AddChild(_voice = new AudioStreamPlayer { Bus = VoiceBus });
        AddChild(_voiceUnder = new AudioStreamPlayer { Bus = VoiceBus });
        AddChild(_voiceSpatial = Spatial(VoiceBus));
    }

    /// <summary>
    /// Says a recording (path relative to game/audio). One line at a time: false when something at least as important is
    /// talking, the speaker is out of earshot or the file is missing. onEnd runs when the line ends or is cut off.
    /// </summary>
    /// <param name="over">The next line of the same talk: it may come in while the one before is still being said.</param>
    public bool Speak(string clipPath, SpeechClass speech = SpeechClass.React, WorldPos? position = null, Action? onEnd = null, bool over = false)
    {
        if (position is { } far && Distance(far) > SpeechRange) return false;
        if (!_speech.CanSpeak(speech, _now, over)) return false;
        var warm = _warm.GetValueOrDefault(clipPath);
        if (warm is null && !_clips.Has(clipPath)) return false;
        // the length is a guess until the recording is read
        // the one who is talked into goes on to the end of their sentence
        if (over && _voice.Playing)
        {
            (_voice, _voiceUnder) = (_voiceUnder, _voice);
            _voice.Stop();
        }
        var token = _speech.Begin(speech, warm is null ? GuessedLength : VoiceTimes.Speech(clipPath, warm.GetLength()), _now, FinishVoice, over);
        if (token == 0) return false;
        _heardAt[clipPath] = _now;
        if (SpeechLog) Godot.GD.Print($"SPEECH {speech} {clipPath}");
        // a line that ran out without being reported yet
        FinishVoice();
        (_voiceToken, _voiceEnd) = (token, onEnd);
        if (warm is not null) Say(warm, clipPath, position);
        else
            Later(VoiceSlot, clipPath, stream =>
            {
                if (_voiceToken != token) return;
                if (stream is null)
                {
                    StopSpeech();
                    return;
                }
                _speech.Extend(token, VoiceTimes.Speech(clipPath, stream.GetLength()));
                Say(stream, clipPath, position);
            });
        return true;
    }

    private const double GuessedLength = 4;
    private const string VoiceSlot = "voice";
    private bool _speechPaused;

    // the silence before and after the speech is not played
    private void Say(AudioStream stream, string clipPath, WorldPos? position)
    {
        var (from, to) = VoiceTimes.Bounds(clipPath) ?? (0, double.MaxValue);
        _voiceStops = to;
        if (position is { } p)
        {
            _voiceSpatial.Stream = stream;
            _voiceSpatial.Position = Relative(p);
            _voiceSpatial.VolumeDb = Db(Mix.DistanceGain(Distance(p), 4, 1.2));
            _voiceSpatial.Play((float)from);
        }
        else
        {
            _voice.Stream = stream;
            _voice.Play((float)from);
        }
        (_voice.StreamPaused, _voiceSpatial.StreamPaused) = (_speechPaused, _speechPaused);
    }

    /// <summary>Says the recording of a text line by a speaker, if one exists for exactly that text.</summary>
    public bool SpeakLine(TextKey speaker, TextKey line, SpeechClass speech = SpeechClass.React, WorldPos? position = null, Action? onEnd = null, bool over = false) =>
        _clips.TryFindVoice(_texts[speaker], _texts[line], out var path, out _) && Speak(path, speech, position, onEnd, over);

    /// <summary>How long the recording of this line lasts; 0 without one.</summary>
    public double LineLength(TextKey speaker, TextKey line) => _clips.Voices.TryFind(_texts[speaker], _texts[line], out var recording) ? recording.Duration : 0;

    /// <summary>Says the recording of a line that stands on screen (see <see cref="ShownText"/>), if there is one.</summary>
    public bool SayOnScreen(string shown, SpeechClass speech, WorldPos? position, bool female) =>
        _clips.Voices.TryFindShown(shown, Hero, female, out var recording)
        && !(_heardAt.TryGetValue(recording.Path, out var at) && _now - at < HeardAgain)
        && Speak(recording.Path, speech, position);

    /// <summary>Holds the line that is being said, for a paused film.</summary>
    public bool SpeechPaused
    {
        set => (_speechPaused, _voice.StreamPaused, _voiceSpatial.StreamPaused, _voiceUnder.StreamPaused) = (value, value, value, value);
    }

    public void StopSpeech()
    {
        var token = _voiceToken;
        FinishVoice();
        _voiceUnder.Stop();
        _speech.End(token, _now);
    }

    private void FinishVoice()
    {
        if (_voiceToken == 0) return;
        var end = _voiceEnd;
        (_voiceToken, _voiceEnd) = (0, null);
        Drop(VoiceSlot);
        _voice.Stop();
        _voiceSpatial.Stop();
        end?.Invoke();
    }

    // is the speech of the line still going? The silence at the end of its file does not count.
    private bool Sounding => _voice.Playing && _voice.GetPlaybackPosition() < _voiceStops
        || _voiceSpatial.Playing && _voiceSpatial.GetPlaybackPosition() < _voiceStops;

    /// <summary>How long a line is spoken: of its recording without the silence around it, else <paramref name="fallback"/>.</summary>
    public double SpeechSeconds(TextKey speaker, TextKey line, string? clip, double fallback)
    {
        if (clip is not null) return VoiceTimes.Speech(clip, fallback);
        return _clips.Voices.TryFind(_texts[speaker], _texts[line], out var recording) ? VoiceTimes.Speech(recording.Path, recording.Duration) : fallback;
    }

    private void UpdateVoice()
    {
        if (_voiceToken == 0 || Coming(VoiceSlot) || Sounding || _voice.StreamPaused) return;
        var token = _voiceToken;
        _speech.End(token, _now);
        FinishVoice();
    }
}
