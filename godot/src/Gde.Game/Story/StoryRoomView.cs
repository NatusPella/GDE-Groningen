using Gde.Core;
using Gde.Cutscenes;
using Gde.Game.Characters;
using Gde.Story;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The room of the mission step the player is in (the counter hall, the office, the server room, the powder cellar, Oma's
/// kitchen, the living room): the model the films use, put in the world at the place of the step, with its people and the
/// city cut away inside it. The room of the own step, else the one a teammate of the same group is in, so that the
/// group stands in one room together.
/// </summary>
public sealed partial class StoryRoomView : Node3D
{
    private const long People = 9_200_000_000;
    private const double CameraBack = 3.2, CameraHigh = 1.75, Wall = 0.45;

    private readonly StoryRooms _rooms = StoryRooms.Load(GamePaths.DataSource("home"));
    private readonly Vector4[] _cutA = new Vector4[32], _cutB = new Vector4[32];
    private BakedSet? _set;
    private RoomPlace _place;
    private double _floor;

    /// <summary>Cuts the city away inside a box; count 0 gives it back.</summary>
    public Action<Vector4[], Vector4[], int>? Cut { get; set; }
    /// <summary>The room closed: others that cut the city must do it again.</summary>
    public Action? Closed { get; set; }
    /// <summary>No grass in this box of the world (x, y, half width, half depth); no size gives it back.</summary>
    public Action<double, double, double, double>? Bare { get; set; }

    public bool Inside => _set is not null;

    private RoomPlace? _preview;

    /// <summary>A room round the player without a mission step, for screenshots.</summary>
    public void Preview(string name, WorldPos player) =>
        _preview = _rooms.Rooms.TryGetValue(name, out var room) ? new RoomPlace(room, player.X - room.PlayerX, player.Y - room.PlayerZ) : null;

    /// <summary>Whether somebody there would walk or drive through the room.</summary>
    public bool Blocks(WorldPos at) => Inside && _place.Holds(at.X, at.Y, 3);

    /// <summary>One tick: opens or closes the room for the step of this player and shows its people.</summary>
    public void Tick(StoryRun? run, IReadOnlyList<StoryRun> mates, WorldPos player, bool onFoot, Func<double, double, double> ground, CharacterRenderer people)
    {
        var place = _preview ?? (onFoot ? _rooms.At(run, mates, player.X, player.Y) : null);
        if (place is not { } next) Close();
        else
        {
            if (_set is null || next.Room.Model != _place.Room.Model || next.X != _place.X || next.Y != _place.Y)
            {
                Close();
                _set = BakedSet.Of(next.Room.Model);
                if (_set is null) return;
                _floor = ground(next.X, next.Y) + 0.02;
                AddChild(_set);
                Bare?.Invoke(next.X, next.Y, next.Room.Width / 2, next.Room.Depth / 2);
            }
            _place = next;
            foreach (var (who, x, z, face) in _place.Room.People.Select(p => (p.Who, p.X, p.Z, p.Face)))
            {
                var seed = StoryStage.Seed("speaker." + who);
                var id = People + seed;
                people.Set(id, new WorldPos(_place.X + x, _place.Y + z, _floor), face, 0, seed, action: CharacterAction.Move);
                if (CharacterRenderer.FigureOf(who) is { } cast) people.Portray(id, cast);
            }
        }
    }

    public void Draw(double originX, double originY)
    {
        if (_set is null) return;
        _set.Position = new Vector3((float)(_place.X - originX), (float)_floor, (float)(_place.Y - originY));
        var room = _place.Room;
        _cutA[0] = new Vector4(_set.Position.X, _set.Position.Z, 1, 0);
        _cutB[0] = new Vector4((float)room.Width / 2, (float)room.Depth / 2, (float)(_floor + room.Height + 0.3), (float)_floor - 2);
        // every frame: the halls set their own cuts over this one
        Cut?.Invoke(_cutA, _cutB, 1);
    }

    /// <summary>Behind the shoulder, never through a wall.</summary>
    public bool Camera(Camera3D camera, WorldPos player, double yaw, double originX, double originY)
    {
        if (_set is null) return false;
        var (fx, fz) = (Math.Sin(yaw), Math.Cos(yaw));
        var halfW = _place.Room.Width / 2 - Wall;
        var halfD = _place.Room.Depth / 2 - Wall;
        var x = Math.Clamp(player.X - fx * CameraBack - fz * 0.7, _place.X - halfW, _place.X + halfW);
        var y = Math.Clamp(player.Y - fz * CameraBack + fx * 0.7, _place.Y - halfD, _place.Y + halfD);
        camera.Fov = 62;
        var (px, pz) = ((float)(player.X - _place.X), (float)(player.Y - _place.Y));
        var seen = Clear(new Vector3(px, Head, pz), new Vector3((float)(x - _place.X), (float)CameraHigh, (float)(y - _place.Y)), (float)_place.Room.Height);
        camera.Position = _set.Position + seen;
        camera.LookAt(new Vector3((float)(player.X + fx * 2 - originX), (float)(_floor + 1.25), (float)(player.Y + fz * 2 - originY)));
        return true;
    }

    private const float Head = 1.55f, Chest = 0.9f, Clearance = 0.25f, Nearest = 0.6f;
    private Vector3[]? _faces;

    // the camera must not end up inside a server rack or a cupboard: first over it, else closer to the player
    private Vector3 Clear(Vector3 head, Vector3 wanted, float height)
    {
        _faces ??= [.. Meshes(_set!).SelectMany(m => m.Mesh.GetFaces())];
        if (Reach(head, wanted) >= 1) return wanted;
        var over = wanted with { Y = Math.Max(wanted.Y, height - Clearance) };
        if (Reach(head, over) >= 1 && Reach(head with { Y = Chest }, over) >= 1) return over;
        var line = wanted - head;
        var length = line.Length();
        return head + line * Math.Clamp(Reach(head, wanted) - Clearance / length, Math.Min(1, Nearest / length), 1);
    }

    // the share of the line that is free of the room's furniture
    private float Reach(Vector3 from, Vector3 to)
    {
        var best = 1f;
        var length = from.DistanceTo(to);
        for (var i = 0; i + 2 < _faces!.Length; i += 3)
            if (Geometry3D.SegmentIntersectsTriangle(from, to, _faces[i], _faces[i + 1], _faces[i + 2]) is { VariantType: Variant.Type.Vector3 } hit)
                best = Math.Min(best, from.DistanceTo(hit.AsVector3()) / length);
        return best;
    }

    private static IEnumerable<MeshInstance3D> Meshes(Node node) =>
        node.GetChildren().SelectMany(child => child is MeshInstance3D mesh ? Meshes(child).Prepend(mesh) : Meshes(child));

    private void Close()
    {
        if (_set is null) return;
        _set.QueueFree();
        _set = null;
        _faces = null;
        Cut?.Invoke(_cutA, _cutB, 0);
        Bare?.Invoke(0, 0, 0, 0);
        Closed?.Invoke();
    }
}
