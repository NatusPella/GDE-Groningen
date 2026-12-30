using System.Text.Json;
using Gde.Core;
using Gde.Cutscenes;
using Gde.Economy;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>
/// The short film of a first job and of a level up: two people, their lines and a camera that walks round them.
/// Multiplayer: per player on their own screen; the world goes on and anyone can skip their own.
/// </summary>
public sealed partial class CareerFilms(GameSession session, PlayerId me, Action<ICommand> send, Hud hud, Func<TextKey, string> texts,
    Func<(double X, double Y)> origin, Func<(double X, double Y, double Heading)> player, Func<bool> free, Camera3D game, Func<Gde.Game.Audio.AudioDirector?> audio) : Node3D
{
    private const double CardSeconds = 2.5, Ahead = 4;
    private const double Apart = 0.8;

    private static readonly Dictionary<string, string[]> Speakers =
        JsonSerializer.Deserialize<Dictionary<string, string[]>>(File.ReadAllText(Path.Combine(GamePaths.DataSource("economy"), "moments.json")))!;

    private string? _moment, _script;
    private Node3D? _stage;
    private Camera3D? _camera;
    private CharacterRenderer? _people;
    private int _firstSeed, _secondSeed;
    private Label _card = null!;
    private double _time, _lineAt, _lineFor;
    private int _line;
    private (double X, double Y, double Height) _anchor;

    private readonly SkipHold _hold = new();

    public bool Playing => _moment is not null;

    public override void _Ready()
    {
        var layer = new CanvasLayer();
        AddChild(layer);
        _card = new Label { AnchorLeft = 0.06f, AnchorTop = 0.14f, Visible = false };
        UiTheme.SetSize(_card, UiTheme.ButtonSize);
        _card.ThemeTypeVariation = "WorldLabel";
        layer.AddChild(_card);
    }

    public override void _Process(double delta)
    {
        if (_moment is null)
        {
            if (free() && session.Economy.Moments.Next(me) is { } next) Start(next);
            return;
        }
        _time += delta;
        if (_hold.Step(GameInput.Shared.Held("dialogue_skip"), delta))
        {
            End();
            return;
        }
        var (ox, oy) = origin();
        _stage!.Position = new Vector3((float)(_anchor.X - ox), (float)_anchor.Height, (float)(_anchor.Y - oy));
        var turn = (float)(_time * 0.08);
        _camera!.Position = _stage.Position + new Vector3(Mathf.Sin(turn) * 3.4f, 1.7f, Mathf.Cos(turn) * 3.4f);
        _camera.LookAt(_stage.Position + new Vector3(0, 1.25f, 0));
        var lines = Speakers[_script!];
        var talking = _line > 0 ? lines[_line - 1] : "";
        var tammo = talking == "speaker.tammo";
        Stand(tammo, !tammo && talking.Length > 0, ox, oy, delta);
        _card.Visible = _time < CardSeconds;
        if (_time < _lineAt + _lineFor) return;
        if (_line >= lines.Length)
        {
            End();
            return;
        }
        var text = texts(new TextKey($"eco.career.{_script}.{_line}"));
        hud.Subtitle($"{texts(new TextKey(lines[_line]))}: {text}");
        var (who, said) = (new TextKey(lines[_line]), new TextKey($"eco.career.{_script}.{_line}"));
        var voice = audio();
        voice?.SpeakLine(who, said, Gde.Game.Audio.SpeechClass.Story);
        // the next line waits for the recording
        (_lineAt, _lineFor) = (_time, Math.Max(1.4 + 0.3 * text.Split(' ').Length, (voice?.LineLength(who, said) ?? 0) + 0.3));
        _line++;
    }

    private void Start(string moment)
    {
        var parts = moment.Split(':');
        var trade = parts[1];
        var script = parts.Length > 2 && Speakers.ContainsKey($"{parts[0]}.{trade}.{parts[2]}") ? $"{parts[0]}.{trade}.{parts[2]}" : $"{parts[0]}.{trade}";
        if (!Speakers.ContainsKey(script) || !session.Economy.Catalog.Trades.TryGetValue(trade, out var def))
        {
            send(new SeenMomentCommand(me, moment));
            return;
        }
        (_moment, _script, _time, _line, _lineAt, _lineFor) = (moment, script, 0, 0, 0, 0.8);
        _hold.Reset();
        var (x, y, heading) = player();
        var (ax, ay) = (x + Math.Sin(heading) * Ahead, y + Math.Cos(heading) * Ahead);
        _anchor = (ax, ay, session.World.Terrain!.TerrainHeight(ax, ay));
        AddChild(_stage = new Node3D());
        if (_people is null) AddChild(_people = CharacterRenderer.Create());
        _firstSeed = Story.StoryStage.Seed("speaker.tammo");
        _secondSeed = Story.StoryStage.Seed(Speakers[script].FirstOrDefault(s => s != "speaker.tammo") ?? "speaker.tessa");
        AddChild(_camera = new Camera3D { Fov = 55 });
        _camera.MakeCurrent();
        var name = texts(new TextKey(def.Name));
        _card.Text = parts[0] == CareerMomentSystem.Debut
            ? texts(new TextKey("eco.career.debut")).Replace("{0}", name)
            : texts(new TextKey("eco.career.rank")).Replace("{0}", name).Replace("{1}", texts(new TextKey(def.Titles[Math.Clamp(int.Parse(parts[2]) - 1, 0, def.Titles.Length - 1)])));
        hud.Dashboard(false);
    }

    // the two stand facing each other, along the x axis
    private void Stand(bool first, bool second, double originX, double originY, double delta)
    {
        _people!.Begin();
        _people.Set(1, new WorldPos(_anchor.X - Apart, _anchor.Y, _anchor.Height), 0, 0, _firstSeed, action: first ? CharacterAction.Talk : CharacterAction.Move);
        _people.Set(2, new WorldPos(_anchor.X + Apart, _anchor.Y, _anchor.Height), Math.PI, 0, _secondSeed, action: second ? CharacterAction.Talk : CharacterAction.Move);
        _people.Draw(1, originX, originY, _camera!, delta);
    }

    private void End()
    {
        // skipped: the line that is being said goes too
        if (_time < _lineAt + _lineFor) audio()?.StopSpeech();
        _people?.Begin();
        _people?.Draw(1, 0, 0, _camera!, 0);
        send(new SeenMomentCommand(me, _moment!));
        _moment = null;
        hud.Subtitle("");
        hud.Dashboard(true);
        _card.Visible = false;
        _stage?.QueueFree();
        _camera?.QueueFree();
        game.MakeCurrent();
    }

    public override void _ExitTree()
    {
        if (_moment is not null) hud.Dashboard(true);
    }
}
