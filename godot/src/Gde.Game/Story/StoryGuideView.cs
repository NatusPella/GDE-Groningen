using Gde.Core;
using Gde.Story;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// What the running stage asks of one player: the spots, the thing being chased, the mission vehicle and the timing
/// meter. Shows what <see cref="StoryWorld.Describe"/> says and holds no state of its own.
/// </summary>
public partial class StoryGuideView : Node3D
{
    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly StoryGuide _guide = new();
    private readonly List<MeshInstance3D> _spots = [];
    private MeshInstance3D _target = null!, _vehicle = null!;
    private readonly ColorRect _bar = new() { Color = new Color(0, 0, 0, 0.65f), Visible = false };
    private readonly ColorRect _zone = new() { Color = new Color(0.2f, 0.7f, 0.3f) };
    private readonly ColorRect _needle = new() { Color = Colors.White };
    private bool _active;

    public StoryGuideView() => throw new NotSupportedException();

    public StoryGuideView(GameSession session, PlayerId me) => (_session, _me) = (session, me);

    public override void _Ready()
    {
        var layer = new CanvasLayer();
        AddChild(layer);
        layer.AddChild(_bar);
        _bar.AddChild(_zone);
        _bar.AddChild(_needle);
        _bar.AnchorLeft = _bar.AnchorRight = 0.5f;
        _bar.AnchorTop = _bar.AnchorBottom = 1;
        (_bar.OffsetLeft, _bar.OffsetRight, _bar.OffsetTop, _bar.OffsetBottom) = (-200, 200, -175, -153);
        AddChild(_target = Solid(new BoxMesh { Size = new Vector3(1.8f, 1.4f, 4) }, new Color(0.9f, 0.3f, 0.1f)));
        AddChild(_vehicle = Solid(new CylinderMesh { TopRadius = 0.7f, BottomRadius = 0, Height = 1.2f, RadialSegments = 8 }, new Color(1, 0.8f, 0.1f)));
    }

    private static MeshInstance3D Solid(Mesh mesh, Color colour) => new()
    {
        Mesh = mesh,
        MaterialOverride = new StandardMaterial3D { AlbedoColor = colour, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
        Visible = false,
    };

    /// <summary>True when the stage wants the act button pressed and the player stands on one of its spots.</summary>
    public bool At(WorldPos player)
    {
        if (!_active || !_guide.PressToAct) return false;
        foreach (var spot in _guide.Spots)
            if ((spot.X - player.X) * (spot.X - player.X) + (spot.Y - player.Y) * (spot.Y - player.Y) <= spot.Radius * spot.Radius) return true;
        return false;
    }

    public void Update(WorldPos player, double originX, double originY)
    {
        _active = _session.StoryWorld.Describe(_me, _session.Simulation.TickCount, _guide);
        var spots = _active ? _guide.Spots.Count : 0;
        while (_spots.Count < spots)
        {
            var spot = Solid(new TorusMesh { InnerRadius = 0.85f, OuterRadius = 1 }, new Color(1, 0.75f, 0.1f));
            AddChild(spot);
            _spots.Add(spot);
        }
        for (var i = 0; i < _spots.Count; i++)
        {
            _spots[i].Visible = i < spots;
            if (i >= spots) continue;
            var s = _guide.Spots[i];
            var radius = (float)Math.Max(0.8, s.Radius);
            Place(_spots[i], s.X, s.Y, 0.3f, originX, originY);
            _spots[i].Scale = new Vector3(radius, 1, radius);
        }

        _target.Visible = _active && _guide.Target is not null;
        if (_guide.Target is { } target && _target.Visible) Place(_target, target.X, target.Y, 0.8f, originX, originY);

        var vehicle = _active && _guide.Vehicle is { } id ? _session.Vehicles.Find(id) : null;
        _vehicle.Visible = vehicle is not null && vehicle.SeatOf(_me) < 0;
        if (vehicle is not null) Place(_vehicle, vehicle.X, vehicle.Y, 4, originX, originY);

        _bar.Visible = _active && _guide.Meter is not null && At(player);
        if (!_bar.Visible) return;
        var size = _bar.Size;
        _zone.Position = new Vector2((float)_guide.ZoneFrom * size.X, 0);
        _zone.Size = new Vector2((float)(_guide.ZoneTo - _guide.ZoneFrom) * size.X, size.Y);
        _needle.Position = new Vector2((float)_guide.Meter!.Value * (size.X - 5), 0);
        _needle.Size = new Vector2(5, size.Y);
    }

    private void Place(Node3D node, double x, double y, float lift, double originX, double originY) =>
        node.Position = new Vector3((float)(x - originX), (float)_session.World.Terrain!.TerrainHeight(x, y) + lift, (float)(y - originY));
}
