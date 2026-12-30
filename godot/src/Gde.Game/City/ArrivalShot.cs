using Godot;

namespace Gde.Game.City;

/// <summary>
/// After fainting or an arrest (game/js/respawn.js): the camera comes down over the real hospital or police station you
/// are dropped at, while the line says where you are. Any key ends it. Only for the player it happens to.
/// </summary>
public sealed partial class ArrivalShot : Node3D
{
    private const double Seconds = 4.5;

    private readonly Camera3D _camera = new() { Fov = 60, Near = 0.5f, Far = 4000 };
    private Camera3D? _previous;
    private Vector3 _target;
    private float _heading;
    private double _time;

    public event Action<bool>? Showing;

    public bool Open => _previous is not null;

    public override void _Ready() => AddChild(_camera);

    public void Start(Vector3 player, float heading)
    {
        if (Open) return;
        (_target, _heading, _time) = (player + new Vector3(0, 1.2f, 0), heading, 0);
        _previous = GetViewport().GetCamera3D();
        Place(0);
        _camera.MakeCurrent();
        Showing?.Invoke(true);
    }

    private void Place(float share)
    {
        var eased = share * share * (3 - 2 * share);
        var turn = _heading + (1 - eased) * 1.6f;
        var away = Mathf.Lerp(70, 6, eased);
        _camera.Position = _target + new Vector3(Mathf.Sin(turn) * away, Mathf.Lerp(45, 1.6f, eased), Mathf.Cos(turn) * away);
        _camera.LookAt(GlobalTransform * _target, Vector3.Up);
    }

    private void Close()
    {
        if (IsInstanceValid(_previous)) _previous!.MakeCurrent();
        _previous = null;
        Showing?.Invoke(false);
    }

    public override void _Process(double delta)
    {
        if (!Open) return;
        _time += delta;
        if (_time >= Seconds) Close();
        else Place((float)(_time / Seconds));
    }

    public override void _Input(InputEvent happened)
    {
        if (!Open || _time < 0.5 || !happened.IsPressed() || happened is InputEventMouseMotion) return;
        Close();
        GetViewport().SetInputAsHandled();
    }
}
