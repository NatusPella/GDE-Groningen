using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Craft;
using Gde.Game.Phone;
using Gde.Interiors;
using Gde.Police;
using Gde.Story;

namespace Gde.Game.Audio;

/// <summary>
/// The spoken lines of the world: what an event asks for (VoiceTriggers), the talk in the car, the towers, the moments
/// at home, the shouts of Tammo and Tessa and the police. Everything that is said is shown as a subtitle or a bubble.
/// </summary>
public sealed partial class AudioDirector
{
    private const double ShoutGap = 4;

    private readonly Dictionary<string, double> _asked = [];
    private readonly List<VoiceRequest> _requests = [];
    private readonly Queue<(string Speaker, string Line)> _script = new();
    private VoiceCatalog _catalog = null!;
    private VoicePicker _picker = null!;
    private VoiceTriggers _triggers = null!;
    private BanterDirector _banter = null!;
    private TowerRadio _tower = null!;

    /// <summary>The setting "Verkeerstoren".</summary>
    public bool Tower { get; set; } = true;
    private DayRoutine _routine = null!;
    private RideState _ride;
    private FlightState _flight;
    private double _hintAt = -1, _shoutAt, _newsAt;
    private string? _hint, _hintSpeaker;
    private bool _chatting;
    private (string Speaker, string Line)? _scripted;
    private double _spokeAt;
    private double _contextTalkUntil;

    private void SetupChatter(string data)
    {
        _catalog = VoiceCatalog.Parse(File.ReadAllText(Path.Combine(data, "voice.json")));
        _picker = new VoicePicker(_catalog, _random.NextDouble);
        _triggers = new VoiceTriggers(_me);
        _banter = new BanterDirector(_catalog, _random.NextDouble);
        _tower = new TowerRadio(_catalog, _random.NextDouble);
        _routine = new DayRoutine(_catalog.Routine);
    }

    private bool Tessa => _places.Tessa(_me);
    private string Hero => Tessa ? "Anita" : "Tammo";
    private string Companion => Tessa ? "Tammo" : "Anita";

    /// <summary>Who rides along, every frame: for the talk in the car.</summary>
    public void SetRide(in RideState ride) => _ride = ride;

    /// <summary>What the local player flies, every frame: for the towers.</summary>
    public void SetFlight(in FlightState flight) => _flight = flight;

    private void Chatter(IEvent happened)
    {
        _requests.Clear();
        _triggers.For(happened, _places, _requests);
        foreach (var request in _requests) Say(request);
        switch (happened)
        {
            case WantedChanged e when e.Player == _me && e.Previous == 0 && e.Stars > 0:
                PoliceBark(_random.Next(3) switch { 0 => "stop_politie", 1 => "zet_kant", _ => "verdachte_voertuig" }, SpeechClass.React);
                break;
            case WantedChanged e when e.Player == _me && e.Previous is > 0 and < ScoreDirector.FlightStars && e.Stars >= ScoreDirector.FlightStars:
                PoliceBark(_random.Next(2) == 0 ? "achtervolging" : "handen_omhoog", SpeechClass.React);
                break;
            case PlayerArrested e when e.Player == _me:
                PoliceBark("aangehouden", SpeechClass.Job);
                Shout("opgepakt");
                break;
            case Gde.Combat.WeaponPickedUp e when e.Player == _me: Shout("wapen_opgepakt"); break;
            case MoneyChanged e when e.Player == _me && e.Delta >= 100: Shout("geld_opgepakt", 0.4); break;
            case CrimeCommitted e when e.Player == _me && e.Kind == CrimeKind.Theft: Shout("auto_gejat", 0.6); break;
            case Gde.Story.SceneCued e when e.Player == _me:
                CueStoryRecord(e.Scene);
                break;
            case StageStarted e when e.Player == _me:
                if (BarkRules.JobStarted(e.Step, e.Stage, Filming)) Shout("missie_gestart", 0.5);
                // the companion reads the goal of the stage
                if (e.Label is { } label && _catalog.Hints.TryGetValue(_texts[label], out var hint)) (_hint, _hintSpeaker, _hintAt) = (hint, Companion, _now + 2.5);
                break;
            case StepCompleted e when e.Player == _me:
                Shout("missie_gelukt");
                _banter.StepDone(e.Step);
                _routine.StepDone(e.Step);
                break;
            case MissionFailed e when e.Player == _me: Shout("missie_mislukt"); break;
            case Gde.Combat.PlayerSwimming e when e.Player == _me: Shout("water_panic", 0.7); break;
            case Gde.Progress.GestureMade { Kiss: true } e when e.Player == _me: Shout("kus"); break;

            case Gde.SideJobs.SideJobShiftDone e: _banter.After($"job:{e.Job}:{(e.Rounds > 0 ? "pass" : "fail")}"); break;
            case Gde.Activities.ActivityFinished e when e.Player == _me && e.Activity == "padel": _banter.After($"padel:{(e.Place == 1 ? "pass" : "fail")}"); break;
            case Gde.Activities.ActivityFinished e when e.Player == _me && e.Activity is "skutsje" or "fierljep-duel":
                _banter.After($"post-{(e.Activity == "skutsje" ? "skutsje" : "fierljep")}:{(e.Place == 1 ? "pass" : "fail")}");
                break;
            case Gde.Places.AreaEntered { Level: Gde.Places.AreaLevel.Neighbourhood, Area: { } area } e when e.Player == _me && _places.AreaName(area) is { } name:
                _banter.EnterDistrict(name);
                break;

            // the context lines and the talk in the car carry their recording
            case SpokenLine { Clip: { } clip } e when e.Player == _me:
                if (e.Kind == SpokenKind.Banter)
                {
                    // one conversation at a time: the catalogue of BanterDirector waits for this one
                    _banter.Stop();
                    _contextTalkUntil = _now + e.Seconds;
                }
                Speak(clip.StartsWith("audio/", StringComparison.Ordinal) ? clip["audio/".Length..] : clip, e.Kind == SpokenKind.Banter ? SpeechClass.Banter : SpeechClass.Job, over: e.Kind == SpokenKind.Banter);
                break;
            case StoryMessage e when e.Player == _me: ReadMessage(_texts[e.From], _texts[e.Text]); break;
            case PhoneMessage e when e.Player == _me: ReadMessage(_texts[e.Sender], _texts[e.Body]); break;
            case ChoiceMade e when e.Player == _me: SayShown(e.Reply, SpeechClass.Story); break;
            case Gde.Services.StreetSceneLine e: SayShown(e.Text, SpeechClass.Ambient); break;
            case Gde.Traffic.RageSaid e when e.Player == _me: SayShown(e.Line, SpeechClass.React); break;
            case Gde.Wardrobe.HairCut e when e.Player == _me: SayShown(e.Line, SpeechClass.React); break;
            case LessonSaid e when e.Player == _me: SayShown(e.Text, SpeechClass.Job); break;
            case Gde.Services.QuakeNews e: SayShown(e.Text, SpeechClass.Radio); break;
            case Gde.Services.CityEventVisited e when e.Player == _me: SayShown(e.Body, SpeechClass.Ambient); break;
            case CraftNotice e when e.Player == _me: SayShown(e.Text, SpeechClass.React); break;
            // most vehicle notices have no recording; the farmer who sees his tractor go has one
            case Gde.Vehicles.VehicleNotice e when e.Player == _me: SayShown(e.Text, SpeechClass.React); break;
            case BuildingEntered e when e.Player == _me: AtHome(); break;
            case Gde.Environment.TimeSkipped: AtHome(); break;
        }
    }

    // Kiekdoar breaks in on what just happened (audio.js sikkom clips), at most once a minute
    private void News(IEvent happened)
    {
        var flash = happened switch
        {
            StepCompleted e when e.Player == _me => "mission_up",
            WantedChanged e when e.Player == _me && e.Stars >= 2 && e.Stars > e.Previous => _random.Next(2) == 0 ? "wanted_up_1" : "wanted_up_2",
            Gde.Vehicles.VehicleWrecked => _random.Next(2) == 0 ? "wrecked_up_1" : "wrecked_up_2",
            Gde.Combat.NpcHit { Lethal: true } e when e.Attacker == _me => "kill_up",
            Gde.Pedestrians.PedestrianImpact { Speed: > 9 } => "pedkill_up",
            Gde.Environment.WeatherChanged { Kind: Gde.Environment.WeatherKind.Onweer } => "weather_storm_start",
            _ => null,
        };
        if (flash is null || !RadioOn || _now < _newsAt) return;
        if (Speak($"nieuws/{flash}_v{_random.Next(2)}.ogg", SpeechClass.Radio)) _newsAt = _now + 60;
    }

    private void Say(in VoiceRequest request)
    {
        if (!_picker.Has(request.Pool)) return;
        if (request.Gap > 0 && _asked.TryGetValue(request.Pool.StartsWith("career.", StringComparison.Ordinal) ? "career" : request.Pool, out var at) && _now - at < request.Gap) return;
        if (request.Chance < 1 && _random.NextDouble() >= request.Chance) return;
        ReadOnlySpan<string> who = request.Role switch
        {
            VoiceRole.Hero => [Hero],
            VoiceRole.Companion => [Companion],
            VoiceRole.Bubble => [_random.Next(2) == 0 ? "~m" : "~f", "~m", "~f"],
            _ => [],
        };
        if (_picker.Pick(request.Pool, who) is not { } line) return;
        _asked[request.Pool.StartsWith("career.", StringComparison.Ordinal) ? "career" : request.Pool] = _now;
        SayLine(line.Speaker, line.Line, request.Class, request.At);
    }

    /// <summary>A line of the catalogue by one speaker: recording, and subtitle or bubble.</summary>
    private bool SayLine(string speaker, string line, SpeechClass speech, WorldPos? at = null, bool over = false)
    {
        var key = new TextKey(line);
        if (!_clips.Voices.TryFind(speaker, _texts[key], out var recording)) return false;
        var bubble = speaker.StartsWith('~');
        var who = new TextKey(bubble ? "voice.who.passerby" : VoiceCatalog.SpeakerKey(speaker));
        if (!Speak(recording.Path, speech, bubble ? at : null, bubble ? null : ClearSubtitle, over)) return false;
        if (bubble && at is { } position) Barked?.Invoke(new Barked(0, key, position, recording.Path));
        else
        {
            _subtitled = true;
            Subtitle?.Invoke(who, key);
        }
        return true;
    }

    /// <summary>Says the recording of exactly this text, if anybody recorded it.</summary>
    public bool SayShown(TextKey text, SpeechClass speech = SpeechClass.React) =>
        _clips.Voices.TryFindText(_texts[text], out var recording) && Speak(recording.Path, speech);

    private void ReadMessage(string from, string body)
    {
        if (_clips.Voices.TryFindMessage(from, body, out var recording)) Speak(recording.Path, SpeechClass.Call);
    }

    private void Shout(string what, double chance = 1)
    {
        // no barks over a film, the ride or the flight: they have their own words
        if (Filming || _now < _shoutAt || _random.NextDouble() >= chance) return;
        var file = $"voicelines/{Hero.ToLowerInvariant()}/{what}{_random.Next(3) switch { 0 => "", var v => $"_v{v}" }}.ogg";
        if (!File.Exists(Path.Combine(_clips.Root, file))) return;
        if (Speak(file, SpeechClass.React)) _shoutAt = _now + ShoutGap;
    }

    private void PoliceBark(string call, SpeechClass speech) => Speak($"police/{call}_v{_random.Next(5)}.ogg", speech);

    private void AtHome()
    {
        if (_script.Count > 0 || _ride.Stars > 0) return;
        var fragment = _routine.Flashback() ?? _routine.Day(_environment.Hour, _places.Day, _ => true);
        foreach (var line in fragment?.Lines ?? []) _script.Enqueue((line.W, line.T));
    }

    private void UpdateChatter(double delta)
    {
        if (_hint is not null && !Filming && _now >= _hintAt)
        {
            // waits for the story to stop talking
            if (SayLine(_hintSpeaker!, _hint, SpeechClass.Banter) || _now > _hintAt + 20) _hint = null;
        }
        if (Speaking) _spokeAt = _now;
        // a talk at home is answered as fast as any other; its first line waits for the channel
        if (_script.TryPeek(out var next) && (_scripted is null ? _speech.CanSpeak(SpeechClass.Ambient, _now)
                : !Speaking && _now >= _spokeAt + Gde.Story.TalkTiming.Gap((_scripted.Value.Speaker, _scripted.Value.Line), (next.Speaker, next.Line), null, next.Line)))
        {
            _script.Dequeue();
            _scripted = SayLine(next.Speaker, next.Line, SpeechClass.Ambient, over: _scripted is not null) && _script.Count > 0 ? next : null;
        }
        else if (_script.Count == 0) _scripted = null;
        var talking = _banter.Update(delta, _ride with { Quiet = _ride.Quiet && _now >= _contextTalkUntil && (_chatting || _speech.CanSpeak(SpeechClass.Banter, _now)) },
            line => SpeechSeconds(new(line.Speaker), new(line.Line), null, 3));
        if (talking is { } banter) SayLine(banter.Speaker, banter.Line, SpeechClass.Banter, over: _chatting);
        _chatting = _banter.Talking;
        if (Tower && _tower.Update(delta, _flight, _speech.CanSpeak(SpeechClass.Call, _now)) is { } tower)
            SayLine(tower.Speaker, tower.Line, tower.Emergency ? SpeechClass.Mission : SpeechClass.Call);
    }
}
