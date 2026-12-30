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
        var warm = _warm.GetValueOrDefault(clipPath);
        if (warm is null && !_clips.Has(clipPath)) return false;
        // the length is a guess until the recording is read
        var token = _speech.Begin(speech, warm?.GetLength() ?? GuessedLength, _now, FinishVoice);
        if (token == 0) return false;
        _heardAt[clipPath] = _now;
        if (SpeechLog) Godot.GD.Print($"SPEECH {speech} {clipPath}");
        // a line that ran out without being reported yet
        FinishVoice();
        (_voiceToken, _voiceEnd) = (token, onEnd);
        if (warm is not null) Say(warm, position);
        else
            Later(VoiceSlot, clipPath, stream =>
            {
                if (_voiceToken != token) return;
                if (stream is null)
                {
                    StopSpeech();
                    return;
                }
                _speech.Extend(token, stream.GetLength());
                Say(stream, position);
            });
        return true;
    }

    private const double GuessedLength = 4;
    private const string VoiceSlot = "voice";
    private bool _speechPaused;

    private void Say(AudioStream stream, WorldPos? position)
    {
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
        (_voice.StreamPaused, _voiceSpatial.StreamPaused) = (_speechPaused, _speechPaused);
    }

    /// <summary>Says the recording of a text line by a speaker, if one exists for exactly that text.</summary>
    public bool SpeakLine(TextKey speaker, TextKey line, SpeechClass speech = SpeechClass.React, WorldPos? position = null, Action? onEnd = null) =>
        _clips.TryFindVoice(_texts[speaker], _texts[line], out var path, out _) && Speak(path, speech, position, onEnd);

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
        set => (_speechPaused, _voice.StreamPaused, _voiceSpatial.StreamPaused) = (value, value, value);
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
        Drop(VoiceSlot);
        _voice.Stop();
        _voiceSpatial.Stop();
        end?.Invoke();
    }

    private void UpdateVoice()
    {
        if (_voiceToken == 0 || Coming(VoiceSlot) || _voice.Playing || _voiceSpatial.Playing || _voice.StreamPaused) return;
        var token = _voiceToken;
        _speech.End(token, _now);
        FinishVoice();
    }
}
