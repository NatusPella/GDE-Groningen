using Gde.Core;
using Gde.Game.Map;
using Gde.Game.Story;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>Where the story's cast, journal and failure card meet the rest of the game.</summary>
public partial class Main
{
    private StoryStage _stage = null!;
    private StoryRoomView _storyRoom = null!;
    private CareerFilms _careerFilms = null!;
    private JournalPages _journal = null!;
    private FailPages _failPages = null!;
    private (string Step, bool Help, int Ticks)? _retry;

    private void SetupStory()
    {
        AddChild(_stage = new StoryStage(_session, Me, T)
        {
            Lead = LeadSpot,
            SeatOf = () => SeatOf(Me), Boarders = Boarders, Origin = () => (_originX, _originY),
            VehiclePaint = spec => MyVehicle is { } own ? VehicleModels.Models.PaintOf(own) : VehicleModels.Models.DefaultPaint(spec),
        });
        MapIcons.MissionSigns = _session.StoryContent.Layers.Icons;
        AddChild(_storyRoom = new StoryRoomView
        {
            Cut = (a, b, n) => _streamer.Cut(a, b, n),
            Closed = () => _interiors?.Recut(),
            Bare = (x, y, w, d) => _streamer.Bare(x, y, w, d),
        });
        SetupTalk();
        var data = GamePaths.DataSource();
        AddChild(_credits = new CreditsRoll(data, Translate));
        AddChild(_sideStories = new SideStoriesView(_session, Me));
        _careerFilms = new CareerFilms(_session.Football.Career);
        _journal = new JournalPages(_session.Story, _session.StoryContent, _talk, () => _briefer.Current, ReplayOpening, Translate, _session.StoryWorld.Sides,
            _session.SideSightings) { Me = Me };
        _failPages = new FailPages(_session.Story, _session.StoryContent, Translate, RetryStep, () => _sheet?.Close())
        {
            Me = Me, OfferHelp = () => _hud?.Settings.HelpOffer ?? true,
        };
    }

    private CreditsRoll _credits = null!;
    private SideStoriesView _sideStories = null!;
    private bool _creditsDue, _failWaits;
    // per session and per screen, like the JavaScript game: the same joke once
    private readonly HashSet<string> _failTalked = [];

    private void ShowSideStories()
    {
        if (_sideStories.Update(Focus, _originX, _originY) is { } bark) _hud?.SayText(T(bark.Id));
    }

    // the numbers of this player alone; a line without a count is left out
    private List<(string Big, string Small)> CreditNumbers()
    {
        var lines = new List<(string, string)>();
        foreach (var (stat, key, unit) in new[] { ("driven", "driven", 1000.0), ("sailed", "sailed", 1000.0), ("trainTrips", "trains", 1.0) })
            if (Math.Floor(_session.Progress.Stat(Me, stat) / unit) is > 0 and var n)
                lines.Add((string.Format(T($"credits.end.stat.{key}"), n), T($"credits.end.stat.{key}.small")));
        return lines;
    }

    private void ReplayOpening()
    {
        _sheet?.Close();
        foreach (var scene in _session.StoryContent.Steps.FirstOrDefault(x => x.Id == "M00")?.Stages.SelectMany(x => x.Scenes) ?? [])
            Handle(new SceneCued(Me, scene));
    }

    private void StoryMenu(Ui.Hud hud)
    {
        hud.AddMenu("story.ui.journal", () => Open(_journal));
        hud.AddMenu("story.ui.skip", () => { Send(new SkipStoryStep(Me)); _nav?.DropCard(); }, () => _session.Story.CanSkip(Me));
        hud.AddMenu("story.ui.credits", () => _credits.Play(CreditNumbers()), () => _session.Story.IsDone(Me, "E"));
        hud.AddMenu("story.ui.switch", () => Send(new SwitchCharacter(Me)));
    }

    // back to the start of the mission first; the start itself needs the player to be there
    private void RetryStep(string step, bool help)
    {
        _sheet?.Close();
        if (_session.StoryContent.IndexOf(step) is var i && i < 0) return;
        if (_session.StoryContent.Steps[i].Start is not { } start) return;
        if (!start.Contains(Focus)) Relocate(new WorldPos(start.X, start.Y));
        // a guest counts frames, and the new place has to reach the host first
        _retry = (step, help, Guest ? 30 : 3);
    }

    private void StoryTick()
    {
        // a guest has no fixed tick here: it is called every frame
        var seconds = Guest ? GetProcessDeltaTime() : Simulation.TickSeconds;
        TalkTick(seconds);
        RecapTick(seconds);
        ReturnTick(seconds);
        // the banner that says what went wrong first, then the question to try again
        if (_failWaits && !(_director?.Playing ?? false) && !(_hud?.FailurePending ?? false))
        {
            _failWaits = false;
            Open(_failPages);
        }
        StoryExtrasTick(seconds);
        // the credits wait for the films of the ending
        if (_creditsDue && !(_director?.Playing ?? false) && !(_sheet?.Visible ?? false))
        {
            _creditsDue = false;
            _credits.Play(CreditNumbers());
        }
        // without a screen (a benchmark) there is no stage
        // the story's people and the companion are in the film, not beside it
        if (!(_director?.Filming ?? false))
        {
            _storyRoom?.Tick(_session.Story.MissionOf(Me), MateRuns(), new WorldPos(FocusX, FocusY), !_driving && !Carried,
                (x, y) => _session.World.Terrain!.TerrainHeight(x, y), _people);
            if (_stage is not null) _stage.Indoors = _storyRoom?.Inside ?? false;
        }
        if (!(_director?.Filming ?? false)) _stage?.Tick(_people, _fleet, Focus, _driving || Carried, seconds);
        if (_retry is not { } retry) return;
        if (retry.Ticks > 0) _retry = retry with { Ticks = retry.Ticks - 1 };
        else
        {
            _retry = null;
            Send(new StartMission(Me, retry.Step, retry.Help));
        }
    }

    private const string ReturnSeen = "user://return-scene.txt";
    // above zero: a return scene waits for a calm moment
    private double _returnWait, _returnCalm;

    private void ReturnTick(double seconds)
    {
        if (_returnWait <= 0) return;
        if (_director is null || Guest || !_options.ReturnScene || _lan is { Online: true } || (_returnWait += seconds) > Gde.Story.ReturnScenes.GiveUp)
        {
            _returnWait = 0;
            return;
        }
        var calm = _ready && !Landing && !_driving && !Carried && !_director.Playing && !(_hud?.MenuOpen ?? true) && !(_sheet?.Visible ?? false)
            && _session.Police.Status(Me).Stars == 0 && _session.Story.MissionOf(Me) is null;
        _returnCalm = calm ? _returnCalm + seconds : 0;
        if (_returnCalm < Gde.Story.ReturnScenes.Calm) return;
        _returnWait = 0;
        var phase = Gde.Story.ReturnScenes.Phase(step => _session.Story.IsDone(Me, step));
        var last = Godot.FileAccess.FileExists(ReturnSeen) ? Godot.FileAccess.GetFileAsString(ReturnSeen) : null;
        if (Gde.Story.ReturnScenes.Pick(phase, last, Random.Shared.NextDouble()) is not { } scene) return;
        using (var file = Godot.FileAccess.Open(ReturnSeen, Godot.FileAccess.ModeFlags.Write)) file?.StoreString(scene.Id);
        var (film, spoken) = Gde.Cutscenes.ReturnFilm.Build(scene, T);
        _director.Play(film, spoken);
    }

    // the companion guides: along the route of the minimap to a near goal, on foot only
    private (double X, double Y)? LeadSpot(WorldPos from) =>
        _driving || Carried || _goalMarker is not { } goal || goal.DistanceTo(from) is > GuidePace.Within or < GuidePace.Ahead
        || _nav?.Route is not { Route: { } found } tracker
        // the route follows an own waypoint elsewhere: then there is nothing to lead along
        || _session.Map.Waypoint(Me) is { } marked && Math.Abs(marked.X - goal.X) + Math.Abs(marked.Y - goal.Y) > 1
            ? null : GuidePace.Spot(found.Points, tracker.Segment + 1, from.X, from.Y);

    private void StoryEvent(IEvent happened)
    {
        TalkEvent(happened);
        RememberChoice(happened);
        React(happened);
        if (happened is DrachtenNotice ride && ride.Player == Me) _hud?.Say(ride.Text.Id);
        if ((_hud?.Settings.CareerFilms ?? true) && _careerFilms?.For(happened, Me) is { } film) Handle(new SceneCued(Me, film));
        if (happened is StepCompleted { Step: "E" } ended && ended.Player == Me) _creditsDue = true;
        if (happened is StoryCarried carried && carried.Player == Me) Relocate(carried.To);
        else if (happened is MissionFailed failed && failed.Player == Me && !(_director?.Filming ?? false))
        {
            (_failPages.Step, _failPages.Reason) = (failed.Step, failed.Reason);
            // the first time the two have something to say about it; the card comes after that
            var scene = Gde.Story.StoryLayers.FailScene(failed.Step);
            if (_director is not null && !_noFilms && _session.StoryContent.Scene(scene) is not null && _failTalked.Add(scene))
            {
                Handle(new SceneCued(Me, scene));
            }
            _failWaits = true;
        }
    }
}
