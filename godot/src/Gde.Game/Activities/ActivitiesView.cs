using Gde.Game.Audio;
using Gde.Activities;
using Gde.Core;
using Gde.Game.Activities.Stage;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Activities;

/// <summary>
/// Presentation and input of all activities for one player: world markers, start prompt, scoreboard,
/// controls and a simple view per game. Reads the simulation and only talks back through commands.
/// </summary>
public sealed partial class ActivitiesView : Node3D
{
    private const double MarkerRange = 600, ResultSeconds = 9;

    private readonly Simulation _simulation;
    private readonly ActivitySystem _system;
    private readonly Texts _texts;
    private readonly PlayerId _me;
    private readonly GameInput _input;
    private readonly Action<ICommand> _send;
    private readonly List<ActivitySpot> _spots;
    private readonly List<(ActivitySpot Spot, Node3D Node)> _markers = [];
    private readonly ActivityProps _props = new();
    private readonly SportProps _sports = new();
    private readonly ActivityScene _scene = new();
    private readonly CourseSet _course = new();
    private readonly SceneFrame _frame = new();

    /// <summary>What this player sees of a running game; Kind is None without one.</summary>
    public SceneFrame Scene => _frame;
    private readonly Random _chatter = new();
    private ActivityPanel _panel = null!;

    private double _focusX, _focusY;
    private int _choice, _option;
    private Difficulty _difficulty = Difficulty.Normal;

    /// <summary>Activities start at the difficulty of the save.</summary>
    public void UseDifficulty(Gde.Combat.Difficulty level) =>
        _difficulty = level == Gde.Combat.Difficulty.Ontspannen ? Difficulty.Relaxed : level == Gde.Combat.Difficulty.Uitdagend ? Difficulty.Hard : Difficulty.Normal;
    private ActivitySpot? _near;
    private string _running = "";
    private int _runningOption;
    private Difficulty _runningDifficulty;
    private (string Activity, double Seconds)? _invite;
    private readonly List<ActivityFinished> _ranking = [];
    private double _resultLeft, _toastLeft;
    private string _toast = "";
    private ActivityFinished? _result;
    private readonly CardModel _card = new();
    private readonly CueState _cues = new();
    private readonly GolfEtiquette _etiquette = new();
    private readonly List<CardRow> _board = [];
    private double _boardLeft, _bannerLeft;
    private CardRow? _banner;
    private readonly RestartHold _restart = new();

    private ActivitiesView(Simulation simulation, ActivitySystem system, Texts texts, PlayerId me, GameInput input, Action<ICommand>? send)
    {
        (_simulation, _system, _texts, _me, _input) = (simulation, system, texts, me, input);
        _send = send ?? simulation.Enqueue;
        _spots = ActivitySpots.All(system.Data);
    }

    /// <param name="send">Takes the commands: the simulation's queue, or the line to the host.</param>
    public static ActivitiesView Create(Simulation simulation, ActivitySystem system, Texts texts, PlayerId me, GameInput input, Action<ICommand>? send = null) =>
        new(simulation, system, texts, me, input, send);

    /// <summary>True while the running game owns the movement keys: do not walk or drive.</summary>
    /// <summary>Where the wind comes from in a sailing match, else nothing.</summary>
    public double? WindFrom => _frame.Kind == SceneKind.Regatta ? _frame.Value : null;

    public bool CapturesMovement => _frame.Kind is >= SceneKind.Football and <= SceneKind.Dive
        || _system.RunOf(_me) is { Done: false } run && run is not (CheckpointRun or DriftRun or OutcomeRun or HerdRun or WheelRun);

    /// <summary>A guest has no runs of its own: the scene the host sends fills the frame instead.</summary>
    public Func<SceneFrame, bool>? Remote { get; set; }

    /// <summary>Whether the police is after this player: then no card of a place stands by.</summary>
    public Func<bool>? Chased { get; set; }
    /// <summary>The height of the land, for the sets that stand on it.</summary>
    public Func<double, double, double>? Ground
    {
        set
        {
            _scene.Ground = _course.Ground = _groundOf = value;
            if (_ghost is not null) _ghost.Ground = value;
        }
    }

    public Func<double, double, bool>? FreeSpot { set => _scene.FreeSpot = value; }

    /// <summary>The model of the ghost: that of the vehicle driven, out of this catalogue.</summary>
    public void ShapeGhost(Gde.Vehicles.VehicleCatalog catalog, Func<Gde.Vehicles.VehicleSpec?> vehicle) => (_ghost.Catalog, _ghost.Vehicle) = (catalog, vehicle);

    private Func<double, double, double>? _groundOf;
    private GhostCar _ghost = null!;
    private readonly FerrisWheel _wheel = new();
    /// <summary>True while a set stands in for the walking figure of this player.</summary>
    public bool HidesPlayer => _scene.HidesPlayer || _course.Active;
    /// <summary>A board, lane or wall with its own camera stands in the picture.</summary>
    public bool Staged => _course.Active;

    public (double X, double Y)? StagedAt => _course.Spot;

    /// <summary>Where an activity starts, to try it out.</summary>
    /// <summary>Whether this player has a line in the water.</summary>
    public bool Fishing => _running.Length > 0 && _system.Data.Find(_running)?.Rules == "fishing";

    /// <summary>Set after a ride on the fair, for the crowd to take.</summary>
    public (WorldPos? At, int Medal)? Applause;

    public WorldPos? SpotOf(string activity) => _spots.Find(s => s.Definition.Id == activity) is { } spot ? new WorldPos(spot.X, spot.Y) : null;

    /// <summary>Starts an activity as the start prompt would (for tests from the command line).</summary>
    public void Start(string activity)
    {
        // one at a time: the game still running (and its camera) goes first
        if (_system.RunOf(_me) is not null) _send(new QuitActivity(_me));
        (_running, _runningDifficulty, _runningOption) = (activity, Difficulty.Normal, 0);
        _send(new StartActivity(_me, activity));
    }

    public override void _Ready()
    {
        AddChild(_props);
        AddChild(_sports);
        AddChild(_ghost = new GhostCar(_system, _me) { Ground = _groundOf });
        AddChild(_scene);
        AddChild(_course);
        AddChild(_wheel);
        _panel = new ActivityPanel();
        AddChild(_panel);
        JobCard.Words(T);
        var seen = new HashSet<(double, double)>();
        foreach (var spot in _spots)
        {
            // activities that share a spot share the marker
            if (!seen.Add((spot.X, spot.Y))) continue;
            var marker = Marker(T(spot.Definition.Title));
            _markers.Add((spot, marker));
            AddChild(marker);
        }
    }

    private static Node3D Marker(string title)
    {
        var node = new Node3D { Visible = false };
        var colour = new Color(Map.MapStyle.Activity, 0.85f);
        var material = new StandardMaterial3D { AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        node.AddChild(new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = 1.6f, OuterRadius = 2f }, Position = new Vector3(0, 0.15f, 0), MaterialOverride = material });
        node.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.08f, BottomRadius = 0.08f, Height = 4 }, Position = new Vector3(0, 2, 0), MaterialOverride = material });
        node.AddChild(Ui.WorldText.Marker(title, 4.6f));
        return node;
    }

    private string T(TextKey key) => _texts[key];
    private string T(string key) => _texts[new TextKey(key)];
    private string F(string key, params object[] args) => string.Format(Dutch.Culture, T(key), args);

    /// <summary>Call once per frame after the camera and player have been placed. Coordinates are world metres.</summary>
    public void UpdateFrame(double delta, double originX, double originY, double focusX, double focusY)
    {
        (_focusX, _focusY) = (focusX, focusY);
        foreach (var (spot, node) in _markers)
        {
            // no start rings across a set that is being played on
            var near = _frame.Kind == SceneKind.None && !_course.Active && _system.RunOf(_me) is null
                && Math.Abs(spot.X - focusX) < MarkerRange && Math.Abs(spot.Y - focusY) < MarkerRange;
            node.Visible = near;
            if (near) node.Position = new Vector3((float)(spot.X - originX), 0, (float)(spot.Y - originY));
        }
        _toastLeft -= delta;
        _etiquette.Tick(delta);
        _boardLeft -= delta;
        _bannerLeft -= delta;
        _resultLeft -= delta;
        if (_invite is { } invite) _invite = invite.Seconds > delta ? (invite.Activity, invite.Seconds - delta) : null;

        var run = _system.RunOf(_me);
        FillFrame(run);
        if (_frame.Kind != SceneKind.None && _frame.Kind != SceneKind.Race) SendSceneControls();
        else if (run is not null) SendControls(delta, run);
        else ResetControls();
        if (_restart.Step(delta, run is CheckpointRun { Done: false } && Down("minigame_alt"))) _send(new RestartActivity(_me));
        _near = run is null && _frame.Kind == SceneKind.None && !_system.IsBusy(_me) ? Nearest() : null;
        _scene.Show(_frame, originX, originY, delta, T);
        _props.Show(run, _system.Data, originX, originY);
        _course.Show(run, run is null || _system.ActivityOf(_me) is not { } playing ? null : SpotOf(playing), _aim, originX, originY, delta);
        _sports.Show(run, originX, originY);
        _ghost.Show(originX, originY);
        _wheel.Show(run is WheelRun { Done: false } || run is null && _frame.Activity == "hoogvlieger", originX, originY, focusX, focusY, delta, _groundOf);
        ShowPanel(run);
    }

    private void FillFrame(ActivityRun? run)
    {
        if (run is not null) _frame.Capture(_system.ActivityOf(_me)!, run, _system.Data, _focusX, _focusY, (set, id) => _system.HasFound(_me, set, id));
        else if (_broadcast is not null)
        {
            if (Down("foot_interact")) _broadcast = null;
            _frame.Clear();
            FillBroadcast();
        }
        else if (Remote?.Invoke(_frame) != true) _frame.Clear();
    }

    private List<ActivitySpot> InReach() => _spots
        .Where(s => Math.Pow(s.X - _focusX, 2) + Math.Pow(s.Y - _focusY, 2) <= s.Reach * s.Reach)
        .OrderBy(s => Math.Pow(s.X - _focusX, 2) + Math.Pow(s.Y - _focusY, 2))
        .ToList();

    private ActivitySpot? Nearest()
    {
        var reach = InReach();
        return reach.Count == 0 ? null : reach[_choice % reach.Count];
    }

    private static int Options(ActivityDefinition def) => def.Rules switch { "carillon" => CarillonRun.TuneCount, "football" => 4, "drill" => 5, "padel" or "climb" => 2, _ => 1 };

    private string Prompt()
    {
        if (_invite is { } invite) return F("activitiesui.invite", Title(invite.Activity), (int)Math.Ceiling(invite.Seconds));
        if (_near is not { } spot) return "";
        var def = spot.Definition;
        // keys with one word each: three spaces make the next key cap (route B: the HUD says no more than it must)
        var text = F("activitiesui.start", T(def.Title));
        if (def.Fee > 0) text += " · " + F("activitiesui.fee", def.Fee);
        text += "   " + F("activitiesui.difficulty", T("activitiesui.difficulty." + _difficulty));
        if (Options(def) > 1) text += "   " + T($"activitiesui.{(def.Rules is "football" or "drill" or "padel" or "climb" ? def.Rules : "tune")}.{_option % Options(def)}");
        if (InReach().Count > 1) text += "   " + T("activitiesui.next");
        return text;
    }

    /// <summary>The start spot at hand with its choices; the keys are read here, the wheel calls the same.</summary>
    public (double X, double Y, string Title, string Info, List<Gde.Ui.Choice> Choices)? Nearby
    {
        get
        {
            if (_invite is not null || _near is not { } spot) return null;
            var def = spot.Definition;
            var info = def.Fee > 0 ? F("activitiesui.fee", def.Fee) : "";
            var choices = new List<Gde.Ui.Choice>
            {
                new(Verb("activitiesui.start", T(def.Title)), () => Start(spot), "", Icon: "trophy", Cap: KeyWord("foot_use")),
                new(Verb("activitiesui.difficulty", T("activitiesui.difficulty." + _difficulty)), NextDifficulty, "", Icon: "speedometer", Cap: KeyWord("activity_difficulty")),
            };
            if (Options(def) > 1)
                choices.Add(new(Gde.Ui.PromptParts.Verb(T($"activitiesui.{(def.Rules is "football" or "drill" or "padel" or "climb" ? def.Rules : "tune")}.{_option % Options(def)}")),
                    () => _option = (_option + 1) % Options(def), "", Icon: "music-notes", Cap: KeyWord("activity_option")));
            if (InReach().Count > 1) choices.Add(new(Verb("activitiesui.next"), () => _choice++, "", Icon: "omdraaien", Cap: KeyWord("activity_next")));
            return (spot.X, spot.Y, T(def.Title), info, choices);
        }
    }

    public IReadOnlyList<ActivitySpot> Spots => _spots;

    private string Verb(string key, params object[] args) => Gde.Ui.PromptParts.Verb(F(key, args));

    private string KeyWord(string action) => _input.Glyphs.Of(action) is { } glyph ? Controls.Glyphs.Word(glyph, T) : "";

    private string Title(string activity) => _system.Data.Find(activity) is { } def ? T(def.Title) : activity;

    /// <summary>Feed every event of a simulation step.</summary>
    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case ActivityInvited invited when invited.Player == _me:
                _invite = (invited.Activity, invited.Seconds);
                break;
            case ActivityStarted started when started.Player == _me:
                _invite = null;
                _running = started.Activity;
                _cues.Reset();
                _board.Clear();
                _bannerLeft = 0;
                Say(started.Activity, "start");
                if (_system.Data.Find(started.Activity)?.Rules == "pitchputt")
                {
                    _etiquette.Start();
                    Toast(T($"activities.etiquette.hello.{_chatter.Next(2)}") + (_toastLeft > 0 ? "\n" + _toast : ""), 4);
                }
                _resultLeft = 0;
                _ranking.Clear();
                break;
            case ActivityRefused refused when refused.Player == _me:
                Toast(T(refused.Reason));
                break;
            case ActivityAborted aborted when aborted.Player == _me:
                _frame.Clear();
                Toast(F("activitiesui.stopped", Title(aborted.Activity)));
                break;
            case ActivityCue cue when cue.Player == _me:
                Cue(cue);
                break;
            case PadelEveningStanding standing when standing.Player == _me:
                Toast(standing.Next.Length == 0 ? F("activitiesui.padel.done", standing.Rank)
                    : F("activitiesui.padel.next", standing.Played, standing.Of, standing.Rank, T("activities.padel.pair." + standing.Next)), 9);
                break;
            case ActivityFinished finished:
                Finished(finished);
                break;
            case TackleBought bought when bought.Player == _me:
                Toast(F("activitiesui.bought", T(bought.Name), bought.Price));
                break;
            // a landmark is already named by the progress notice: one fact, one place
            case ItemDiscovered item when item.Player == _me && item.Set != "herkenningspunten":
                var found = F("activitiesui.found", T("activitiesui.set." + item.Set), item.Found, item.Total);
                Toast(item.Set == "duikvondsten" ? T("activities.item.duikvondsten." + item.Item) + " · " + found : found);
                break;
        }
    }

    // somebody at the course reacts; returns whether a line was shown
    private bool Say(string activity, string moment)
    {
        if (_system.Data.Find(activity) is not { } def || _system.Data.Banter?.Pick(def.Rules, moment, _chatter) is not { } line) return false;
        // the carbid farmers have no set name: the speaker is part of the line
        var key = $"activities.banter.{ActivityBanter.SetOf(def.Rules)}.who";
        var who = T(key);
        Toast(who != key ? who + ": " + T(line) : T(line), 3.5);
        ShownText.Say(who != key ? who + ": " + T(line) : T(line));
        return true;
    }

    private void Toast(string text, double seconds = 3) => (_toast, _toastLeft) = (text, seconds);

    /// <summary>The fish just landed, to hold up; the time runs out in <see cref="Landed"/>.</summary>
    public (string Species, double Kg, ulong Until)? Landed { get; private set; }

    private void Cue(ActivityCue cue)
    {
        if (cue.Cue.StartsWith("catch:", StringComparison.Ordinal)) Landed = (cue.Cue[6..], cue.Value, Godot.Time.GetTicksMsec() + 2500);
        var at = cue.Cue.IndexOf(':');
        var (name, detail) = at < 0 ? (cue.Cue, "") : (cue.Cue[..at], cue.Cue[(at + 1)..]);
        _cues.Apply(name, cue.Value);
        // the feel of your own hit: a short rumble, and for a very good one a moment of stillness and a nudge
        if (name is "pala" or "smash")
        {
            _input.Shake("racket", name == "smash" ? 1 : Math.Max(0.15, cue.Value));
            _scene.Hit(cue.Value, name == "smash");
        }
        var key = "activitiesui.cue." + name;
        if (name.StartsWith("football.", StringComparison.Ordinal)) _scene.Director?.On(name["football.".Length..]);
        if (name == "say") Commentary(detail);
        else if (name == "incident")
        {
            _banner = MatchBoard.Banner(detail, T, (k, a) => F(k, a));
            _bannerLeft = MatchBoard.BannerSeconds;
        }
        else if (name == "board") _boardLeft = MatchBoard.Rows(detail, T, (k, a) => F(k, a), _board) ? ResultSeconds : MatchBoard.Seconds;
        else if (name == "goals") GoalBanner(detail);
        else if (name == "catch") Toast(F(key, T("activitiesui.fish." + detail), cue.Value));
        else if (_texts[new TextKey(key)] != key) Toast(F(key, cue.Value), 1.5);
        if (_system.Data.Find(cue.Activity) is { } def && ActivityBanter.MomentOf(def.Rules, name, cue.Value) is { } moment) Say(cue.Activity, moment);
        Etiquette(cue.Activity, name, cue.Value);
    }

    // Wolfie and Sir Cedric on the pitch and putt course
    private void Etiquette(string activity, string cue, double value)
    {
        if (_system.Data.Find(activity)?.Rules != "pitchputt") return;
        var key = cue switch
        {
            "over_par" => _etiquette.AfterHole((int)value, _chatter.NextDouble()),
            "ace" => _etiquette.AfterHole(-2, _chatter.NextDouble()),
            "shot" => _etiquette.Stroke(_chatter.NextDouble()),
            _ => null,
        };
        if (key is null) return;
        var line = T($"activities.etiquette.{key}.{_chatter.Next(2)}");
        // under the reaction of the caddie, when there is one
        Toast(_toastLeft > 0 && cue != "shot" ? _toast + "\n" + line : line, 4);
    }

    // "goals:team|score|home scorers|away scorers"
    private void GoalBanner(string detail)
    {
        var parts = detail.Split('|');
        if (parts.Length < 4) return;
        var lines = string.Join("   ", parts.Skip(2).Where(p => p.Length > 0));
        Toast($"Doelpunt! {parts[1]}" + (lines.Length > 0 ? "\n" + lines : ""), 3.2);
    }

    // "say:moment.voice.index|player|home|away|score", made by the match
    private void Commentary(string line)
    {
        var parts = line.Split('|');
        if (parts.Length < 5) return;
        var who = parts[0].Split('.') is [_, var voice, _] ? voice : "h";
        Toast(T("football.commentator." + who) + ": " + F("football.commentary." + parts[0], parts[1], Club(parts[2]), Club(parts[3]), parts[4], "", "", "", ""), 3.5);
    }

    private string Club(string id) => T("football.club." + id);

    private void Finished(ActivityFinished finished)
    {
        // a contest reports everyone in the same step; keep them all for the ranking
        if (finished.Activity != _running) return;
        if (finished.Place > 0) _ranking.Add(finished);
        if (finished.Player != _me) return;
        var def = _system.Data.Find(finished.Activity)!;
        // the climb without a clock has no result card: the top and the view are the reward
        if (def.Rules == "climb" && _runningOption == 1)
        {
            Toast(T("activitiesui.climb.top"), 8);
            return;
        }
        _result = finished;
        _resultLeft = ResultSeconds;
        Say(finished.Activity, ActivityBanter.End(finished.Medal));
        if (def.Rules == "bumper") Applause = (SpotOf(finished.Activity), finished.Medal);
    }

    // one start card for every activity (game/js/startkaart.js): the goal, what a medal asks, who can join and the record
    private void StartCard(ActivityDefinition def)
    {
        Head(def);
        var free = def.Rules == "climb" && _option % Options(def) == 1;
        if (def.Medals is { } medals && !free)
            for (var i = medals.Length - 1; i >= 0; i--)
            {
                var row = ActivityFormat.Score(def, medals[i]);
                // what it pays, so the medal is worth going for; the fixed prize of every run has its own row
                var prize = def.Payout is Payout.PerRun or Payout.FromBronze ? 0 : _system.PrizeFor(def, _me, i + 1, _difficulty, _option % Options(def), _simulation.TickCount);
                _card.Rows.Add(new CardRow(prize > 0 ? F("activitiesui.card.prize", row, prize) : row, Level: i + 1));
            }
        if (def.Payout is Payout.PerRun or Payout.FromBronze && def.Premium > 0 && !free)
            _card.Rows.Add(new CardRow(F(def.Payout == Payout.PerRun ? "activitiesui.card.every_run" : "activitiesui.card.from_bronze", def.Premium), "coins"));
        if (def.Together != Together.Solo && !free) _card.Rows.Add(new CardRow(def.MaxPlayers.ToString(Dutch.Culture), "users-three"));
        if (!free && _system.Record(_me, def.Id, _difficulty, _option % Options(def)) is { HasBest: true } record)
            _card.Rows.Add(new CardRow(ActivityFormat.Score(def, record.Best), "trophy"));
    }

    private void ShowPanel(ActivityRun? run)
    {
        _card.Title = _card.Icon = _card.Clock = "";
        _card.Medals = null;
        _card.Rows.Clear();
        _card.Keys.Clear();
        if (run is null && _frame.Kind != SceneKind.None && _system.Data.Find(_frame.Activity) is { } remote)
        {
            Head(remote);
            if (_frame.Time > 0 && _frame.Kind is SceneKind.Race or SceneKind.SkateBike) _card.Clock = ActivityFormat.Time(_frame.Time);
            Lines(FrameStatus());
            if (_bannerLeft > 0 && _banner is { } shout) _card.Rows.Add(shout);
            if (_boardLeft > 0 && _frame.Kind == SceneKind.Football) _card.Rows.AddRange(_board);
            _card.Keys.AddRange(SportKeys.For(remote.Rules));
            OfferTouch(remote.Rules);
        }
        else if (run is not null && _system.Data.Find(_running) is { } def)
        {
            Head(def);
            if (def.Medals is not null && !run.Unranked)
            {
                var medal = _system.Record(_me, def.Id, _runningDifficulty, _runningOption)?.Medal ?? 0;
                _card.Medals = medal;
                // what the next medal asks, scaled to the level (difficulty_medals.js)
                if (medal < def.Medals.Length)
                    _card.Rows.Add(new CardRow(ActivityFormat.Score(def, def.Threshold(medal, _system.TargetFor(_me, _runningDifficulty))), "trophy"));
            }
            if (run is CheckpointRun { Time: > 0 } race) _card.Clock = ActivityFormat.Time(race.Time);
            // a game on a field counts in its own status line
            if (_frame.Kind == SceneKind.None && !run.Unranked) _card.Rows.Add(new CardRow(ActivityFormat.Score(def, run.Score), "star"));
            Lines(_frame.Kind == SceneKind.None ? Status(run, def) : FrameStatus());
            if (run is FishingRun && _cues.Line != Line.Idle) _card.Rows.Add(new CardRow(T("activitiesui.fishing." + (int)_cues.Line), "fish"));
            foreach (var other in _simulation.Players)
                if (other.Id != _me && _system.RunOf(other.Id) is { } theirs && theirs.GetType() == run.GetType())
                    _card.Rows.Add(new CardRow($"{other.Name}: {ActivityFormat.Score(def, theirs.Score)}", "users"));
            if (_bannerLeft > 0 && _banner is { } shout) _card.Rows.Add(shout);
            if (_boardLeft > 0 && _frame.Kind == SceneKind.Football) _card.Rows.AddRange(_board);
            _card.Keys.AddRange(SportKeys.For(def.Rules));
            OfferTouch(def.Rules);
        }
        else if (_resultLeft > 0 && _result is { } done && _system.Data.Find(done.Activity) is { } played)
        {
            Head(played);
            if (played.Medals is not null) _card.Medals = done.Medal;
            // what the next medal still asks (medalrules.js volgendeTrede); a golf score below par stays a plain count
            if (played.NextMedal(done.Score, Difficulties.Target(_runningDifficulty)) is { } next)
            {
                var needed = played.Rules is "discgolf" or "discgolf18" or "pitchputt" ? next.Needed.ToString("N0", Dutch.Culture) : ActivityFormat.Score(played, next.Needed);
                _card.Rows.Add(new CardRow(F("activitiesui.card.next", needed, T("activitiesui.card.medal." + (next.Medal - 1)).ToLower(Dutch.Culture))));
            }
            _card.Rows.Add(new CardRow(ActivityFormat.Score(played, done.Score), "star"));
            if (done.Reward > 0) _card.Rows.Add(new CardRow("€" + done.Reward.ToString("N0", Dutch.Culture), "coins"));
            // a medal without money says why, so it does not read as a lost prize
            else if (done.Medal > 0 && played.Payout is Payout.DailyMedal or Payout.NewSteps or Payout.FirstMedal)
                _card.Rows.Add(new CardRow(T(played.Payout == Payout.DailyMedal ? "activitiesui.card.paid_today" : "activitiesui.card.paid_before"), "coins"));
            if (done.NewRecord) _card.Rows.Add(new CardRow(T("activitiesui.record_new"), "trophy"));
            foreach (var r in _ranking.OrderBy(r => r.Place))
                _card.Rows.Add(new CardRow($"{_simulation.Find(r.Player)?.Name} {ActivityFormat.Score(played, r.Score)}", Mark: r.Place.ToString(Dutch.Culture)));
            if (_bannerLeft > 0 && _banner is { } shout) _card.Rows.Add(shout);
            if (_boardLeft > 0 && played.Rules == "football") _card.Rows.AddRange(_board);
            _card.Rows.Add(new CardRow(T("activitiesui.again")));
        }
        if (run is null && _frame.Kind == SceneKind.None && _card.Rows.Count == 0 && _card.Title.Length == 0 && _near is { } spot && Chased?.Invoke() != true) StartCard(spot.Definition);
        // an invitation stays on the screen; a start spot has its prompt in the world
        _panel.Show(_invite is null && Gde.Game.Interaction.PromptStyle.InWorld ? "" : Prompt(), _card, _toastLeft > 0 ? _toast : "");
        _panel.Board.Show(run is null ? null : Picture(run));
        if (_radar.GetParent() is null)
        {
            var layer = new Godot.CanvasLayer { Layer = 2 };
            AddChild(layer);
            layer.AddChild(_radar);
        }
        _radar.Show(_frame);
    }

    private string _touchRules = "";
    private IReadOnlyList<(string Action, string Label)> _touchButtons = [];

    /// <summary>The buttons of the game that is on, for a touch screen: what its card lists, the directions on the stick.</summary>
    public IReadOnlyList<(string Action, string Label)> TouchButtons => CapturesMovement ? _touchButtons : [];

    private void OfferTouch(string rules)
    {
        if (rules == _touchRules) return;
        _touchRules = rules;
        _touchButtons = [.. SportKeys.TouchActions(rules).Select(b => (b.Action, b.Number > 0 ? $"{T("activitiesui.key." + b.Word)} {b.Number}" : T("activitiesui.key." + b.Word)))];
    }

    private void Head(ActivityDefinition def) => (_card.Title, _card.Icon) = (T(def.Title), SportKeys.IconOf(def.Rules));

    private void Lines(IEnumerable<string> lines)
    {
        foreach (var line in lines) _card.Rows.Add(new CardRow(line));
    }
}
