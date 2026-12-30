using System.Text.Json;
using Gde.Activities;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Game.Ui;
using Gde.Pedestrians;
using Gde.Places;
using Gde.Police;
using Gde.Progress;
using Gde.SideJobs;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// What is said to the player behind this screen: mission instructions, the talk on the road and context lines.
/// All of it is local, for a guest as for the host; the audio listens to <see cref="SpokenLine"/>.
/// </summary>
public partial class Main
{
    private const double LandmarkReach = 90, LandmarkLineReach = 40, FarGoal = 1500;

    private TalkContent _talk = null!;
    private MissionBriefer _briefer = null!;
    private Banter _banter = null!;
    private ContextTalk _context = null!;
    private Dictionary<string, double> _heard = [];
    private readonly HashSet<string> _seenPlaces = [], _seenLines = [];
    private Action<SpokenLine> _speak = null!;
    private double _banterLeft, _nearCheck, _fastFor, _hourWas = -1;
    private int _starsWas, _farStage = -1, _shift = -1;
    private bool _crashed, _talked;
    private int _farHints;
    private double _farHintNext;

    private static string HeardPath => ProjectSettings.GlobalizePath("user://talk-heard.json");

    private void SetupTalk()
    {
        _talk = TalkContent.Load(GamePaths.DataSource("talk"));
        try { _heard = JsonSerializer.Deserialize<Dictionary<string, double>>(File.ReadAllText(HeardPath)) ?? []; }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException) { _heard = []; }
        _speak = Handle;
        MakeTalk();
    }

    // the same dictionary stays: the banter holds it
    private void ReloadHeard()
    {
        try
        {
            var read = JsonSerializer.Deserialize<Dictionary<string, double>>(File.ReadAllText(HeardPath)) ?? [];
            _heard.Clear();
            foreach (var (key, value) in read) _heard[key] = value;
        }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException) { }
    }

    // one of each for the player of this screen; a guest is told who that is after joining
    private void MakeTalk()
    {
        var me = Me;
        _briefer = new MissionBriefer(_talk, me);
        _banter = new Banter(_talk, me, step => _session.Story.IsDone(me, step), _heard,
            () => DateTimeOffset.UtcNow.ToUnixTimeSeconds(), Random.Shared);
        _context = new ContextTalk(_talk, me, () => _session.Story.IsTessa(me), Random.Shared);
    }

    private void ForgetTalk()
    {
        if (_talk is null) return;
        MakeTalk();
        _seenPlaces.Clear();
        (_starsWas, _farStage, _shift, _hourWas) = (0, -1, -1, -1);
        (_banterLeft, _fastFor, _nearCheck, _crashed) = (0, 0, 0, false);
        _hud?.Subtitle("");
    }

    private void TalkTick(double delta)
    {
        if (_talk is null) return;
        if (_briefer.Player != Me) MakeTalk();
        var mission = _session.Story.MissionOf(Me);
        var stars = _session.Police.Status(Me).Stars;
        var filming = _director?.Filming ?? false;
        var speed = _driving ? Math.Abs(_speed) : 0;

        _context.Tick(delta);
        _briefer.Tick(mission, delta, _speak);
        if (stars > 0 && _starsWas == 0) _context.Say("streetbarks.cop-lines", _speak);
        if (stars == 0 && _starsWas > 0) _context.Card(0, _speak);
        _starsWas = stars;
        FarGoalHint(mission);
        Around(delta, speed);

        _banter.Tick(new BanterInput
        {
            Together = _driving && !Carried,
            Busy = filming || mission is not null || _session.SideJobs.RunOf(Me) is not null,
            Speed = speed,
            Stars = stars,
            Crashed = _crashed,
            Step = _session.Story.CurrentStep(Me)?.Id,
            Long = _driving && _goalMarker is { } goal && goal.DistanceTo(Focus) > Banter.LongRide,
        }, delta, _speak);
        _crashed = false;

        if (_banterLeft > 0 && (_banterLeft -= delta) <= 0 && !filming) _hud?.Subtitle("");
    }

    // a new goal far away: how to get there
    private void FarGoalHint(StoryRun? mission)
    {
        var stage = mission?.Current;
        var index = mission?.Stage ?? -1;
        if (index == _farStage) return;
        _farStage = index;
        // never while somebody else is already driving you, at most once in ten minutes, and quiet after four times (ovhint.js)
        if (Carried || _farHints >= 4 || Time.GetTicksMsec() / 1000.0 < _farHintNext) return;
        if (stage?.At is { } at && Math.Sqrt(Math.Pow(at.X - Focus.X, 2) + Math.Pow(at.Y - Focus.Y, 2)) > FarGoal)
        {
            (_farHints, _farHintNext) = (_farHints + 1, Time.GetTicksMsec() / 1000.0 + 600);
            _context.Say("ovhintlines.ov-hint-lines.tekst", _speak);
        }
    }

    // the places passed and what happens outside
    private void Around(double delta, double speed)
    {
        if ((_fastFor = speed > Banter.Fast ? _fastFor + delta : 0) > 2 && _fastFor - delta <= 2) _banter.Situation("speed");
        var hour = _session.Clock.Hour;
        if (_hourWas >= 0 && _hourWas < 22 && hour >= 22) _banter.Situation("night");
        if (_hourWas >= 0 && _hourWas < 5.8 && hour >= 5.8 && hour < 8) _banter.Situation("dawn");
        _hourWas = hour;

        if ((_nearCheck -= delta) > 0 || _nav?.Places is not { } places) return;
        _nearCheck = 2;
        LiveBusHint();
        foreach (var place in places)
        {
            if (place.Kind != Gde.Game.Map.PlaceKind.Landmark) continue;
            var distance = Math.Sqrt(Math.Pow(place.X - Focus.X, 2) + Math.Pow(place.Y - Focus.Y, 2));
            if (distance > LandmarkReach) continue;
            _banter.Near(place.Name);
            if (distance <= LandmarkLineReach && _seenPlaces.Add(place.Name))
                _context.Say("placelines.landmark-lines." + Slug(place.Name), _speak);
            // hero buildings and offices carry a written line of their own
            var line = "places.line." + Slug(place.Name);
            if (distance <= LandmarkLineReach && _texts[new TextKey(line)] is var told && told != line && _seenLines.Add(place.Name))
                _hud?.SayText(told);
        }
    }

    private readonly Gde.Transit.BusView[] _liveNear = new Gde.Transit.BusView[8];

    // once ever: a bus that drives on its live position is close by (busmelding.js)
    private void LiveBusHint()
    {
        const string key = "hint:livebus";
        if (_heard.ContainsKey(key) || _session.Buses is not { Live: not null } buses) return;
        var count = buses.Near(Focus, 300, _liveNear);
        for (var i = 0; i < count; i++)
        {
            if (_liveNear[i].Id.Run >= 0) continue;
            _hud?.SayText(T("ui.bus.live_near"));
            _heard[key] = 1;
            _talked = true;
            SaveHeard();
            return;
        }
    }

    private static string Slug(string name)
    {
        var plain = name.ToLowerInvariant().Normalize(System.Text.NormalizationForm.FormD)
            .Where(c => System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c) != System.Globalization.UnicodeCategory.NonSpacingMark);
        return string.Join('-', new string(plain.Select(c => char.IsAsciiLetterOrDigit(c) ? c : ' ').ToArray())
            .Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    private void TalkEvent(IEvent happened)
    {
        if (_talk is null) return;
        _briefer.On(happened, _speak);
        if (CardFor(happened) is { } card) _context.Card(card, _speak);
        switch (happened)
        {
            case SpokenLine line when line.Player == Me && line.Kind == SpokenKind.Banter:
                _talked = true;
                if (!(_director?.Filming ?? false))
                {
                    _hud?.Subtitle($"{(line.Speaker is { } who ? T(who.Id) + ": " : "")}{T(line.Text.Id)}");
                    _banterLeft = line.Seconds;
                }
                break;
            case VehicleImpact hit when hit.Strength > 0.3 && _session.Vehicles.Find(hit.Vehicle)?.Driver == Me:
                _crashed = true;
                break;
            case StepCompleted done when done.Player == Me:
                _banter.After(done.Step + ":pass");
                SaveHeard();
                break;
            case MissionFailed failed when failed.Player == Me:
                _banter.After(failed.Step + ":fail");
                break;
            case JobStarted started when started.Starter == Me:
                _shift = started.Shift;
                break;
            case JobJoined joined when joined.Player == Me:
                _shift = joined.Shift;
                break;
            case SideJobShiftDone shift when shift.Shift == _shift:
                _banter.After($"job:{shift.Job}:{(shift.Rounds > 0 ? "pass" : "fail")}");
                break;
            case ActivityStarted started when started.Player == Me:
                _context.GameStarted(started.Activity, _speak);
                break;
            case ActivityCue cue when cue.Player == Me:
                _context.GameCue(cue.Activity, cue.Cue, _speak);
                break;
            case ActivityFinished finished when finished.Player == Me:
                _context.GameFinished(finished.Activity, finished.Medal > 0 || finished.NewRecord, _speak);
                break;
            case ActivityXp xp when xp.Player == Me:
                _context.Bark(xp.Trade, _session.Economy.Career.Level(Me, xp.Trade), _speak);
                break;
            case CareerLevelUp up when up.Player == Me:
                _context.Bark(up.Trade, up.Level, _speak);
                break;
            case AreaEntered { Level: AreaLevel.Neighbourhood, Area: { } area } entered when entered.Player == Me:
                if (_session.PlaceCatalog.Area(area) is { } named) _banter.Entered(T(named.Name.Id));
                break;
            case WeatherChanged weather when weather.Region == WeatherSystem.RegionAt(Focus.X, Focus.Y):
                if (weather.Kind is WeatherKind.Motregen or WeatherKind.Regenbui) _banter.Situation("rain");
                else if (weather.Kind == WeatherKind.Onweer) _banter.Situation("onweer");
                break;
        }
    }

    // which line of cardlines.js answers this
    private int? CardFor(IEvent happened) => happened switch
    {
        PlayerFined e when e.Player == Me => 1,
        WitnessReported e when e.Player == Me => 2,
        SpeedCameraRecord e when e.Player == Me => 4,
        VehicleDisabled e when _session.Vehicles.Find(e.Vehicle)?.Driver == Me => 5,
        PlayerPlunged e when e.Player == Me => 6,
        PlayerSwimming e when e.Player == Me && e.Exhausted => 7,
        WeatherChanged { Kind: WeatherKind.Onweer } e when e.Region == WeatherSystem.RegionAt(Focus.X, Focus.Y) => 8,
        ItemDiscovered { Set: "eierballen" } e when e.Player == Me => e.Found == e.Total ? 10 : 9,
        UnlockEarned e when e.Player == Me => 11,
        ResultRecorded e when e.Player == Me && e.Medal > 0 => 13,
        TrainTaken e when e.Player == Me => 14,
        SideJobRefused e when e.Player == Me => 15,
        _ => null,
    };

    private void SaveHeard()
    {
        if (!_talked) return;
        _talked = false;
        try { File.WriteAllText(HeardPath, JsonSerializer.Serialize(_heard)); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { GD.PushWarning($"talk: {e.Message}"); }
    }
}
