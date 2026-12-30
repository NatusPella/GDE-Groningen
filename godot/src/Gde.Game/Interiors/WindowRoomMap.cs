using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>
/// Tells the facade shader what is behind the windows round the player (ADR 0122): a small grid from the same kind,
/// colours and clock as the rooms one walks into. Drawn again after some metres or a quarter of an hour; the grid is
/// filled on a worker.
/// </summary>
public sealed partial class WindowRoomMap(GameSession session, Func<Core.WorldPos> focus) : Node
{
    private const double Step = 48, Reach = WindowRoomGrid.Size * 0.75, Every = 0.5;

    /// <summary>Puts the grid on the facades: the picture and the world position of its first texel.</summary>
    public Action<Texture2D, Vector2>? Show { get; set; }

    private readonly List<long> _near = [];
    private readonly Dictionary<long, double> _ground = [];
    private byte[] _data = [];
    private Task? _filling;
    private ImageTexture? _texture;
    private Image? _image;
    private (double X, double Y) _corner;
    private (int Quarter, int Count) _drawn = (-1, -1);
    private (double X, double Y) _centre = (double.NaN, 0);
    private double _wait;

    public override void _Process(double delta)
    {
        if (_filling is not null)
        {
            if (!_filling.IsCompleted) return;
            _filling.GetAwaiter().GetResult();
            _filling = null;
            Upload();
        }
        if ((_wait -= delta) > 0) return;
        _wait = Every;
        var at = focus();
        // the doors stand on ground that may still be read after a jump
        if (session.World.Terrain is { } terrain && !(terrain.Ready(at.X - Reach, at.Y - Reach) & terrain.Ready(at.X + Reach, at.Y + Reach))) return;
        var surroundings = session.InteriorSurroundings;
        var hour = surroundings.Hour;
        var state = ((int)Math.Floor(hour * 4), surroundings.Buildings.All.Count);
        var moved = double.IsNaN(_centre.X) || Math.Abs(at.X - _centre.X) > Step || Math.Abs(at.Y - _centre.Y) > Step;
        if (!moved && state == _drawn) return;
        (_centre, _drawn) = ((at.X, at.Y), state);
        // on whole steps, so that the texels do not creep over the walls
        _corner = (Math.Floor(at.X / 16) * 16 - WindowRoomGrid.Size / 2, Math.Floor(at.Y / 16) * 16 - WindowRoomGrid.Size / 2);
        var list = Gather(at, hour);
        if (_data.Length == 0) _data = new byte[WindowRoomGrid.Bytes];
        var (data, x, y) = (_data, _corner.X, _corner.Y);
        _filling = Task.Run(() => WindowRoomGrid.Fill(data, x, y, list));
    }

    private List<WindowBuilding> Gather(Core.WorldPos at, double hour)
    {
        var buildings = session.InteriorSurroundings.Buildings;
        buildings.Around(at.X, at.Y, Reach, _near);
        var list = new List<WindowBuilding>(_near.Count);
        foreach (var id in _near)
        {
            if (buildings.WindowsOf(id) is not var (front, look) || buildings.Info(id) is not { } info) continue;
            var door = front.Frame.Door;
            if (!_ground.TryGetValue(id, out var ground)) _ground[id] = ground = session.World.GroundHeight(door.X, door.Y);
            var open = session.OpenAt(front.Kind, front.Variant, door.X, door.Y);
            var light = WindowRooms.Light(front.Kind, front.Variant, front.Seed, hour, open, session.Interiors.Rules);
            list.Add(new WindowBuilding(info.Ring, ground, look with { Light = light }));
        }
        return list;
    }

    private void Upload()
    {
        const int height = WindowRoomGrid.Size * WindowRoomGrid.Layers;
        if (_image is null)
        {
            _image = Image.CreateFromData(WindowRoomGrid.Size, height, false, Image.Format.Rgba8, _data);
            _texture = ImageTexture.CreateFromImage(_image);
        }
        else
        {
            _image.SetData(WindowRoomGrid.Size, height, false, Image.Format.Rgba8, _data);
            _texture!.Update(_image);
        }
        Show?.Invoke(_texture!, new Vector2((float)_corner.X, (float)_corner.Y));
    }
}
