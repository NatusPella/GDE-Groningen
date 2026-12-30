using Gde.Combat;
using Gde.Game.Controls;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Combat;

/// <summary>Auto-aim on screen and on the controls (<see cref="AimAssist"/>).</summary>
public partial class CombatView
{
    private const float StickFlick = 0.8f;

    private readonly AimTarget[] _targets = new AimTarget[512];
    private int _targetCount;
    private AimAssist? _assist;
    private AimReticle? _reticle;
    private double _mouse, _stickHeld;
    // who was killed lies there a while longer, and is no target any more: shots would pass through (NpcDead)
    private readonly Dictionary<Gde.Core.EntityId, double> _dead = [];
    private const double StickRelease = 0.35;
    private bool _nextTarget, _stickOver;

    /// <summary>The setting "Automatisch richten".</summary>
    public bool AutoAim { get; set; } = true;

    /// <summary>How far the camera yaw should turn this frame to follow the lock; read after <see cref="Refresh"/>.</summary>
    public double CameraPull { get; private set; }

    private AimAssist Assist => _assist ??= new(_around);

    /// <summary>The walkers this machine sees, also those of the host for a guest.</summary>
    public void Targets(ReadOnlySpan<PedestrianView> walkers)
    {
        _targetCount = 0;
        foreach (var w in walkers)
            if (_targetCount < _targets.Length && !Dead(w.Id))
                _targets[_targetCount++] = new AimTarget(w.Id, w.X, w.Y, w.Mood == Mood.Angry, w.Mood == Mood.Down);
    }

    /// <summary>An officer on foot, after <see cref="Targets"/>: the police are only there while somebody is wanted.</summary>
    public void Officer(Gde.Core.EntityId id, double x, double y, bool down)
    {
        if (_targetCount < _targets.Length && !Dead(id)) _targets[_targetCount++] = new AimTarget(id, x, y, true, down);
    }

    private bool Dead(Gde.Core.EntityId id) => _dead.TryGetValue(id, out var until) && _now < until;

    public override void _Input(InputEvent happened)
    {
        if (_block && happened is InputEventMouseMotion motion && MouseGrab.Looking)
            _mouse += motion.Relative.X;
    }

    private ReadOnlySpan<AimTarget> Seen => _targets.AsSpan(0, _targetCount);

    private void TrackAim(WeaponDef weapon, double delta)
    {
        var aiming = AutoAim && _block && !_driving && !Downed && !_blocked && !weapon.Scope && weapon.Kind != WeaponKind.Melee;
        var stick = aiming ? GameInput.Shared.RightStick().X : 0;
        var flick = Math.Abs(stick) > StickFlick;
        // a push is one flick; held on it sweeps away, as a long mouse swipe does
        _stickHeld = flick ? _stickHeld + delta : 0;
        var mouse = _mouse + (flick && !_stickOver ? Math.Sign(stick) * (AimAssist.FlickPixels + 1)
            : _stickHeld > StickRelease ? Math.Sign(stick) * (AimAssist.ReleasePixels + 1) : 0);
        _stickOver = flick;
        var pull = Assist.Update(delta, _at, Aim, weapon.Range, aiming, mouse, _nextTarget, Seen);
        (_mouse, _nextTarget) = (0, false);
        // yaw runs the other way round than a world angle
        CameraPull = -pull;
        _yaw += CameraPull;
    }

    /// <summary>The direction of the attack command, with the help applied.</summary>
    private double FireAim()
    {
        if (!AutoAim || _driving) return Aim;
        var weapon = Weapon;
        if (weapon.Kind == WeaponKind.Melee) return AimAssist.Melee(_at, Aim, weapon.Range, Seen) ?? Aim;
        // through the scope the shot goes exactly where the crosshair is
        return Scoped ? Aim : Assist.FireAngle(_at, Aim, weapon.Speed, weapon.Range, Seen, GameInput.Shared.Device == InputDevice.Pad);
    }

    // a new swing: the camera follows halfway to who is being hit
    private void TurnToSwing()
    {
        if (!AutoAim || _driving || Weapon.Kind != WeaponKind.Melee) return;
        if (AimAssist.Melee(_at, Aim, Weapon.Range, Seen) is not { } towards) return;
        _turnPending = -Math.IEEERemainder(towards - Aim, Math.Tau) * 0.5;
    }

    private void DrawLock(bool visible)
    {
        if (_reticle is null)
        {
            _reticle = new AimReticle { MouseFilter = Control.MouseFilterEnum.Ignore };
            _reticle.SetAnchorsPreset(Control.LayoutPreset.FullRect);
            _hud.AddChild(_reticle);
        }
        Vector2? at = null;
        var hostile = false;
        if (visible && Assist.Target is { } target)
        {
            var world = new Vector3((float)(target.X - _originX), (float)_at.Height + (target.Floored ? 0.35f : 1.2f), (float)(target.Y - _originY));
            if (!_camera.IsPositionBehind(world)) (at, hostile) = (_camera.UnprojectPosition(world), target.Hostile);
        }
        _reticle.Point(at, hostile);
    }

    private partial class AimReticle : Control
    {
        private Vector2? _at;
        private bool _hostile;

        public void Point(Vector2? at, bool hostile)
        {
            if (at == _at && hostile == _hostile) return;
            (_at, _hostile) = (at, hostile);
            QueueRedraw();
        }

        public override void _Draw()
        {
            if (_at is not { } at) return;
            var colour = _hostile ? new Color(1, 0.35f, 0.29f) : Colors.White;
            foreach (var dir in (ReadOnlySpan<Vector2>)[Vector2.Right, Vector2.Left, Vector2.Up, Vector2.Down])
            {
                DrawLine(at + dir * 6, at + dir * 12, new Color(0, 0, 0, 0.45f), 4);
                DrawLine(at + dir * 6.5f, at + dir * 11.5f, colour, 2.2f);
            }
            DrawCircle(at, 1.6f, colour);
        }
    }
}
