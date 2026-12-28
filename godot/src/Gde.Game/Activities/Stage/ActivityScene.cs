using Gde.Activities;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>Puts the running game in the world: the right set, its people and its camera, and takes them away again.</summary>
public sealed partial class ActivityScene : Node3D
{
    private readonly Camera3D _camera = new() { Fov = 65, Near = 0.2f, Far = 1500 };
    private CharacterRenderer? _people;
    private ActivityStage? _stage;
    private (SceneKind Kind, string Activity) _built;
    private Camera3D? _before;

    /// <summary>The height of the land at a map point.</summary>
    public Func<double, double, double>? Ground { get; set; }
    /// <summary>Whether the dressing of a race may stand on a map point.</summary>
    public Func<double, double, bool>? FreeSpot { get; set; }
    public bool HidesPlayer => _stage?.HidesPlayer ?? false;

    public void Hit(double quality, bool smash) => (_stage as PadelStage)?.Hit(quality, smash);
    /// <summary>The television direction of the match on screen.</summary>
    public Gde.Football.Director? Director => (_stage as FootballStage)?.Director;

    public override void _Ready() => AddChild(_camera);

    public void Show(SceneFrame frame, double originX, double originY, double delta, Func<string, string> text)
    {
        if (_built != (frame.Kind, frame.Activity) || (frame.Kind != SceneKind.None && _stage is null))
            Replace(frame, text);
        if (_stage is null) return;
        _stage.Position = new Vector3((float)(_stage.Field.X - originX), _stage.Floor, (float)(_stage.Field.Y - originY));
        _people?.Begin();
        _stage.Update(frame, delta);
        if (_stage.View is { } view)
        {
            if (!_camera.Current)
            {
                _before = GetViewport().GetCamera3D();
                _camera.MakeCurrent();
            }
            var eye = _stage.Position + view.Eye;
            var look = _stage.Position + view.Target - eye;
            if (look.LengthSquared() > 0.01f) _camera.LookAtFromPosition(eye, eye + look, Vector3.Up);
            _camera.Environment = _stage.Surroundings;
        }
        _people?.Draw(1, originX, originY, GetViewport().GetCamera3D(), delta);
    }

    private void Replace(SceneFrame frame, Func<string, string> text)
    {
        _stage?.QueueFree();
        _stage = null;
        _built = (frame.Kind, frame.Activity);
        _people?.Begin();
        _people?.Draw(1, 0, 0, GetViewport().GetCamera3D(), 0);
        ActivityStage? stage = frame.Kind switch
        {
            SceneKind.Football when frame.Marks.Count > 0 => new FootballStage(),
            SceneKind.Padel => new PadelStage(),
            SceneKind.Drill => new DrillStage(),
            SceneKind.Skate or SceneKind.SkateBike => new SkateStage(),
            SceneKind.Bumper => new BumperStage(),
            SceneKind.Regatta when frame.Actors.Count > 0 => new RegattaStage(),
            SceneKind.Dive when frame.Actors.Count > 0 => new DiveStage(),
            SceneKind.Race when frame.Marks.Count > 0 => new RaceStage { Ground = Ground, FreeSpot = FreeSpot },
            _ => null,
        };
        if (stage is null)
        {
            if (_camera.Current) _before?.MakeCurrent();
            return;
        }
        if (_people is null) AddChild(_people = CharacterRenderer.Create());
        stage.People = _people;
        AddChild(stage);
        stage.Setup(frame, text, Ground);
        _stage = stage;
    }
}
