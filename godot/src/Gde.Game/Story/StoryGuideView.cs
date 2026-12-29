using Gde.Core;
using Gde.Game.Ui;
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
    private MeshInstance3D _vehicle = null!;
    private readonly ColorRect _bar = new() { Color = new Color(0, 0, 0, 0.65f), Visible = false };
    private readonly ColorRect _zone = new() { Color = new Color(0.2f, 0.7f, 0.3f) };
    private readonly ColorRect _needle = new() { Color = Colors.White };
    private bool _active;
    private readonly List<MeshInstance3D> _movers = [];
    private readonly Label _status = new() { HorizontalAlignment = HorizontalAlignment.Center };

    /// <summary>How fast this player goes, in metres per second, for the rule that shows it.</summary>
    public double Speed { get; set; }

    public StoryGuideView() => throw new NotSupportedException();

    private readonly Func<string, string> _text = null!;

    public StoryGuideView(GameSession session, PlayerId me, Func<string, string> text) => (_session, _me, _text) = (session, me, text);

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
        // read over any ground, also when it turns red
        _status.AddThemeColorOverride("font_color", Colors.White);
        _status.AddThemeColorOverride("font_outline_color", Colors.Black);
        _status.AddThemeConstantOverride("outline_size", 8);
        _status.AddThemeFontSizeOverride("font_size", 22);
        layer.AddChild(_status);
        _status.AnchorLeft = _status.AnchorRight = 0.5f;
        _status.AnchorTop = _status.AnchorBottom = 1;
        (_status.OffsetLeft, _status.OffsetRight, _status.OffsetTop, _status.OffsetBottom) = (-200, 200, -210, -180);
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

    /// <summary>What the running stage asks right now, for the maps; null when it asks nothing.</summary>
    public StoryGuide? Guide => _active ? _guide : null;

    private const double LimoNear = 12, LimoFar = 80;
    private WorldPos _player;

    public void Update(WorldPos player, double originX, double originY)
    {
        _player = player;
        _active = _session.StoryWorld.Describe(_me, _session.StoryWorld.Now(_session.Simulation.TickCount), _guide, player);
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


        ShowMovers(originX, originY);

        var vehicle = _active && _guide.Vehicle is { } id ? _session.Vehicles.Find(id) : null;
        var chased = _active ? _guide.Target : null;
        _vehicle.Visible = chased is not null || vehicle is not null && vehicle.SeatOf(_me) < 0;
        if (chased is { } target) Place(_vehicle, target.X, target.Y, 4 + (float)_guide.TargetHeight, originX, originY);
        else if (vehicle is not null) Place(_vehicle, vehicle.X, vehicle.Y, 4, originX, originY);

        _bar.Visible = _active && _guide.Meter is not null && At(player);
        if (!_bar.Visible) return;
        var size = _bar.Size;
        _zone.Position = new Vector2((float)_guide.ZoneFrom * size.X, 0);
        _zone.Size = new Vector2((float)(_guide.ZoneTo - _guide.ZoneFrom) * size.X, size.Y);
        _needle.Position = new Vector2((float)_guide.Meter!.Value * (size.X - 5), 0);
        _needle.Size = new Vector2(5, size.Y);
    }

    // followers, the column, rivals, shells, guards and crowds: plain shapes until they have models
    private void ShowMovers(double originX, double originY)
    {
        var count = _active ? _guide.Movers.Count : 0;
        while (_movers.Count < count)
        {
            var node = Solid(new BoxMesh { Size = Vector3.One }, Colors.White);
            AddChild(node);
            _movers.Add(node);
        }
        for (var i = 0; i < _movers.Count; i++)
        {
            _movers[i].Visible = i < count;
            if (i < _cars.Count) _cars[i].Visible = false;
            if (i >= count) continue;
            var m = _guide.Movers[i];
            // whoever chases or drives away is a real car, the stretched limousine, and not a block (chaserlook.js)
            if (m.Kind is MoverKind.Pursuer or MoverKind.Limo)
            {
                _movers[i].Visible = false;
                Car(i, m, originX, originY);
                continue;
            }
            var (size, colour) = Look(m.Kind);
            var material = (StandardMaterial3D)_movers[i].MaterialOverride;
            material.AlbedoColor = colour;
            material.Transparency = colour.A < 1 ? BaseMaterial3D.TransparencyEnum.Alpha : BaseMaterial3D.TransparencyEnum.Disabled;
            // a beam and a guard's eye reach away from where they stand
            var reach = m.Kind is MoverKind.Light or MoverKind.Watcher ? size.X / 2 : 0;
            Place(_movers[i], m.X + Math.Cos(m.Angle) * reach, m.Y + Math.Sin(m.Angle) * reach, m.Kind == MoverKind.Swarm ? 3 : size.Y / 2, originX, originY);
            _movers[i].Scale = size;
            _movers[i].Rotation = new Vector3(0, m.Kind is MoverKind.Shell or MoverKind.Swarm ? 0 : -(float)m.Angle, 0);
        }

        for (var i = _movers.Count; i < _cars.Count; i++) _cars[i].Visible = false;

        // the rule of the stage as a widget, not a sentence (game/js/regelwidget.js): the load in stock and the speed against its limit
        var status = "";
        var rough = false;
        if (_active && _guide.Eggs is { } eggs)
        {
            status = string.Format(_text("story.rule.eggs"), Gde.Ui.HudText.BlockText((double)eggs.Whole / Math.Max(1, eggs.Total)), eggs.Whole, eggs.Total);
            if (_session.Story.CurrentStep(_me)?.Eggs is { RoughSpeed: > 0 and var limit })
            {
                rough = Math.Abs(Speed) > limit;
                status += "\n" + string.Format(_text("story.rule.speed"), Math.Round(Math.Abs(Speed) * 3.6), Math.Round(limit * 3.6));
            }
        }
        // how close whoever is on your tail is (game/js/hud_panel.js updateLimoMeter): the block fills as it closes in
        if (_active)
            foreach (var m in _guide.Movers)
            {
                if (m.Kind != MoverKind.Pursuer) continue;
                var gap = Math.Sqrt((m.X - _player.X) * (m.X - _player.X) + (m.Y - _player.Y) * (m.Y - _player.Y));
                rough |= gap < LimoNear;
                status += (status.Length > 0 ? "\n" : "")
                    + string.Format(_text("story.rule.limo"), Gde.Ui.HudText.BlockText(Math.Clamp(1 - gap / LimoFar, 0, 1)), (int)gap);
                break;
            }
        _status.Modulate = rough ? UiTheme.Alert : Colors.White;
        if (_active && _guide.Alert > 0) status += $"  ! {Gde.Ui.HudText.BlockText(_guide.Alert)}";
        if (_active && _guide.TargetHeight > 0) status += $"  ↑ {(int)_guide.TargetHeight} m";
        if (_active && _guide.Help is { } help) status += "\n" + _text(help);
        _status.Text = status;
    }

    private readonly List<MeshInstance3D> _cars = [];

    private void Car(int slot, Mover m, double originX, double originY)
    {
        while (_cars.Count <= slot)
        {
            var node = new MeshInstance3D { Mesh = Gde.Game.VehicleModels.Models.Mesh(_session.VehicleCatalog["trekkerlimo"]), Visible = false };
            Gde.Game.VehicleModels.Models.Apply(node, new Color("1b1c1f"));
            AddChild(node);
            _cars.Add(node);
        }
        var car = _cars[slot];
        car.Visible = true;
        Place(car, m.X, m.Y, 0, originX, originY);
        car.Rotation = new Vector3(0, (float)(Math.PI / 2 - m.Angle), 0);
    }

    private static (Vector3 Size, Color Colour) Look(MoverKind kind) => kind switch
    {
        MoverKind.Pursuer => (new(5, 1.6f, 2), new Color(0.1f, 0.1f, 0.1f)),
        MoverKind.Column => (new(5, 2, 2.2f), new Color(0.2f, 0.5f, 0.8f)),
        MoverKind.Rival => (new(1.8f, 1.7f, 0.5f), new Color(0.85f, 0.3f, 0.15f)),
        MoverKind.Fatbike => (new(1.8f, 1.5f, 0.6f), new Color(0.95f, 0.75f, 0.1f)),
        MoverKind.Shell => (new(0.5f, 0.5f, 0.5f), new Color(1, 0.4f, 0.2f)),
        MoverKind.Crowd => (new(3, 1.7f, 3), new Color(0.6f, 0.3f, 0.6f, 0.4f)),
        MoverKind.Limo => (new(7, 1.6f, 2.2f), new Color(0.15f, 0.45f, 0.2f)),
        MoverKind.Swarm => (new(4, 2.5f, 4), new Color(0.55f, 0.57f, 0.65f, 0.6f)),
        MoverKind.Light => (new(200, 0.2f, 20), new Color(1, 0.95f, 0.7f, 0.25f)),
        _ => (new(10, 0.1f, 3), new Color(1, 0.9f, 0.5f, 0.3f)),
    };

    private void Place(Node3D node, double x, double y, float lift, double originX, double originY) =>
        node.Position = new Vector3((float)(x - originX), (float)_session.World.Terrain!.TerrainHeight(x, y) + lift, (float)(y - originY));
}
