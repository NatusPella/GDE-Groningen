using Gde.Game.Ui;
using System.Text.Json;
using Gde.Core;
using Gde.Trailer;
using Godot;

namespace Gde.Game;

/// <summary>
/// Recording a trailer: --trailer=shots.json plays the shot list without HUD, under Godot's Movie Maker mode
/// (--write-movie, a fixed time step). A frame belongs to the film only when the world around the camera is loaded
/// and the run-up of its shot is over; --trailer-report=file says which frames those are, and
/// tools/trailer/trim.mjs cuts the rest out (scripts/trailer.sh does both). Local only: nothing of it is shared.
/// </summary>
public partial class Main
{
    private TrailerPlan? _trailer;
    private Ui.Texts _trailerTexts = null!;
    private string? _trailerReport;
    private int _trailerShot = -1, _trailerFrame, _trailerWaited;
    private double _trailerWarm;
    private bool _trailerHeld;
    private readonly List<int[]> _trailerKept = [];
    private readonly HashSet<TrailerVoice> _trailerSaid = [];
    private readonly List<AudioStreamPlayer> _trailerSounds = [];
    private ColorRect _trailerCard = null!;
    private VBoxContainer _trailerWords = null!;
    private Label _trailerKicker = null!, _trailerTitle = null!, _trailerSubtitle = null!;

    private void SetupTrailer(Dictionary<string, string> args)
    {
        // --film-quality is the same mode for a recorded cutscene, where --film already names the films
        if (args.ContainsKey("--film-quality") || args.ContainsKey("--film") && args.ContainsKey("--trailer")) FilmRender.Start();
        if (!args.TryGetValue("--trailer", out var file)) return;
        _trailer = TrailerPlan.Parse(File.ReadAllText(file));
        if (_trailer.Validate() is { Count: > 0 } wrong)
        {
            // a recording with a wrong plan would run on for ever
            GetTree().Quit(1);
            throw new InvalidDataException("trailer: " + string.Join("; ", wrong));
        }
        _trailerReport = args.GetValueOrDefault("--trailer-report");
        _trailerTexts = Ui.Texts.Load();

        var layer = new CanvasLayer { Layer = 10 };
        _trailerLayer = layer;
        AddChild(layer);
        _trailerCard = new ColorRect { Color = new Color(0.07f, 0.08f, 0.1f), Visible = false };
        _trailerCard.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        layer.AddChild(_trailerCard);
        var theme = ResourceLoader.Load<Theme>("res://Ui/gde_theme.tres");
        Label Words(int size)
        {
            var label = new Label { Theme = theme, HorizontalAlignment = HorizontalAlignment.Center, Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
            UiTheme.SetSize(label, size);
            UiTheme.Tint(label, "font_color", UiTheme.Paper);
            UiTheme.Tint(label, "font_outline_color", UiTheme.Ink);
            label.AddThemeConstantOverride("outline_size", size / 6);
            return label;
        }
        _trailerWords = new VBoxContainer { Alignment = BoxContainer.AlignmentMode.Center, MouseFilter = Control.MouseFilterEnum.Ignore };
        _trailerWords.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        _trailerWords.AddChild(_trailerKicker = Words(48));
        _trailerWords.AddChild(_trailerTitle = Words(96));
        layer.AddChild(_trailerWords);
        _trailerSubtitle = Words(44);
        _trailerSubtitle.SetAnchorsPreset(Control.LayoutPreset.BottomWide);
        _trailerSubtitle.GrowVertical = Control.GrowDirection.Begin;
        _trailerSubtitle.OffsetBottom = -80;
        layer.AddChild(_trailerSubtitle);
    }

    // the shot's place carries the player, so the world streams and lives around it
    private void PlaceTrailerPlayer()
    {
        var (x, y) = _trailer!.FocusOf(Math.Max(_trailerShot, 0));
        _driving = _seated = false;
        (_walkX, _walkY) = (x, y);
        if (_session.TerrainReady(x, y)) _walkZ = _session.World.GroundHeight(x, y);
    }

    private bool TrailerCamera()
    {
        if (_trailer is null || Shooting is { Film: not null }) return false;
        if (FollowCamera()) return true;
        TrailerNames(_trailerRolling ? Math.Max(0, _trailerMoved - Gde.Core.Simulation.TickSeconds + _accumulator) : 0);
        var shot = Math.Max(_trailerShot, 0);
        while (shot > 0 && _trailer.Shots[shot].Camera is null) shot--;
        if (_trailer.Shots[shot].Camera is null) return true;
        var pose = TrailerPlan.Pose(_trailer.Shots[shot], _trailer.Shots[shot] == _trailer.Shots[Math.Max(_trailerShot, 0)] ? _trailerFrame / (double)_trailer.Fps : _trailer.Shots[shot].Seconds);
        // one ground height for the whole shot: the camera does not bob over kerbs and canals
        var (fx, fy) = _trailer.FocusOf(shot);
        var ground = _session.TerrainReady(fx, fy) ? _session.World.GroundHeight(fx, fy) : 0;
        _camera.Position = Scene(pose.X, pose.Y, ground + pose.Up);
        _camera.LookAt(Scene(pose.LookX, pose.LookY, ground + pose.LookUp));
        _camera.Fov = (float)pose.Fov;
        (_car.Visible, _walker.Visible) = (false, false);
        return true;
    }

    private void StartTrailerShot(int index)
    {
        (_trailerShot, _trailerFrame, _trailerWarm, _trailerWaited) = (index, 0, 0, 0);
        var shot = _trailer!.Shots[index];
        _trailerSaid.Clear();
        foreach (var node in _trailerProps) node.QueueFree();
        _trailerProps.Clear();
        if (shot.Day is { } day) _session.Clock.StageDay(day);
        _session.Clock.StageHour(shot.Hour);
        FilmRenderShot(shot);
        PlaceTrailerPlayer();
        ShowTrailerWords(shot, 0);
        StageTrailerShot(shot);
    }

    private readonly List<MeshInstance3D> _trailerProps = [];

    // the props of the shot stand on the ground, once its tiles are there
    private void StandTrailerProps(TrailerShot shot)
    {
        if (_trailerProps.Count > 0) return;
        foreach (var prop in shot.Props ?? [])
        {
            var node = new MeshInstance3D { Mesh = Services.ServiceMeshes.Get(prop.Id, new Color("2e5f9e")) };
            AddChild(node);
            node.Position = Scene(prop.X, prop.Y, _session.World.GroundHeight(prop.X, prop.Y));
            node.Rotation = new Vector3(0, Mathf.DegToRad((float)prop.Angle), 0);
            _trailerProps.Add(node);
        }
    }

    private void ShowTrailerWords(TrailerShot shot, double t)
    {
        _trailerCard.Visible = shot.Card is not null;
        var caption = shot.Captions?.FirstOrDefault(c => t >= c.At && t < c.At + c.Seconds);
        var (kicker, title) = shot.Card is { } card ? (card.Tagline, card.Title) : (caption?.Kicker, caption?.Title);
        // a caption has its small line above the big one, the end card below it
        _trailerWords.MoveChild(_trailerKicker, shot.Card is null ? 0 : 1);
        _trailerKicker.Visible = kicker is not null;
        _trailerTitle.Visible = title is not null;
        if (kicker is not null) _trailerKicker.Text = _trailerTexts[new TextKey(kicker)];
        if (title is not null) _trailerTitle.Text = _trailerTexts[new TextKey(title)];
        var said = shot.Voices?.LastOrDefault(v => v.Subtitle is not null && t >= v.At && t < v.At + 3.5);
        _trailerSubtitle.Visible = said is not null;
        if (said is not null) _trailerSubtitle.Text = _trailerTexts[new TextKey(said.Subtitle!)];
    }

    private void PlayTrailerSound(string file, double db)
    {
        var path = GamePaths.Asset(file.Split('/'));
        var player = new AudioStreamPlayer { Stream = AudioStreamMP3.LoadFromFile(path), VolumeDb = (float)db };
        AddChild(player);
        player.Play();
        _trailerSounds.Add(player);
    }

    private Dictionary<string, object>? _trailerPicture;

    // What the frames are really drawn at, for the report: Movie Maker stretches a smaller window to the size of the
    // film, which no probe of the film shows. The smallest size of the run counts.
    private void MeasureTrailerPicture()
    {
        var view = GetViewport();
        var window = DisplayServer.WindowGetSize();
        var scale = view.Scaling3DScale;
        var (width, height) = ((int)Math.Round(window.X * scale), (int)Math.Round(window.Y * scale));
        if (_trailerPicture is not null && width >= (int)_trailerPicture["width"] && height >= (int)_trailerPicture["height"]) return;
        var environment = view.FindWorld3D().Environment;
        var sun = GetTree().Root.FindChildren("*", nameof(DirectionalLight3D), true, false).OfType<DirectionalLight3D>().FirstOrDefault(l => l.ShadowEnabled);
        var level = Gde.Game.Atmosphere.QualityLevel.Of(_atmosphere.Quality);
        _trailerPicture = new()
        {
            ["width"] = width,
            ["height"] = height,
            ["scale3d"] = scale,
            ["quality"] = _atmosphere.Quality.ToString(),
            ["msaa3d"] = view.Msaa3D.ToString(),
            ["screenSpaceAa"] = view.ScreenSpaceAA.ToString(),
            ["taa"] = view.UseTaa,
            ["shadows"] = sun is not null,
            ["shadowDistance"] = sun?.DirectionalShadowMaxDistance ?? 0,
            ["shadowSplits"] = sun?.DirectionalShadowMode.ToString() ?? "-",
            ["shadowAtlas"] = level.ShadowAtlas,
            ["shadowFilter"] = level.ShadowFilter.ToString(),
            ["ssao"] = environment?.SsaoEnabled ?? false,
            ["ssil"] = environment?.SsilEnabled ?? false,
            ["ssr"] = environment?.SsrEnabled ?? false,
            ["glow"] = environment?.GlowEnabled ?? false,
            ["meshLodThreshold"] = view.MeshLodThreshold,
            ["cameraFar"] = _camera.Far,
            ["horizonRadius"] = _streamer.HorizonRadius,
        };
        GD.Print("trailer: picture " + string.Join(", ", _trailerPicture.Select(p => $"{p.Key}={p.Value}")));
    }

    /// <summary>After each frame's world: is this frame part of the film, and what does the next one show?</summary>
    private void RunTrailer(double focusX, double focusY)
    {
        if (_trailer is null) return;
        if (_trailerShot < 0)
        {
            StartTrailerShot(0);
            return;
        }
        var shot = _trailer.Shots[_trailerShot];
        // nothing is recorded or simulated while tiles are on their way; a tile that never comes may not hang the run
        _trailerHeld = !(_streamer.Settled(focusX, focusY) && _session.TerrainReady(focusX, focusY) && TrailerStaged()) && ++_trailerWaited < 1800;
        HideOtherLayers();
        _trailerRolling = !_trailerHeld && _trailerWarm >= _trailer.Warmup;
        HoldTrailerFilm();
        foreach (var sound in _trailerSounds) sound.StreamPaused = _trailerHeld || _trailerWarm < _trailer.Warmup;
        if (_trailerHeld) return;
        TrailerMutes();
        PlaceTrailerPlayer();
        StandTrailerProps(shot);
        var step = 1.0 / _trailer.Fps;
        if (_trailerWarm < _trailer.Warmup)
        {
            _trailerWarm += step;
            return;
        }
        var t = _trailerFrame * step;
        if (_trailerShot == 0 && _trailerFrame == 0 && _trailer.Music is { } music) PlayTrailerSound(music, _trailer.MusicDb);
        foreach (var voice in shot.Voices ?? [])
            if (t >= voice.At && _trailerSaid.Add(voice))
                PlayTrailerSound(voice.File, 0);
        foreach (var sound in _trailerSounds) sound.StreamPaused = false;
        ShowTrailerWords(shot, t);

        MeasureTrailerPicture();
        var frame = (int)Engine.GetProcessFrames();
        if (_trailerKept.Count > 0 && _trailerKept[^1][1] == frame - 1 && _trailerFrame > 0) _trailerKept[^1][1] = frame;
        else _trailerKept.Add([frame, frame]);
        if (++_trailerFrame < _trailer.Frames(shot)) return;

        GD.Print($"trailer: shot {shot.Id} recorded, {_trailerFrame} frames");
        _trailerCuts.Add(new object[] { shot.Id, frame - _trailerFrame + 1, frame });
        if (_trailerShot + 1 < _trailer.Shots.Length)
        {
            StartTrailerShot(_trailerShot + 1);
            return;
        }
        if (_trailerReport is not null)
            File.WriteAllText(_trailerReport, JsonSerializer.Serialize(new { fps = _trailer.Fps, last = frame, kept = _trailerKept, shots = _trailerCuts, picture = _trailerPicture }));
        _trailer = null;
        Quit();
    }
}
