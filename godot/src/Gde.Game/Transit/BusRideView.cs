using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Pedestrians;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>A bus somebody rides, as it is drawn here: where it is, on the ground.</summary>
public readonly record struct BusSeen(BusRide Ride, WorldPos At, double Heading);

/// <summary>
/// The inside of the bus the local player rides: sitting, standing up, walking the aisle and sitting down elsewhere, with
/// everybody else aboard where they are. Who sits and stands where is in <see cref="CabinSystem"/>; the own walk is
/// drawn at once and told to the others.
/// </summary>
/// <param name="ridden">The bus of a player, or null.</param>
public sealed partial class BusRideView(GameSession session, PlayerId me, Func<PlayerId, BusSeen?> ridden, Func<PlayerId, PersonStyle> style,
    Func<TextKey, string> texts, Action<ICommand> send) : Node3D
{
    private const double EyeStanding = 1.55, EyeSitting = 0.65;

    private readonly CharacterRenderer _people = CharacterRenderer.Create();
    private readonly Dictionary<string, Node3D> _insides = [];
    private Label _help = null!;
    private Node3D? _shown;
    private bool _inside, _standing;
    private double _x, _z, _facing;
    private long _key;
    private readonly Driving.TickPose _rolled = new();
    private readonly Dictionary<int, (double X, double Z)> _was = [];

    /// <summary>The player looks at the bus from within.</summary>
    public bool Inside => _inside && ridden(me) is not null;

    /// <summary>The vehicle whose outside is not drawn now, 0 for none.</summary>
    public long HiddenVehicle => Inside && ridden(me) is { Ride.Key: > 0 } bus ? bus.Ride.Key : 0;

    /// <summary>The scheduled bus whose outside is not drawn now.</summary>
    public long HiddenScheduled => Inside && ridden(me) is { Ride.Key: < 0 } bus ? bus.Ride.Key : 0;

    public override void _Ready()
    {
        AddChild(_people);
        var layer = new CanvasLayer { Layer = 3 };
        AddChild(layer);
        _help = new Label
        {
            AnchorLeft = 0, AnchorRight = 1, AnchorTop = 0.8f, AnchorBottom = 0.8f, OffsetBottom = 60, Visible = false,
            HorizontalAlignment = HorizontalAlignment.Center, ThemeTypeVariation = "WorldLabel",
        };
        layer.AddChild(_help);
    }

    /// <summary>In and out of the inside view; false when there is no bus to look around in.</summary>
    public bool Toggle()
    {
        if (ridden(me) is not { } bus || bus.Ride.Seat == 0) return false;
        _inside = !_inside;
        return true;
    }

    /// <summary>What the player can do about their chair: stand up, or sit down on the one beside them.</summary>
    public (string Prompt, ICommand Command)? Action()
    {
        if (ridden(me) is not { } bus || bus.Ride.Seat == 0 || session.Cabin is not { } cabin) return null;
        if (cabin.Of(me) is not { Standing: true }) return (texts(new TextKey("transit.bus.stand")), new BusStandCommand(me));
        var layout = BusInterior.Of(bus.Ride.Model);
        var chair = BusInterior.ChairNear(layout, _standing ? _x : cabin.Of(me)!.Value.X, _standing ? _z : cabin.Of(me)!.Value.Z,
            i => cabin.Free(me, bus.Ride.Key, i) && (i > 0 || !layout.HasDriver));
        return chair < 0 ? null : (texts(new TextKey("transit.bus.sit")), new BusSitCommand(me, chair));
    }

    /// <summary>After every tick: the bus moves in steps, the eye evenly.</summary>
    public void Tick()
    {
        if (ridden(me) is { } bus) _rolled.Tick(bus.Ride.Key, new(bus.At.X, bus.At.Y, bus.At.Height, bus.Heading));
        else _rolled.Reset();
    }

    public void Update(Camera3D camera, ref double yaw, double pitch, bool blocked, double originX, double originY, double delta, double blend)
    {
        var seen = ridden(me);
        var spot = session.Cabin?.Of(me);
        if (seen is null || seen.Value.Ride.Seat == 0) _inside = false;
        // standing up is looking around inside
        var standing = seen is { } && spot is { Standing: true } up && up.Key == seen.Value.Ride.Key;
        var rose = standing && !_standing;
        if (rose) (_x, _z, _facing, _inside) = (spot!.Value.X, spot.Value.Z, 0, true);
        _standing = standing;
        _help.Visible = _inside;
        _people.Visible = _inside;
        if (_shown is not null) _shown.Visible = _inside;
        if (!_inside || seen is not { } bus) return;

        var layout = BusInterior.Of(bus.Ride.Model);
        if (!_insides.TryGetValue(bus.Ride.Model, out var node)) AddChild(node = _insides[bus.Ride.Model] = BusInsideMesh.Build(layout));
        var fresh = node != _shown || _key != bus.Ride.Key;
        if (_shown is not null && _shown != node) _shown.Visible = false;
        (_shown, _key) = (node, bus.Ride.Key);
        node.Visible = true;
        var (at, heading) = (bus.At, bus.Heading);
        if (_rolled.Holds(bus.Ride.Key))
        {
            var pose = _rolled.At(blend);
            (at, heading) = (new WorldPos(pose.X, pose.Y, pose.Height), pose.Heading);
        }
        var chair = spot?.Chair ?? bus.Ride.Seat;
        var seat = layout.Chairs[Math.Clamp(chair, 0, layout.Chairs.Count - 1)];
        // one looks ahead on coming in
        if (fresh) yaw = Math.PI / 2 - heading;
        if (standing && !blocked)
        {
            var input = GameInput.Shared;
            var forward = (input.Held("foot_forward") ? 1 : 0) - (input.Held("foot_back") ? 1 : 0);
            var right = (input.Held("foot_right") ? 1 : 0) - (input.Held("foot_left") ? 1 : 0);
            var view = Math.PI / 2 - yaw - heading;
            var step = BusInterior.WalkSpeed * delta;
            var dx = (Math.Cos(view) * forward - Math.Sin(view) * right) * step;
            var dz = (Math.Sin(view) * forward + Math.Cos(view) * right) * step;
            var (x, z) = BusInterior.Walk(layout, _x, _z, dx, dz);
            if (x != _x || z != _z)
            {
                (_facing, _x, _z) = (Math.Atan2(z - _z, x - _x), x, z);
                send(new BusWalkCommand(me, _x, _z, _facing));
            }
        }

        node.Position = new Vector3((float)(at.X - originX), (float)at.Height, (float)(at.Y - originY));
        node.Rotation = new Vector3(0, (float)-heading, 0);
        Aboard(bus.Ride, layout, at, heading, delta);

        var eye = standing ? Point(at, heading, _x, _z) : Point(at, heading, seat.X, seat.Z);
        var height = at.Height + (standing ? BusInterior.FloorY + EyeStanding : seat.Hip + EyeSitting);
        camera.Position = new Vector3((float)(eye.X - originX), (float)height, (float)(eye.Y - originY));
        var down = -(pitch - 0.2);
        camera.LookAt(camera.Position + new Vector3((float)(Math.Sin(yaw) * Math.Cos(down)), (float)Math.Sin(down), (float)(Math.Cos(yaw) * Math.Cos(down))));
        // after the camera: the people are culled by it
        _people.Hour = session.Clock.Hour;
        _people.Draw(1, originX, originY, camera, delta);
        var act = Action();
        _help.Text = texts(new TextKey(standing ? "transit.bus.help_walk" : "transit.bus.help_sit"))
            + (act is { } offer ? "\n" + offer.Prompt : "");
    }

    // everybody else aboard, in their chair or where they stand
    private void Aboard(BusRide ride, BusLayout layout, WorldPos at, double heading, double delta)
    {
        _people.Begin();
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var other = players[i].Id;
            if (other == me || !players[i].Connected || ridden(other) is not { } theirs || theirs.Ride.Key != ride.Key) continue;
            var spot = session.Cabin?.Of(other);
            if (spot is { Standing: true } there)
            {
                var moved = _was.TryGetValue(other.Value, out var was) && (was.X != there.X || was.Z != there.Z);
                _was[other.Value] = (there.X, there.Z);
                var p = Point(at, heading, there.X, there.Z);
                _people.Show(other, p with { Height = at.Height + BusInterior.FloorY }, heading + there.Facing, moved ? BusInterior.WalkSpeed : 0, style(other),
                    CharacterAction.Move);
                continue;
            }
            var chair = layout.Chairs[Math.Clamp(spot?.Chair ?? theirs.Ride.Seat, 0, layout.Chairs.Count - 1)];
            var seated = Point(at, heading, chair.X, chair.Z);
            _people.Show(other, seated with { Height = at.Height + chair.Hip - 0.1 - _people.SeatContact(other.Value * 7919) }, heading, 0, style(other),
                CharacterAction.Sit);
        }
        if (ride.Key >= 0 || session.Cabin is not { } cabin) return;
        // the driver of the line, and who travels along
        Sit(0, layout.Chairs[0], 4127);
        foreach (var p in cabin.Travellers(ride.Key))
        {
            var taken = false;
            for (var i = 0; i < players.Count && !taken; i++)
                taken = cabin.Of(players[i].Id) is { Standing: false } s && s.Key == ride.Key && s.Chair == p.Index;
            if (!taken) Sit(p.Index, layout.Chairs[p.Index], p.Seed);
        }

        void Sit(int chair, BusChair where, int seed)
        {
            var p = Point(at, heading, where.X, where.Z);
            _people.Set(1000 + chair, p with { Height = at.Height + where.Hip - 0.1 - _people.SeatContact(seed) }, heading, 0, seed, AgeGroup.Adult, CharacterAction.Sit);
        }
    }

    private static WorldPos Point(WorldPos bus, double heading, double x, double z) =>
        new(bus.X + x * Math.Cos(heading) - z * Math.Sin(heading), bus.Y + x * Math.Sin(heading) + z * Math.Cos(heading));
}
