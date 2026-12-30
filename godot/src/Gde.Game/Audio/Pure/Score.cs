using System.Text.Json;
using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Police;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Game.Audio;

public sealed record Mood(string Step, [property: System.Text.Json.Serialization.JsonPropertyName("mood")] string Key, int From, int To);

/// <summary>Which story moments have their own loop, and where the loops are (score.json plus the fixed scenario tracks).</summary>
public sealed record ScoreData(Mood[] Moods, Dictionary<string, string> Jobs, Dictionary<string, string> Files)
{
    private static readonly Dictionary<string, string> Fixed = new()
    {
        ["chase"] = "scenario/Redline_Ascent.mp3",
        ["chase_vlucht"] = "gmusic/Geen_stoplicht_houdt_ons_tegen.mp3",
        ["race"] = "scenario/Burnout_Threshold.mp3",
        ["kart"] = "scenario/kart_loop.mp3",
        ["padel"] = "scenario/padel_loop.mp3",
        ["golf"] = "scenario/golf_loop.mp3",
        ["klimtoren"] = "scenario/klimtoren_loop.mp3",
        ["trein"] = "scenario/trein_loop.mp3",
        ["bus"] = "scenario/bus_loop.mp3",
        ["boerderij"] = "scenario/boerderij_loop.mp3",
        ["vlucht"] = "scenario/vlucht_loop.mp3",
        ["fiets"] = "scenario/fiets_loop.mp3",
        ["menu"] = "scenario/menu_loop.mp3",
        ["pvp"] = "scenario/pvp_arena_loop.mp3",
        ["thuis"] = "scenario/thuis_loop.mp3",
        ["thema"] = "theme/moi_grunn_thema.mp3",
    };

    public static ScoreData Parse(string json) => JsonSerializer.Deserialize<ScoreData>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    public string? Path(string key) => Fixed.GetValueOrDefault(key) ?? Files.GetValueOrDefault(key);

    /// <summary>The loop under a film whose own music is off: that of its mission, else the calm one; none for the opening.</summary>
    public string? UnderFilm(string film) => film.StartsWith("opening", StringComparison.Ordinal) ? null
        : Moods.FirstOrDefault(m => m.Step == film.Split('.')[0])?.Key is { } key && Path(key) is not null ? key : "thuis";
}

/// <summary>
/// Follows the simulation's events for one player and says which music that player's situation asks for. Null is the radio.
/// </summary>
public sealed class ScoreTracker(ScoreData data, PlayerId me)
{
    private string? _activity, _job, _ride, _vehicle, _step;
    private int _stage, _shift;
    private bool _home;

    /// <summary>The photo mode is open: the calm loop of home.</summary>
    public bool Photo { get; set; }

    public int Stars { get; private set; }

    public void Note(IEvent happened, IAudioPlaces places)
    {
        switch (happened)
        {
            case WantedChanged e when e.Player == me: Stars = e.Stars; break;
            case StageStarted e when e.Player == me: (_step, _stage) = (e.Step, e.Stage); break;
            case StepCompleted e when e.Player == me && e.Step == _step: _step = null; break;
            case MissionFailed e when e.Player == me && e.Step == _step: _step = null; break;
            case ActivityStarted e when e.Player == me: _activity = e.Activity; break;
            case ActivityFinished e when e.Player == me: _activity = null; break;
            case ActivityAborted e when e.Player == me: _activity = null; break;
            case JobStarted e when e.Starter == me: (_shift, _job) = (e.Shift, e.Job); break;
            case JobEnded e when e.Shift == _shift: _job = null; break;
            case TrainBoarded e when e.Player == me: _ride = "trein"; break;
            case BusBoarded e when e.Player == me: _ride = "bus"; break;
            case TrainAlighted e when e.Player == me: _ride = null; break;
            case BusAlighted e when e.Player == me: _ride = null; break;
            case VehicleEntered e when e.Player == me: _vehicle = RideOf(places.VehicleFamily(e.Vehicle)); break;
            case VehicleExited e when e.Player == me: _vehicle = null; break;
            case Gde.Interiors.BuildingEntered e when e.Player == me: _home = places.AtHome(me); break;
            case Gde.Interiors.BuildingLeft e when e.Player == me: _home = false; break;
        }
    }

    public static string? RideOf(string? family) => family switch
    {
        "tractor" => "boerderij",
        "plane" or "helicopter" => "vlucht",
        "bicycle" => "fiets",
        _ => null,
    };

    /// <summary>After a load: forget what was going on; the next events tell it again.</summary>
    public void Reset() => (_activity, _job, _ride, _vehicle, _step, _stage, Stars, _home) = (null, null, null, null, null, 0, 0, false);

    private static string? ActivityKey(string? activity) => activity switch
    {
        "kartbaan" or "kart-tijdattack" => "kart",
        "ringrace" or "hogelandrit" => "race",
        "padel" => "padel",
        "discgolf" or "pitchputt" => "golf",
        "klimtoren" => "klimtoren",
        _ => null,
    };

    /// <summary>The wish before debouncing, without the chase (scenariomusic.js activityMusicKey).</summary>
    public string? Want(bool menuOpen)
    {
        if (menuOpen) return "menu";
        if (ActivityKey(_activity) is { } activity) return activity;
        var mood = data.Moods.FirstOrDefault(m => m.Step == _step && _stage >= m.From && _stage <= m.To)?.Key
            ?? (_job is null ? null : data.Jobs.GetValueOrDefault(_job));
        // at home and in the photo mode the calm loop wins over the bike, not over a story moment
        return mood ?? (_ride is null && (_home || Photo) ? "thuis" : null) ?? _ride ?? _vehicle;
    }
}

/// <summary>Debounce and priority of the loops (scenariomusic.js createScenarioDirector).</summary>
public sealed class ScoreDirector
{
    public const double ChaseStart = 2, ChaseStop = 6, ActivityStart = 0.4, ActivityStop = 1.5, MenuStart = 8, MenuStop = 2;
    public const int FlightStars = 3;

    private bool _chase;
    private double _chasing, _calm, _waited;
    private string? _current, _wish;

    public string? Update(double delta, string? want, int stars)
    {
        if (stars > 0) (_chasing, _calm) = (_chasing + delta, 0);
        else (_chasing, _calm) = (0, _calm + delta);
        if (!_chase && _chasing >= ChaseStart) _chase = true;
        else if (_chase && _calm >= ChaseStop) _chase = false;

        if (want == _current) (_waited, _wish) = (0, want);
        else
        {
            if (want != _wish) (_wish, _waited) = (want, 0);
            _waited += delta;
            var wait = want == "menu" ? MenuStart : want is not null ? (_current is not null ? 0 : ActivityStart)
                : _current == "menu" ? MenuStop : ActivityStop;
            if (_waited >= wait) (_current, _waited) = (want, 0);
        }
        if (_current is "menu" or "race" or "kart") return _current;
        return _chase ? stars >= FlightStars ? "chase_vlucht" : "chase" : _current;
    }
}
