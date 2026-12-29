using Gde.Core;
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

    private AudioStreamPlayer _voice = null!;
    private AudioStreamPlayer3D _voiceSpatial = null!;
    private int _voiceToken;
    private Action? _voiceEnd;

    private void SetupVoice()
    {
        AddChild(_voice = new AudioStreamPlayer { Bus = VoiceBus });
        AddChild(_voiceSpatial = Spatial(VoiceBus));
    }

    /// <summary>
    /// Says a recording (path relative to game/audio). One line at a time: false when something at least as important is
    /// talking, the speaker is out of earshot or the file is missing. onEnd runs when the line ends or is cut off.
    /// </summary>
    public bool Speak(string clipPath, SpeechClass speech = SpeechClass.React, WorldPos? position = null, Action? onEnd = null)
    {
        if (position is { } far && Distance(far) > SpeechRange) return false;
        if (!_speech.CanSpeak(speech, _now)) return false;
        if (!_warm.TryGetValue(clipPath, out var stream) && (stream = _clips.Load(clipPath, cache: false)) is null) return false;
        var token = _speech.Begin(speech, stream.GetLength(), _now, FinishVoice);
        if (token == 0) return false;
        _heardAt[clipPath] = _now;
        if (SpeechLog) Godot.GD.Print($"SPEECH {speech} {clipPath} {stream.GetLength():0.00}s");
        // a line that ran out without being reported yet
        FinishVoice();
        (_voiceToken, _voiceEnd) = (token, onEnd);
        if (position is { } p)
        {
            _voiceSpatial.Stream = stream;
            _voiceSpatial.Position = Relative(p);
            _voiceSpatial.VolumeDb = Db(Mix.DistanceGain(Distance(p), 4, 1.2));
            _voiceSpatial.Play();
        }
        else
        {
            _voice.Stream = stream;
            _voice.Play();
        }
        return true;
    }

    /// <summary>Says the recording of a text line by a speaker, if one exists for exactly that text.</summary>
    public bool SpeakLine(TextKey speaker, TextKey line, SpeechClass speech = SpeechClass.React, WorldPos? position = null, Action? onEnd = null) =>
        _clips.TryFindVoice(_texts[speaker], _texts[line], out var path, out _) && Speak(path, speech, position, onEnd);

    /// <summary>Says the recording of a line that stands on screen (see <see cref="ShownText"/>), if there is one.</summary>
    public bool SayOnScreen(string shown, SpeechClass speech, WorldPos? position, bool female) =>
        _clips.Voices.TryFindShown(shown, Hero, female, out var recording)
        && !(_heardAt.TryGetValue(recording.Path, out var at) && _now - at < HeardAgain)
        && Speak(recording.Path, speech, position);

    /// <summary>Holds the line that is being said, for a paused film.</summary>
    public bool SpeechPaused
    {
        set => (_voice.StreamPaused, _voiceSpatial.StreamPaused) = (value, value);
    }

    public void StopSpeech()
    {
        var token = _voiceToken;
        FinishVoice();
        _speech.End(token, _now);
    }

    private void FinishVoice()
    {
        if (_voiceToken == 0) return;
        var end = _voiceEnd;
        (_voiceToken, _voiceEnd) = (0, null);
        _voice.Stop();
        _voiceSpatial.Stop();
        end?.Invoke();
    }

    private void UpdateVoice()
    {
        if (_voiceToken == 0 || _voice.Playing || _voiceSpatial.Playing || _voice.StreamPaused) return;
        var token = _voiceToken;
        _speech.End(token, _now);
        FinishVoice();
    }
}
