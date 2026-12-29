using Gde.Game.Ui;
using Gde.Game.Audio;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Services;
using Godot;

namespace Gde.Game.Services;

/// <summary>Street scene figures, their props and speech balloons, and the tourists.</summary>
public sealed partial class ServicesView
{
    private const long SceneIds = 2_000_000, TouristIds = 3_000_000;
    private const double BalloonSeconds = 4, TouristGapSeconds = 9;
    private const int TouristLines = 12;

    private sealed class Balloon
    {
        public required Label3D Label;
        public WorldPos Where;
        public double Until;
        public long Speaker;
    }

    private readonly Dictionary<int, Node3D> _scenes = [];
    private readonly Dictionary<int, Node3D> _dogs = [];
    private readonly List<int> _gone = [];
    private readonly List<Balloon> _balloons = [];
    private double _touristSpeaks;
    private int _touristLine;

    private bool Speaking(long id)
    {
        foreach (var b in _balloons)
            if (b.Speaker == id && b.Until > _time) return true;
        return false;
    }

    private void Say(long speaker, WorldPos where, string text)
    {
        var balloon = _balloons.FirstOrDefault(b => b.Speaker == speaker) ?? _balloons.FirstOrDefault(b => b.Until <= _time);
        if (balloon is null)
        {
            var label = new WorldSign
            {
                Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, FontSize = 48, PixelSize = 0.006f, OutlineSize = 14,
                AutowrapMode = TextServer.AutowrapMode.WordSmart, Width = 600,
            };
            AddChild(label);
            _balloons.Add(balloon = new Balloon { Label = label });
        }
        (balloon.Where, balloon.Until, balloon.Speaker, balloon.Label.Text) = (where, _time + BalloonSeconds, speaker, text);
        ShownText.Say(text, SpeechClass.Ambient, where, (speaker & 1) == 1);
    }

    private void SceneLine(StreetSceneLine line)
    {
        var figures = _services.Scenes.Figures(line.Scene);
        if (line.Figure < figures.Length) Say(SceneIds + line.Scene * StreetSceneSystem.MaxFigures + line.Figure, figures[line.Figure].Where, T(line.Text));
    }

    private void UpdateScenes(double delta)
    {
        var scenes = _services.Scenes.Scenes;
        _gone.Clear();
        foreach (var id in _scenes.Keys) _gone.Add(id);
        foreach (var view in scenes)
        {
            _gone.Remove(view.Scene);
            if (!_scenes.TryGetValue(view.Scene, out var root))
            {
                AddChild(_scenes[view.Scene] = root = new Node3D());
                var (c, s) = (Math.Cos(view.Angle), Math.Sin(view.Angle));
                foreach (var prop in view.Kind.Props)
                    root.AddChild(Prop(prop.Id, Accents[view.Scene % Accents.Length],
                        new Vector3((float)(c * prop.Dx - s * prop.Dy), 0, (float)(s * prop.Dx + c * prop.Dy)), (float)-(view.Angle + prop.Angle)));
                if (view.Kind.Dog) root.AddChild(_dogs[view.Scene] = Prop("hond", default, Vector3.Zero, 0));
            }
            root.Position = Scene(view.Where);
            var figures = _services.Scenes.Figures(view.Scene);
            for (var i = 0; i < figures.Length; i++)
            {
                var figure = figures[i];
                var id = SceneIds + view.Scene * StreetSceneSystem.MaxFigures + i;
                var action = figure.Pose switch
                {
                    "crouch" => CharacterAction.Crouch,
                    "muziek" => CharacterAction.Dance,
                    "talk" or "angry" or "call" or "phone" or "vendor" => CharacterAction.Talk,
                    _ => Speaking(id) ? CharacterAction.Talk : CharacterAction.Move,
                };
                _people.Set(id, figure.Where, figure.Angle, 0, view.Scene * 31 + i, action: action);
                if (figure.Pose == "vendor") _people.Clothe(id, RoleOutfits.Catering);
            }
            if (_dogs.TryGetValue(view.Scene, out var dog))
            {
                var turn = _time * 1.8;
                dog.Position = new Vector3((float)Math.Cos(turn) * 3, 0, (float)Math.Sin(turn) * 3);
                dog.Rotation = new Vector3(0, (float)-(turn + Math.PI / 2), 0);
            }
        }
        foreach (var id in _gone)
        {
            _scenes[id].QueueFree();
            _scenes.Remove(id);
            _dogs.Remove(id);
        }
        foreach (var balloon in _balloons)
        {
            balloon.Label.Visible = balloon.Until > _time;
            balloon.Label.Position = Scene(balloon.Where) + Vector3.Up * 2.4f;
        }
    }

    /// <summary>Visitors around the Grote Markt on market days; each player's game places them the same way.</summary>
    private void UpdateTourists()
    {
        var near = new WorldPos(_focusX, _focusY);
        var count = _services.Incidents.TouristTarget(near);
        if (count == 0) return;
        for (var i = 0; i < count; i++)
        {
            var angle = i * 2.39996;
            var reach = 9 + i * 2.1;
            var where = new WorldPos(Gde.Services.Places.GroteMarkt.X + Math.Cos(angle) * reach, Gde.Services.Places.GroteMarkt.Y + Math.Sin(angle) * reach);
            _people.Set(TouristIds + i, where, angle * 3, 0, 7000 + i, action: Speaking(TouristIds + i) ? CharacterAction.Talk : CharacterAction.Move);
        }
        if (_time < _touristSpeaks || near.DistanceTo(Gde.Services.Places.GroteMarkt) > 45) return;
        // somebody who walks right up to one is greeted
        for (var i = 0; i < count; i++)
        {
            var a = i * 2.39996;
            var at = new WorldPos(Gde.Services.Places.GroteMarkt.X + Math.Cos(a) * (9 + i * 2.1), Gde.Services.Places.GroteMarkt.Y + Math.Sin(a) * (9 + i * 2.1));
            if (near.DistanceTo(at) > 3.2) continue;
            _touristSpeaks = _time + TouristGapSeconds;
            Say(TouristIds + i, at, T(new TextKey($"services.tourist.hello.{_touristLine++ % 3}")));
            return;
        }
        _touristSpeaks = _time + TouristGapSeconds;
        var who = _touristLine % count;
        var turn = who * 2.39996;
        var spot = new WorldPos(Gde.Services.Places.GroteMarkt.X + Math.Cos(turn) * (9 + who * 2.1), Gde.Services.Places.GroteMarkt.Y + Math.Sin(turn) * (9 + who * 2.1));
        Say(TouristIds + who, spot, T(new TextKey($"services.tourist.line.{_touristLine++ % TouristLines}")));
    }
}
