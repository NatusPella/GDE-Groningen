using Gde.Core;
using Gde.Economy;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The corridors and stairs of the home tower, between the street door, the front doors and the roof: walked on foot,
/// nothing is skipped. Others on the stairs are drawn too; the room name carries the height of the feet.
/// </summary>
public sealed partial class HomeRoomView
{
    private const string HallRoom = "tower:hall@";
    // a brisk pace: twenty two storeys are a long way
    private const double HallPace = 2.7;

    private TowerHallScene? _hall;
    private TowerSpot? _hallAt;
    private TowerSpot _at;
    private double _lookIdle;

    /// <summary>Which apartment of the tower is the own one of this player.</summary>
    public Func<PlayerId, int>? Number { get; set; }
    /// <summary>The lift was called on this level: the game shows the buttons and comes back with <see cref="Ride"/>.</summary>
    public Action<int>? LiftPanel { get; set; }
    /// <summary>A front door of somebody else: look or rent.</summary>
    public Action<TowerFlat>? OtherDoor { get; set; }
    /// <summary>Through the hatch house out on to the roof.</summary>
    public Action? Roof { get; set; }
    /// <summary>Through the front door of the lobby out on to the pavement.</summary>
    public Action? Street { get; set; }
    public Func<int, string?>? Plate { get; set; }

    /// <summary>In the flat itself or another home, not in the corridors.</summary>
    public bool InHome => Open && _hallAt is null;

    public TowerSpot? HallSpot => _hallAt is null ? null : _at;

    /// <summary>In the tower one leaves by a door; any other home is left with the pause key too.</summary>
    public bool Walkable => Open && _tower && !Guesting;

    /// <summary>In through the front door of the tower.</summary>
    public void EnterLobby(PlayerId me) => EnterHall(me, TowerBuilding.StreetDoor with { X = 1.0 }, Math.PI / 2);

    /// <summary>In from the roof, at the top of the stairs.</summary>
    public void EnterFromRoof(PlayerId me) => EnterHall(me, TowerBuilding.RoofDoor with { X = 18.8 }, Math.PI / 2);

    /// <summary>Straight to a spot in the corridors (the lift, the flat door, and pictures).</summary>
    public void EnterHall(PlayerId me, TowerSpot at, double yaw)
    {
        if (!Open) Show(me);
        else
        {
            Leave();
            (_phase, _fade) = (Phase.Entering, 1);
            Black();
        }
        (_me, _owner, _home, _visitId, _viewing) = (me, me, null, null, false);
        _hallAt = at;
        (_at, _yaw) = (at, yaw);
        if (Built)
        {
            Build();
            _fade = 1;
        }
    }

    /// <summary>The lift took the player to another level: the doors open there.</summary>
    public void Ride(int level, int lift = 0)
    {
        if (_hall is null || level < 0 || level > Tower.Floors) return;
        Sfx?.Invoke("elevator_doors");
        _hallAt = _at = TowerBuilding.AtLift(level, lift);
        _yaw = Math.PI / 2;
        _heading = 0;
        (_fade, _phase) = (1, Phase.Entering);
        Black();
        Sfx?.Invoke("elevator_ding");
        Place(0);
    }

    private void BuildHall(Node viewport)
    {
        (_style, _tessa) = Who!(_me);
        viewport.AddChild(_hall = new TowerHallScene
        {
            Plate = Plate,
            LevelName = level => level == 0 ? T("street.tower.ground") : level == TowerBuilding.RoofLevel ? T("street.tower.roof")
                : string.Format(T("street.tower.level"), level),
        });
        (_yaw, _pitch) = (_aim ?? _yaw, 0.3);
        _aim = null;
        _heading = Math.Atan2(Math.Cos(_yaw), Math.Sin(_yaw));
        _speed = 0;
        Place(0);
    }

    private void TurnInHall(double yaw, double pitch) =>
        (_yaw, _pitch, _lookIdle) = (_yaw + yaw, Math.Clamp(_pitch + pitch, -0.2, 0.9), 0);

    private void HallStep(double delta, bool covered)
    {
        var (side, forward) = covered ? default : input.Move();
        var (turn, look) = covered ? default : input.Look(delta);
        _yaw += turn;
        _pitch = Math.Clamp(_pitch + look, -0.2, 0.9);
        _lookIdle = Math.Abs(turn) + Math.Abs(look) > 1e-4 ? 0 : _lookIdle + delta;
        var length = Math.Sqrt(side * side + forward * forward);
        var was = _at;
        if (Climbing(delta)) forward = 1;
        else if (length > 0.05)
        {
            var step = TowerBuilding.IndoorPace(HallPace, Running) * delta / Math.Max(1, length);
            double sin = Math.Sin(_yaw), cos = Math.Cos(_yaw);
            _at = TowerBuilding.Move(_at, (forward * sin - side * cos) * step, (forward * cos + side * sin) * step);
        }
        var moved = Math.Sqrt((_at.X - was.X) * (_at.X - was.X) + (_at.Z - was.Z) * (_at.Z - was.Z));
        _speed = delta > 0 ? moved / delta : 0;
        if (moved > 1e-4)
        {
            _heading = Math.Atan2(_at.Z - was.Z, _at.X - was.X);
            // the camera swings round behind a turn by itself, unless the player is looking about or walking back
            if (_lookIdle > 0.8 && forward > 0.3)
            {
                var behind = Math.Atan2(_at.X - was.X, _at.Z - was.Z);
                _yaw += Math.IEEERemainder(behind - _yaw, Math.Tau) * Math.Min(1, delta * 2.2);
            }
        }
        _hallAt = _at;
        Prompt = covered ? "" : HallPrompt(TowerBuilding.UseAt(_at));
        Place(delta);
        Tell(delta);
    }

    // a walk up or down all the stairs without hands on the keys, for pictures and for measuring the frame times
    private readonly Queue<(double X, double Z)> _route = new();
    private double _worst, _climbed;
    private int _frames;

    /// <summary>Walks all the stairs, up to the roof or down to the lobby.</summary>
    public void Climb(bool up)
    {
        if (_hallAt is null) return;
        _route.Clear();
        var from = TowerBuilding.Level(_at.H);
        for (var level = from; up ? level < TowerBuilding.RoofLevel : level > 0; level += up ? 1 : -1)
            foreach (var spot in up ? TowerBuilding.UpRoute : TowerBuilding.DownRoute) _route.Enqueue(spot);
        (_worst, _climbed, _frames) = (0, 0, 0);
    }

    private bool Climbing(double delta)
    {
        if (_route.Count == 0 || _phase != Phase.Inside) return false;
        var (x, z) = _route.Peek();
        double dx = x - _at.X, dz = z - _at.Z, far = Math.Sqrt(dx * dx + dz * dz), step = HallPace * Math.Min(delta, 0.1);
        _at = far <= step ? TowerBuilding.Move(_at, dx, dz) : TowerBuilding.Move(_at, dx / far * step, dz / far * step);
        if (far <= step) _route.Dequeue();
        _climbed += delta;
        _frames++;
        _worst = Math.Max(_worst, delta);
        if (_route.Count == 0)
            GD.Print(string.Create(System.Globalization.CultureInfo.InvariantCulture,
                $"[tower] climb done at level {TowerBuilding.Level(_at.H)}: {_climbed:0.0} s, {_frames} frames, average {_climbed / _frames * 1000:0.0} ms, worst {_worst * 1000:0.0} ms"));
        return true;
    }

    private TowerFlat? DoorFlat(string use) =>
        use.StartsWith("door:", StringComparison.Ordinal) ? Tower.Find(TowerBuilding.Level(_at.H) * 100 + int.Parse(use.AsSpan(5), System.Globalization.CultureInfo.InvariantCulture)) : null;

    private string HallPrompt(string? use) => use switch
    {
        null => "",
        "lift" => T("street.tower.lift"),
        "street" => T("street.tower.street"),
        "roof" => T("street.tower.toRoof"),
        _ when DoorFlat(use) is { } flat => string.Format(T(flat.Number == Number?.Invoke(_me) ? "street.tower.home" : "street.tower.door"), flat.Number),
        _ => "",
    };

    private void HallUse(string use)
    {
        switch (use)
        {
            case "lift": LiftPanel?.Invoke(TowerBuilding.Level(_at.H)); break;
            case "street":
                // one may have come in from the roof: the player in the world still stands up there
                Street?.Invoke();
                Close();
                break;
            case "roof":
                Abort();
                Roof?.Invoke();
                break;
            default:
                if (DoorFlat(use) is not { } flat) break;
                if (flat.Number == Number?.Invoke(_me)) OpenFlat(null, true);
                else OtherDoor?.Invoke(flat);
                break;
        }
    }

    /// <summary>Through a front door off the corridor: the own flat (null) or another apartment.</summary>
    public void OpenFlat(string? key, bool own)
    {
        Sfx?.Invoke("door_open");
        ToApartment(_me, key, own);
    }

    // out of a flat of the tower into the corridor, at its own door
    private void ToCorridor()
    {
        var number = (_home is null ? null : Tower.Parse(_home))?.Number ?? Number?.Invoke(_owner) ?? 0;
        if (Tower.Find(number) is not { } flat)
        {
            Close();
            return;
        }
        var door = flat.Number % 100;
        Sfx?.Invoke("door_close");
        EnterHall(_me, TowerBuilding.AtDoor(flat.Floor, door), door <= 4 ? 0 : Math.PI);
    }

    // the others in the corridors, each at the height the room name says
    private IReadOnlyList<RoomGuest> HallGuests()
    {
        var found = Others?.Invoke(HallRoom) ?? [];
        return found.Count == 0 ? found : [.. found.Where(o => Math.Abs(o.Height - _at.H) < TowerBuilding.Storey * 1.6)];
    }
}
