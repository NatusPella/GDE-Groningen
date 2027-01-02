using Gde.Core;
using Gde.Game;
using Gde.Game.Audio;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Gde.Story;
using Godot;

namespace Gde.Cutscenes;

/// <summary>
/// Plays the story's scenes for the local player: a film with camera, figures, voices and fades where the
/// scene is staged, plain dialogue otherwise. Every player runs their own director and skips for
/// themselves; nothing here touches the simulation or other players. Give it every SceneCued of the local
/// player through Cue and turn Finished into SceneFinished (instead of Dialogue.Finished, which it wraps).
/// </summary>
public partial class CutsceneDirector : Node3D
{
    private const double FadeIn = 0.5, FadeOut = 0.5;
    // into a film and back out of it through black (game/js/cinematics.js): the game is never cut away hard
    private const double Leave = 0.35, Return = 0.5, SettleLeast = 0.2, SettleMost = 6;

    private readonly List<SceneDef> _queue = [];
    private CutsceneLibrary _library = null!;
    private Texts _texts = null!;
    private Hud _hud = null!;
    private Dialogue _dialogue = null!;
    private AudioDirector _audio = null!;
    private Func<CutsceneSpot> _spot = null!;
    private Func<(double X, double Y)> _origin = null!;
    private CanvasLayer _overlay = null!;
    private ColorRect _black = null!;
    private CanvasLayer _veil = null!;
    private ColorRect _veilBlack = null!;
    private double _dark, _held;
    private FilmPlates _plates = null!;

    private CutsceneDef? _film;
    private CutsceneView? _view;
    private CharacterRenderer? _people;
    private SceneDef[] _playing = [];
    private Camera3D? _previousCamera;
    private string? _spoken;
    private double _time;
    private int _line, _fx, _subtitled = -1;
    private double _cardUntil;
    private double _creditFrom, _creditUntil;
    private bool _waited;

    /// <summary>A story scene was watched to the end or skipped.</summary>
    public event Action<string>? Finished;

    /// <summary>A film took over the camera (true) or gave it back (false).</summary>
    public event Action<bool>? FilmingChanged;

    /// <summary>A sound effect of the staging ("bell", "horn", "stap_klinkers", ...), where it is heard and how loud.</summary>
    public event Action<string, WorldPos, double>? SoundRequested;

    /// <summary>The light of the shot on screen, over the world's.</summary>
    public ShotLight? Light => _view?.Light;

    /// <summary>The ambience and the music of the film on screen; null outside a film or where it keeps what is there.</summary>
    public string? Ambience => _film?.Ambience;

    public string? Music => _film?.Music;

    /// <summary>What the shot on screen says about where it is heard from (<see cref="ShotDef.Hear"/>).</summary>
    public string? Hear => _film is not null && _view is not null ? _view.Hear(_time) : null;

    /// <summary>The kind of vehicle of the staging the camera sits in, or null.</summary>
    public string? CameraRides(Vector3 camera) => _film is not null ? _view?.Rides(camera) : null;

    /// <summary>Is this moving thing in the way of the film on screen? It is then left out of this player's picture.</summary>
    public bool Blocks(WorldPos at, double reach) => _view?.Blocks(at.X, at.Y, reach) ?? false;

    /// <summary>Is this within reach of the spot of the film on screen?</summary>
    public bool Near(double x, double y, double reach) => _view?.Near(x, y, reach) ?? false;

    /// <summary>The bars, the black and the cards of a film; stays over the world when the screens of the game go.</summary>
    public CanvasLayer Overlay => _overlay;

    public bool Filming => _film is not null;

    /// <summary>Where the people of the film on screen walk, empty without one.</summary>
    public IReadOnlyList<(double X, double Y)> Walked => _view?.Walked() ?? [];

    /// <summary>The black between the game and a film; over the HUD, under the screens of the game.</summary>
    public CanvasLayer Veil => _veil;
    /// <summary>A film for a recording: without the key hints of the player.</summary>
    public bool Clean { get; set; }

    /// <summary>The keys of the game are not read: a film runs, or the picture is going to or coming from one.</summary>
    public bool Locks => Filming || _dark > 0.5;

    /// <summary>Is the world around the player on screen again after a film?</summary>
    public Func<bool>? Settled { get; set; }
    public bool Playing => Filming || _spoken is not null || _queue.Count > 0;

    /// <summary>While true the film and its voice stand still (menu open).</summary>
    public Func<bool>? Paused { get; set; }

    /// <summary>A real building for a film with a set, as near as it happens; the city is cut away inside it.</summary>
    public Func<CutsceneDef, CutsceneSpot, CutsceneSpot?>? RealSet { get; set; }
    /// <summary>The film in a real building is over: give the city back.</summary>
    public Action? RealSetDone { get; set; }

    /// <summary>The baked meshes near a box of the scene.</summary>
    public Action<Aabb, List<(Mesh, Transform3D)>>? Solids { get; set; }
    /// <summary>Line of sight in the world, to keep the camera out of buildings.</summary>
    public Func<double, double, double, double, bool>? Clear { get; set; }
    /// <summary>The height of the ground, so a film on a dike or a wierde stands on it.</summary>
    public Func<double, double, double>? Ground { get; set; }
    /// <summary>Water, a parked car or a fence: where no passer-by of a film may walk.</summary>
    public Func<double, double, bool>? Unwalkable { get; set; }
    private Gde.Vehicles.VehicleCatalog? _vehicles;
    /// <summary>Is this spot inside a building?</summary>
    public Func<double, double, bool>? Inside { get; set; }

    /// <param name="spot">Where an unplaced film is played: at the player, looking where the player looks.</param>
    /// <param name="origin">The world position of the Godot origin (it moves when the world is rebased).</param>
    public void Setup(CutsceneLibrary library, Texts texts, Hud hud, Dialogue dialogue, AudioDirector audio, Gde.Vehicles.VehicleCatalog vehicles, Func<CutsceneSpot> spot, Func<(double X, double Y)> origin)
    {
        (_library, _texts, _hud, _dialogue, _audio, _spot, _origin) = (library, texts, hud, dialogue, audio, spot, origin);
        _vehicles = vehicles;
        dialogue.Finished += id =>
        {
            if (id != _spoken) return;
            _spoken = null;
            Finished?.Invoke(id);
        };
    }

    public override void _Ready()
    {
        // below the HUD (layer 1), so subtitles stay readable over the bars and the black
        _overlay = new CanvasLayer { Layer = 0, Visible = false };
        AddChild(_overlay);
        _black = new ColorRect { Color = Colors.Black, MouseFilter = Control.MouseFilterEnum.Ignore };
        _black.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        _overlay.AddChild(_black);
        foreach (var top in new[] { true, false })
        {
            var bar = new ColorRect { Color = Colors.Black, MouseFilter = Control.MouseFilterEnum.Ignore, AnchorRight = 1, AnchorTop = top ? 0 : 0.9f, AnchorBottom = top ? 0.1f : 1 };
            _overlay.AddChild(bar);
        }
        _overlay.AddChild(_plates = new FilmPlates(_texts));
        // in the lower bar, clear of the subtitles above it
        _overlay.AddChild(_prompt = UiTheme.Button("", Act));
        (_prompt.Visible, _prompt.FocusMode) = (false, Control.FocusModeEnum.None);
        (_prompt.AnchorLeft, _prompt.AnchorRight, _prompt.AnchorTop, _prompt.AnchorBottom) = (0.5f, 0.5f, 0.68f, 0.68f);
        (_prompt.GrowHorizontal, _prompt.OffsetBottom) = (Control.GrowDirection.Both, 56);
        _overlay.AddChild(_rideHint = UiTheme.Label("", 26, color: Colors.White));
        (_rideHint.Visible, _rideHint.AnchorRight, _rideHint.AnchorTop, _rideHint.AnchorBottom, _rideHint.HorizontalAlignment) = (false, 1, 0.02f, 0.08f, HorizontalAlignment.Center);
        AddChild(_veil = new CanvasLayer { Layer = 3, Visible = false });
        _veil.AddChild(_veilBlack = new ColorRect { Color = Colors.Black, MouseFilter = Control.MouseFilterEnum.Ignore });
        _veilBlack.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    }

    // The story tells a stage again to whoever joins, and a new game joins its player more than once: a scene that
    // waits or plays already is not queued again, or the whole opening plays three times over.
    public void Cue(SceneDef scene)
    {
        if (_spoken == scene.Id || _queue.Any(s => s.Id == scene.Id) || _film is not null && _playing.Any(s => s.Id == scene.Id)) return;
        _queue.Add(scene);
    }

    /// <summary>A talk without a film gets one on the spot, when there is room to stand; else it stays in the talk bar.</summary>
    public void Stage(SceneDef scene, Func<string, bool> female)
    {
        // a talk with a film of its own keeps it: only one staged here earlier is dropped
        _library.Forget(scene.Id);
        var here = _spot();
        if (!_library.Covers(scene.Id) && TalkFilm.Fits(scene) && !(Inside?.Invoke(here.X, here.Y) ?? false)) Play(TalkFilm.Build(scene, female), scene);
        else Cue(scene);
    }

    /// <summary>Plays a film that is not part of the story.</summary>
    public void Play(CutsceneDef film, SceneDef spoken)
    {
        _library.Add(Timed(film, id => id == spoken.Id ? spoken : null));
        _queue.Add(spoken);
    }

    /// <summary>A film on the speech of its recordings: the next line comes when the one before is said.</summary>
    public CutsceneDef Timed(CutsceneDef film, Func<string, SceneDef?> scenes) => FilmTiming.Retime(film, cue =>
        scenes(cue.Scene) is { } scene && cue.Line < scene.Lines.Length && scene.Lines[cue.Line] is var line
            ? new SpokenCue(line.Speaker, _texts[new TextKey(line.Text)],
                _audio.SpeechSeconds(new TextKey(line.Speaker), new TextKey(line.Text), line.Clip, cue.Dur), line.Gap)
            : null);

    // for looking at the films frame by frame (--film, Main.Test.cs)
    public CutsceneDef? Film(string id) => _library.All.FirstOrDefault(f => f.Id == id) ?? _library.StartingWith(id);
    public string? Showing => _film?.Id;
    /// <summary>How far the film on screen is, in seconds.</summary>
    public double Time => _time;

    /// <summary>The verdict of the view on who is talking, and a fresh look once the world has arrived.</summary>
    public string Complaint => _view?.Complaint ?? "";

    public void Recheck() => _view?.Recheck();

    public string WrongClothes => _view?.WrongClothes(_time) ?? "";

    public void Seek(double time)
    {
        (_time, _fx, _cardUntil, _line, _subtitled) = (time, 0, 0, 0, -1);
        _creditUntil = 0;
        _plates.Credit("", 0);
        _asked = null;
        while (_fx < _film!.Fx.Length && _film.Fx[_fx].T < time) _fx++;
        while (_line < _film!.Lines.Length && _film.Lines[_line].At + _film.Lines[_line].Dur < time) _line++;
    }

    /// <summary>Is the world where the film looks still loading?</summary>
    public Func<double, double, bool>? Loading { get; set; }

    private bool Unloaded => Elsewhere is var (x, y) && (Loading?.Invoke(x, y) ?? false);

    /// <summary>The player sits in the film on screen: they look around and work the radio.</summary>
    public bool Riding => _film?.Interactive ?? false;

    private Vector2 _glance;

    /// <summary>Turns the player's head in a film they sit in, with the signs of looking around on foot (LookSigns).</summary>
    public void Turn(double yaw, double pitch)
    {
        if (!Riding) return;
        var (right, up) = LookSigns.Head(yaw, pitch);
        _glance = new Vector2(Math.Clamp(_glance.X + (float)right, -2.4f, 2.4f), Math.Clamp(_glance.Y + (float)up, -0.45f, 0.6f));
    }

    /// <summary>Where a travelling film looks, far from the player or not: the world has to be loaded there.</summary>
    public (double X, double Y)? Elsewhere => _film is not null && (_film.Travels || _away) ? _view!.Focus(_time) : null;

    /// <summary>The machines the film on screen has at work on the land.</summary>
    public void FieldWork(List<Gde.Countryside.FarmerView> into)
    {
        if (_film is not null) _view!.FieldWork(into);
    }

    /// <summary>The next far place of the film on screen, to be loaded while the present picture is still up.</summary>
    public (double X, double Y)? Coming =>
        Elsewhere is not null && _view!.Coming(_time) is var (_, x, y) ? (x, y) : _following;

    // Rather the present picture a moment longer than black after the cut: the film waits before a jump whose ground is
    // not in yet. Never for long, whatever the loading does.
    private const double HoldMost = 8;
    private double _lingered;
    private double _forGround;

    /// <summary>The film on screen waits for ground: before a jump, or in black after one.</summary>
    public bool Waiting => _film is not null && (_lingered > 0 || _time > 0 && Unloaded);

    /// <summary>The wait screen before a film is up: nothing is heard until its first picture.</summary>
    public bool Veiled => _film is not null && _waited && _time <= 0;

    private (double X, double Y)? _seen;
    private bool _bare;

    // black only after a jump to ground that is not in yet: a tile still on its way in the middle of a shot
    // is no reason to blink
    private bool Bare()
    {
        if (Elsewhere is not var (x, y)) { _seen = null; return _bare = false; }
        var jumped = _seen is var (px, py) && Math.Abs(x - px) + Math.Abs(y - py) > CutsceneView.Jump;
        _seen = (x, y);
        if (jumped) return _bare = true;
        return _bare = _bare && Unloaded;
    }

    // the clock of a film is a sum of frames: a jump that falls on one is not missed by a rounding
    private const double Rounding = 1e-6;

    private bool Lingers(double delta)
    {
        if (Elsewhere is null || _view!.Coming(_time) is not var (at, x, y) || _time + delta < at - Rounding || !(Loading?.Invoke(x, y) ?? false))
        {
            _lingered = 0;
            return false;
        }
        return (_lingered += delta) < HoldMost;
    }

    // where the next film of the opening starts: kept in while the last one ends, so that no loading screen comes between
    private (double X, double Y)? _following;
    private double _idle;

    private (CutsceneDef Film, PlaceDef Place)? NextOpening(CutsceneDef film) =>
        IsOpening(film) && int.TryParse(film.Id.AsSpan("opening-".Length), out var n)
            && _library.All.FirstOrDefault(f => f.Id == $"opening-{n + 1}") is { Travels: true, Place: { } place } next
            ? (next, place)
            : null;

    private (double X, double Y)? Following(CutsceneDef film) =>
        NextOpening(film) is var (next, place) ? _view!.Opens(next, place) : null;

    /// <summary>Asked to have the ground of these spots read, without waiting for it.</summary>
    public Action<IEnumerable<(double X, double Y)>>? ReadAhead { get; set; }

    private const double ReadSpan = 10, ReadEvery = 0.5;
    private double _readIn;
    private (double X, double Y)[] _nextGrounds = [];

    // the film on screen some seconds ahead, and the start of the one after it
    private void ReadGrounds(double delta)
    {
        if (_film is null || (_readIn -= delta) > 0) return;
        _readIn = ReadEvery;
        ReadAhead?.Invoke(_view!.Grounds(_time, _time + ReadSpan).Concat(_nextGrounds));
    }

    /// <summary>Where the opening ends, while an earlier film of it plays.</summary>
    public (double X, double Y)? Home { get; private set; }

    private (double X, double Y)? HomeOf(CutsceneDef film) =>
        IsOpening(film) && _library.All.LastOrDefault(f => IsOpening(f) && f.Place is not null) is { Place: { } place } last && last.Id != film.Id
            ? (place.X, place.Y)
            : null;

    // a film far from the player that has to be played at its place all the same
    private bool _away;

    private readonly SkipHold _hold = new();

    /// <summary>The skip key went down: a line of talk goes on at once, a film only when the key is held (#1551).</summary>
    public void PressSkip()
    {
        if (_film is null) _dialogue.Skip();
        else _hold.Press();
    }

    /// <summary>The player skipped the film with this id (or the opening up to the next choice).</summary>
    public event Action<string>? Skipped;

    /// <summary>The moment in this film at which the player still has something to choose, or null.</summary>
    public Func<string, double?>? Choice { get; set; }

    /// <summary>
    /// This player skips what plays now. In the opening that is up to the next thing to do: a choice still to be made,
    /// or a part they sit in themselves; neither is ever jumped over.
    /// </summary>
    public void Skip()
    {
        if (_over) return;
        if (_film is null)
        {
            _dialogue.Skip();
            return;
        }
        Skipped?.Invoke(_film.Id);
        if (!IsOpening(_film))
        {
            End();
            return;
        }
        // half a second ahead of the choice: the screen of it opens over this picture
        if (Choice?.Invoke(_film.Id) is { } choice && _time < choice)
        {
            _audio.StopSpeech();
            _hud.Subtitle("");
            Seek(choice);
            return;
        }
        End();
        while (Next() is { } next && IsOpening(next) && !next.Interactive && Choice?.Invoke(next.Id) is null)
        {
            foreach (var scene in _queue.Take(next.Scenes.Length).ToArray())
            {
                _queue.Remove(scene);
                Finished?.Invoke(scene.Id);
            }
        }
    }

    /// <summary>Drops everything without finishing it, for when another game is loaded.</summary>
    public void Reset()
    {
        _queue.Clear();
        _spoken = null;
        _over = false;
        _following = null;
        Home = null;
        if (_film is not null) Close();
        Darken(0);
    }

    private void Darken(double dark)
    {
        _dark = Math.Clamp(dark, 0, 1);
        _veil.Visible = _dark > 0;
        Gde.Game.Ui.ScreenTransition.Cover(_veilBlack, _dark, Gde.Game.Ui.Wipe.Diamonds);
    }

    // black stays until the world is there again, then the game comes back
    private void Reveal(double delta)
    {
        if (_dark <= 0) return;
        _held += delta;
        if (_dark >= 1 && _held < SettleMost && !(_held >= SettleLeast && (Settled?.Invoke() ?? true))) return;
        Darken(_dark - delta / Return);
    }

    // the title of the game stands in the middle of its own shot of the city; a name stands above the figures
    private static double TitleAt(CutsceneDef film) =>
        IsOpening(film) ? film.Fx.FirstOrDefault(f => f.Text == "cutscenes.card.1")?.T ?? -1 : -1;

    /// <summary>Where the films ask for a character (fx "creator", its kind the hero), in the order of the films.</summary>
    public IReadOnlyList<Ui.CreatorMoment> CreatorMoments => Gde.Ui.OpeningCreators.MomentsOf(_library.All);

    /// <summary>How to look around and work the radio, in this player's keys.</summary>
    public Func<string>? RideHint { get; set; }

    private Label _rideHint = null!;

    /// <summary>Text keys of lines that do not fit how somebody looks: neither said nor shown.</summary>
    public Func<string, bool>? LeftOut { get; set; }

    /// <summary>The label of a moment the player can join in ("answer", "horn"), in this player's keys.</summary>
    public Func<string, string>? PromptText { get; set; }

    /// <summary>A film asks for its own music: a file under game/audio, "" to end it.</summary>
    public event Action<string>? MusicRequested;

    private Button _prompt = null!;
    private (string Kind, double Until)? _asked;

    /// <summary>The player picks up the phone or leans on the horn.</summary>
    public void Act()
    {
        if (_asked is not { } asked || _time >= asked.Until || _over) return;
        _asked = null;
        _prompt.Visible = false;
        if (asked.Kind == "horn") SoundRequested?.Invoke("horn", _view!.At(null), 1);
        // picking up ends the ringing: the call starts at once
        else Seek(Math.Max(_time, asked.Until - 0.1));
    }

    private void Prompt()
    {
        var on = _asked is { } asked && _time < asked.Until && _film is not null && !_over;
        _prompt.Visible = on && !FilmRender.On;
        if (on && PromptText is not null) _prompt.Text = PromptText(_asked!.Value.Kind);
    }

    private void Hint()
    {
        // only where the head does turn: in a seat shot
        var on = Riding && _time is > 0.5 and < 20 && RideHint is not null && _film!.Shots.LastOrDefault(s => s.T <= _time)?.Shot == "seat";
        _rideHint.Visible = on && !Clean && !FilmRender.On;
        if (on && _rideHint.Text.Length == 0) _rideHint.Text = RideHint!();
    }

    private static bool IsOpening(CutsceneDef film) => film.Id.StartsWith("opening-", StringComparison.Ordinal);

    /// <summary>The film for the head of the queue, when all its scenes are there with the lines it was staged on.</summary>
    private CutsceneDef? Next()
    {
        if (_queue.Count == 0 || _library.StartingWith(_queue[0].Id) is not { } film || _queue.Count < film.Scenes.Length) return null;
        for (var i = 0; i < film.Scenes.Length; i++)
            if (_queue[i].Id != film.Scenes[i]) return null;
        foreach (var line in film.Lines)
            if (_queue.Find(s => s.Id == line.Scene) is not { } scene || line.Line >= scene.Lines.Length) return null;
        return film;
    }

    public override void _Process(double delta)
    {
        var held = Paused?.Invoke() ?? false;
        var unloaded = _film is not null && Unloaded;
        _forGround = unloaded ? _forGround + (held ? 0 : delta) : 0;
        var paused = held || FilmRules.WaitsForGround(unloaded, _forGround);
        if (_film is not null) _audio.SpeechPaused = paused;
        ReadGrounds(delta);
        // the veil never lies over the menu or a loading screen
        _veil.Visible = _dark > 0 && !paused;
        // a film that is over waits in black for the next one, or gives the game back
        if (_over)
        {
            _hold.Reset();
            _plates.Hold(0);
            if (!paused) Follow(delta);
            return;
        }
        if (_film is null || paused) _hold.Reset();
        // on a pad the confirm button skips too: during a film nothing else listens to it
        else if (_hold.Step(GameInput.Shared is { } input && (input.Held("dialogue_skip") || input.Held("menu_accept")), delta))
        {
            Skip();
            return;
        }
        _plates.Hold(_hold.Progress);
        // a recording in film mode has nobody to skip it
        _plates.Offer(!paused && !Clean && !FilmRender.On);
        var bare = Bare();
        if (paused)
        {
            // the next place of a film over the province is still loading: black, not the old place falling apart
            if (_film is not null && _time > 0 && bare) _black.Color = Colors.Black;
            // the world around the film is still loading: a picture, never a black screen
            // in a chain the black stays: a picture between two films would break it, unless it takes long
            if (_film is not null && (_time == 0 && !_chained || _forGround > FilmRules.PictureAfter))
            {
                _waited = true;
                _plates.Wait(1);
                _black.Color = Colors.Transparent;
            }
            return;
        }
        if (_film is null)
        {
            if ((_idle += delta) > 6) _following = null;
            if (_spoken is not null || _dialogue.Playing || _queue.Count == 0)
            {
                Reveal(delta);
                return;
            }
            if (Next() is { } film)
            {
                if (_dark < 1)
                {
                    Darken(_dark + delta / Leave);
                    return;
                }
                // the film starts black itself
                Darken(0);
                Open(film);
            }
            else
            {
                Reveal(delta);
                _spoken = _queue[0].Id;
                _dialogue.Cue(_queue[0]);
                _queue.RemoveAt(0);
                return;
            }
        }
        else
        {
            Advance(delta);
        }

        if (_time >= _film!.Duration)
        {
            End();
            return;
        }
        var (originX, originY) = _origin();
        // the right stick of a pad turns the head too
        if (_film.Interactive && GameInput.Shared is { } pad)
        {
            var (yaw, pitch) = pad.Look(delta);
            Turn(yaw, pitch);
        }
        _view!.Glance = (_glance.X, _glance.Y);
        Hint();
        Prompt();
        _view.Show(_time, originX, originY, Clear);
        Speak();
        for (; _fx < _film.Fx.Length && _film.Fx[_fx].T <= _time; _fx++)
        {
            var fx = _film.Fx[_fx];
            if (fx.Fx == "sfx" && fx.Kind is not null) SoundRequested?.Invoke(fx.Kind, _view.At(fx.At), fx.Gain);
            else if (fx.Fx == "credit" && fx.Text is not null)
            {
                (_creditFrom, _creditUntil) = (fx.T, fx.T + fx.Dur);
                _plates.Credit(_texts[new TextKey(fx.Text)], 0);
            }
            else if (fx.Fx == "music") MusicRequested?.Invoke(fx.Kind ?? "");
            else if (fx.Fx == "prompt" && fx.Kind is not null) _asked = (fx.Kind, fx.T + fx.Dur);
            else if (fx.Text is not null)
            {
                _plates.Show(_texts[new TextKey(fx.Text)], IsOpening(_film) && fx.T == TitleAt(_film));
                _cardUntil = fx.T + fx.Dur;
            }
        }
        _plates.Update(_time < _cardUntil);
        _plates.Credit("", _time < _creditUntil ? Math.Min(_time - _creditFrom, _creditUntil - _time) / 0.6 : 0);
        var start = 1 - _time / FadeIn;
        _plates.Wait(_waited ? start : 0);
        var alpha = Math.Max(_waited ? 0 : start, Seamless ? 0 : 1 - (_film.Duration - _time) / FadeOut);
        if (_view.Black(_time)) alpha = 1;
        _black.Color = new Color(0, 0, 0, (float)Math.Clamp(alpha, 0, 1));
    }

    // a shop front stands against a real wall of the street the scene is played in
    private CutsceneDef Snapped(CutsceneDef film, CutsceneSpot here)
    {
        if (Inside is null || film.Set is not null || !film.Props.Any(p => p.Kind == "winkelpui")) return film;
        var (sin, cos) = Math.SinCos(here.Facing);
        return film with
        {
            Props = [.. film.Props.Select(p =>
            {
                if (p.Kind != "winkelpui") return p;
                double x = here.X + p.At[0] * cos - p.At[1] * sin, y = here.Y + p.At[0] * sin + p.At[1] * cos;
                if (Gde.Ui.FacadeSnap.Against(here.X, here.Y, x, y, Inside) is not { } wall) return p;
                double dx = wall.X - here.X, dy = wall.Y - here.Y;
                return p with { At = [dx * cos + dy * sin, -dx * sin + dy * cos, p.At.Length > 2 ? p.At[2] : 0], Face = (wall.Facing - here.Facing) * 180 / Math.PI };
            })],
        };
    }

    private void Open(CutsceneDef film)
    {
        _playing = _queue.Take(film.Scenes.Length).ToArray();
        _queue.RemoveRange(0, film.Scenes.Length);
        var here = _spot();
        // a fixed place is only used when the player is near it: the world there has to be loaded
        var near = film.Place is { } spot && Math.Abs(spot.X - here.X) < 700 && Math.Abs(spot.Y - here.Y) < 700;
        // a train, a bus or a car cannot be staged in whatever street the player happens to be
        _away = !film.Travels && film.Place is not null && (AtPlace || !near && film.Set is null && film.Props.Any(p => FilmVehicles.Size(p.Kind) is not null));
        if (film.Place is { } place && (film.Travels || near || _away))
            here = new CutsceneSpot(place.X, place.Y, place.Facing);
        else if (film.Set is null && Inside is not null && Clear is not null) here = CutsceneFit.Fit(film, here, Inside, Clear);
        if (FilmRules.InRealBuilding(film.Set) && RealSet?.Invoke(film, here) is { } real) here = real;
        if (Inside is not null && film.Set is null) film = Coverage.ClearOf(film, here, Inside, Unwalkable);
        var fromGame = _film is null;
        _chained = !fromGame;
        if (!fromGame) Drop();
        (_film, _time, _line, _fx, _subtitled, _cardUntil, _creditUntil) = (film, 0, 0, 0, -1, 0, 0);
        _confirmed = -1;
        _asked = null;
        _prompt.Visible = false;
        _glance = default;
        _hold.Reset();
        if (fromGame) _previousCamera = GetViewport().GetCamera3D();
        // a film that asks for quiet does not keep the piece of the one before it
        if (film.Music == "uit") MusicRequested?.Invoke("");
        if (_people is null) AddChild(_people = CharacterRenderer.Create());
        _view = new CutsceneView(Snapped(film, here), here, _people, FilmModels.Build, Ground) { Solids = Solids };
        if (_vehicles is not null) _view.Boards(_vehicles);
        AddChild(_view);
        (_following, _idle) = (Following(film), 0);
        _nextGrounds = NextOpening(film) is var (next, there) ? _view.Grounds(next, there, ReadSpan) : [];
        _readIn = 0;
        Home = HomeOf(film);
        _view.Camera.MakeCurrent();
        _overlay.Visible = true;
        _plates.Update(false);
        _plates.Credit("", 0);
        _waited = false;
        _plates.Wait(0);
        // no empty plate before the first line is spoken
        _hud.Subtitle("");
        FilmingChanged?.Invoke(true);
    }

    /// <summary>Reading time "no timer": a line without a voice stays until a key says go on (gesprekspoort.js).</summary>
    public Func<bool>? WaitsForKey { get; set; }

    /// <summary>Every film with a place is played there, however far: for pictures from the command line.</summary>
    public bool AtPlace { get; set; }

    private int _confirmed = -1;
    private string _shown = "";

    private void Advance(double delta)
    {
        if (Lingers(delta)) return;
        var lines = _film!.Lines;
        if (_subtitled >= 0 && _subtitled != _confirmed && WaitsForKey?.Invoke() == true)
        {
            var cue = lines[_subtitled];
            var spoken = _playing.First(s => s.Id == cue.Scene).Lines[cue.Line];
            if (spoken.Clip is null && cue.Dur >= 0.8 && _time + delta >= cue.At + cue.Dur)
            {
                if (!Input.IsActionJustPressed("ui_accept") && !Input.IsMouseButtonPressed(MouseButton.Left)) return;
                _confirmed = _subtitled;
            }
        }
        // a voice longer than its cue stretches the scene (game/js/voicetiming.js): the next line and the end wait for it
        var next = _line < lines.Length ? lines[_line].At : _film.Duration;
        // who talks into the line before does not wait for it to end
        var waits = _subtitled < 0 || _line >= lines.Length || next >= lines[_subtitled].At + lines[_subtitled].Dur - 0.02;
        if (_time + delta >= next && waits && _audio.Speaking && _voiceWait < MostVoiceWait)
        {
            _voiceWait += delta;
            return;
        }
        _voiceWait = 0;
        _time += delta;
    }

    private const double MostVoiceWait = 8;
    private double _voiceWait;

    private void Speak()
    {
        var lines = _film!.Lines;
        if (_line < lines.Length && lines[_line].At <= _time)
        {
            var cue = lines[_line];
            var line = _playing.First(s => s.Id == cue.Scene).Lines[cue.Line];
            if (LeftOut?.Invoke(line.Text) == true)
            {
                _line++;
                return;
            }
            var over = _subtitled >= 0 && cue.At < lines[_subtitled].At + lines[_subtitled].Dur - 0.05;
            _subtitled = _line++;
            _view!.Say(cue.Actor, _texts[new TextKey(line.Text)], cue.At + cue.Dur);
            var shown = $"{_texts[new TextKey(line.Speaker)]}: {_texts[new TextKey(line.Text)]}";
            // talking at once stands one above the other; a sentence that was broken off makes way
            _hud.Subtitle(over && !_shown.EndsWith('—') ? _shown + "\n" + shown : shown);
            _shown = shown;
            // through the mixer: the voice slider, mute and ducking apply
            if (line.Clip is { } clip) _audio.Speak(clip.StartsWith("audio/") ? clip["audio/".Length..] : clip, SpeechClass.Story, over: over);
            else _audio.SpeakLine(new TextKey(line.Speaker), new TextKey(line.Text), SpeechClass.Story, over: over);
            if (_line < lines.Length && _playing.First(s => s.Id == lines[_line].Scene).Lines[lines[_line].Line].Clip is { } coming) _audio.Prewarm(coming);
        }
        else if (_subtitled >= 0 && _time > lines[_subtitled].At + lines[_subtitled].Dur + 0.25)
        {
            _subtitled = -1;
            _hud.Subtitle("");
        }
    }

    private void Close()
    {
        MusicRequested?.Invoke("");
        _audio.SpeechPaused = false;
        _audio.StopSpeech();
        _hud.Subtitle("");
        _overlay.Visible = false;
        Drop();
        _film = null;
        _over = false;
        _previousCamera?.MakeCurrent();
        FilmingChanged?.Invoke(false);
    }

    // the view of the film and the building it played in
    private void Drop()
    {
        _view!.Strike();
        _view.QueueFree();
        _view = null;
        RealSetDone?.Invoke();
    }

    // Over, but not yet left: the screen is black and the game stays in film until it is known what comes next
    private bool _over, _chained;
    private double _overFor;
    private int _overFrames;

    // the arrival ends in the very view the game goes on with: neither a fade nor black in between
    private bool Seamless => _film is { Id: "opening-4" };

    private void End()
    {
        var watched = _playing;
        _playing = [];
        _audio.SpeechPaused = false;
        _audio.StopSpeech();
        _hud.Subtitle("");
        if (!Seamless) _black.Color = Colors.Black;
        _plates.Update(false);
        _plates.Credit("", 0);
        _plates.Wait(0);
        _rideHint.Visible = false;
        (_over, _overFor, _overFrames) = (true, 0, 0);

        foreach (var scene in watched) Finished?.Invoke(scene.Id);
    }

    private void Follow(double delta)
    {
        var next = Next();
        // a line still running in the bar gives way to a film that is ready: the game does not come back for it
        var talk = _spoken is not null || next is null && _queue.Count > 0;
        switch (FilmChain.After(next is not null, talk, _overFor, _overFrames))
        {
            case FilmChain.Step.Cut:
                _over = false;
                Open(next!);
                break;
            case FilmChain.Step.Leave:
                var seamless = Seamless;
                Close();
                _held = 0;
                if (!seamless) Darken(1);
                break;
            default:
                (_overFor, _overFrames) = (_overFor + delta, _overFrames + 1);
                break;
        }
    }
}
