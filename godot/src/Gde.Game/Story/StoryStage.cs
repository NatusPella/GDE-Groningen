using Gde.Game.Ui;
using Gde.Core;
using Gde.Moves;
using Gde.Game.Characters;
using Gde.Game.VehicleModels;
using Gde.Story;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The people and things of one player's story: whoever is visited, Tammo or Tessa walking along, props at the
/// spots, the vehicle being chased and the column. Presentation only; what stands where comes from
/// <see cref="StoryWorld.Cast"/>. People and vehicles go through the shared renderers every tick.
/// </summary>
public partial class StoryStage : Node3D
{
    private const long People = 9_000_000_000, Mounts = 9_100_000_000;
    private const double FollowBehind = 1.8, FollowSpeed = 6.5, Lost = 25, Spacing = 9;

    private static readonly string[] Women =
    [
        "tessa", "oma-trijntje", "tante-aaltje", "geesje", "willemien", "mem-terpstra", "femke", "hettie", "beppe", "anneke", "annemarie",
        "ypie-boekema", "dina", "noor", "roelfien", "ria-mollema", "wietske-doornbos", "jikke-mulderij", "hennie-zwiers", "aukje-dijkema",
        "mintje", "harmke", "annechien-lanting", "jantina", "gea", "stien", "lieke", "buurvrouw",
    ];

    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly StoryCast _cast = new();
    private readonly Dictionary<(double, double, int), WorldPos> _spots = [];
    private readonly List<(StoryPropKind Kind, Node3D Node)> _props = [];
    private readonly List<(double X, double Y)> _trail = [];
    private readonly Dictionary<bool, int> _leads = [];
    private HeistView? _heist;
    private double _cheerLeft;
    private CharacterAction _cheer;

    /// <summary>The companion and whoever is near answer with a gesture: at the end of a step, or to a choice.</summary>
    public void React(CharacterAction gesture, double seconds) => (_cheer, _cheerLeft) = (gesture, seconds);
    private double _mateX, _mateY, _mateHeading, _mateSpeed;
    private bool _placed, _mateTessa, _movingIn;
    // the way the player last walked: the companion keeps beside and a little behind that
    private double _aheadX, _aheadY;
    private Node3D? _boxes;

    /// <summary>The move into the flat is on: the inventory waits beside the door.</summary>
    public bool MovingIn => _movingIn;

    public StoryStage() => throw new NotSupportedException();

    private readonly Func<string, string> _text = null!;

    public StoryStage(GameSession session, PlayerId me, Func<string, string> text) => (_session, _me, _text) = (session, me, text);

    /// <summary>The spot just ahead on the way to a near goal; null: the companion follows.</summary>
    public Func<WorldPos, (double X, double Y)?>? Lead { get; set; }

    private bool Tessa => _session.Story.IsTessa(_me);

    /// <summary>In the room of a step: the room has its own people.</summary>
    public bool Indoors { get; set; }

    /// <summary>Where the own companion walks; null while they are not beside the player.</summary>
    public WorldPos? Mate => _placed ? new WorldPos(_mateX, _mateY, _session.World.Terrain!.TerrainHeight(_mateX, _mateY)) : null;

    /// <summary>The name of the companion, for what is said about them.</summary>
    public TextKey CompanionName => new(Tessa ? "speaker.tammo" : "speaker.tessa");

    /// <summary>The look of the player: Tammo, or Tessa after switching.</summary>
    public int LeadSeed => Seed(Tessa ? "speaker.tessa" : "speaker.tammo");

    /// <summary>
    /// Call between Begin and Draw of the renderers, <paramref name="seconds"/> after the last call.
    /// <paramref name="riding"/>: the player is in something.
    /// </summary>
    public void Tick(CharacterRenderer people, VehicleFleet fleet, WorldPos focus, bool riding, double seconds)
    {
        _session.StoryWorld.Cast(_me, _session.StoryContent, _cast);
        _cheerLeft = Math.Max(0, _cheerLeft - seconds);
        foreach (var figure in _cast.Figures)
        {
            var at = Stand(figure.X, figure.Y, figure.Place);
            if (Indoors || at.DistanceTo(focus) > 200) continue;
            var near = at.DistanceTo(focus) < 9;
            var heading = Math.Atan2(focus.Y - at.Y, focus.X - at.X);
            people.Set(People + Seed(figure.Speaker), at, heading, 0, Seed(figure.Speaker), action: near && _cheerLeft > 0 ? _cheer : near ? CharacterAction.Talk : Enum.TryParse<CharacterAction>(figure.Action, out var pose) ? pose : CharacterAction.Move);
            if (CharacterRenderer.FigureOf(figure.Speaker[(figure.Speaker.LastIndexOf('.') + 1)..]) is { } cast) people.Portray(People + Seed(figure.Speaker), cast);
        }
        foreach (var mount in _cast.Mounts)
        {
            var at = Ground(mount.X, mount.Y);
            var bike = mount.Model.EndsWith("fiets", StringComparison.Ordinal);
            // whoever rides along on a bicycle of the story is the companion
            fleet.Set(Mounts + mount.Index, mount.Model, at, mount.Heading, Paint(mount.Model), mount.Speed, rider: bike,
                who: new RiderWho(Seed(Tessa ? "speaker.tammo" : "speaker.tessa")));
        }
        (_heist ??= Heist()).Tick(people);
        // until they are carried in
        _movingIn = _session.Story.ActivityOf(_me) is { Step.Id: "h1x-flat", Stage: 0 };
        Companion(people, fleet, focus, riding, seconds);
        Column(fleet, focus, riding);
    }

    private Node3D? _banner;

    // a red rimmed cloth behind the plane, with the slogan on both sides
    private void Banner(double originX, double originY)
    {
        var plane = _cast.Banner is { } id ? _session.Vehicles.Find(id) : null;
        if (plane is null)
        {
            if (_banner is not null) _banner.Visible = false;
            return;
        }
        if (_banner is null)
        {
            AddChild(_banner = new Node3D());
            _banner.AddChild(new MeshInstance3D
            {
                Mesh = new BoxMesh { Size = new Vector3(16, 3, 0.05f) },
                MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.96f, 0.94f, 0.88f) },
            });
            foreach (var side in new[] { 1f, -1f })
                _banner.AddChild(new WorldSign
                {
                    Text = _text("story.world.banner"), FontSize = 96, PixelSize = 0.012f, DoubleSided = false, Modulate = new Color(0.78f, 0.15f, 0.12f),
                    Position = new Vector3(0, 0, side * 0.05f), Rotation = new Vector3(0, side > 0 ? 0 : Mathf.Pi, 0),
                });
        }
        _banner.Visible = true;
        var (x, y) = (plane.X - Math.Cos(plane.Heading) * 13, plane.Y - Math.Sin(plane.Heading) * 13);
        // never under the ground after landing
        var height = Math.Max(plane.Z - 1.5, _session.World.Terrain!.TerrainHeight(x, y) + 1.6);
        _banner.Position = new Vector3((float)(x - originX), (float)height, (float)(y - originY));
        _banner.Rotation = new Vector3(0, -(float)plane.Heading, 0);
    }

    private HeistView Heist()
    {
        var view = new HeistView(_session, _me);
        AddChild(view);
        return view;
    }

    private Color Paint(string model) => Models.DefaultPaint(_session.VehicleCatalog[model]);

    private WorldPos Ground(double x, double y) => new(x, y, _session.World.Terrain!.TerrainHeight(x, y));

    // the spot the story names, or the nearest place beside it where somebody can stand
    private WorldPos Stand(double x, double y, int place)
    {
        if (_spots.TryGetValue((x, y, place), out var known)) return known;
        var terrain = _session.World.Terrain!;
        var (bx, by) = (x + place * 1.4, y + place * 0.6);
        for (var r = 0.0; r < 40; r += 1.5)
        for (var a = 0.0; a < 6.28; a += r == 0 ? 7 : 1.5 / r)
        {
            var (px, py) = (bx + Math.Cos(a) * r, by + Math.Sin(a) * r);
            if (terrain.CanStand(px, py, terrain.GroundHeight(px, py))) return _spots[(x, y, place)] = new WorldPos(px, py, terrain.GroundHeight(px, py));
        }
        return _spots[(x, y, place)] = Ground(x, y);
    }

    // follows the footsteps of the player, so it walks around the walls the player walked around
    private void Companion(CharacterRenderer people, VehicleFleet fleet, WorldPos focus, bool riding, double seconds)
    {
        var terrain = _session.World.Terrain!;
        // nobody walks on water: while the player swims the companion is out of the picture, and back beside them ashore
        if (RidesAlong(people, riding)) return;
        _mateSat = null;
        if (riding || terrain.IsDeepWater(focus.X, focus.Y) && !terrain.CanStand(focus.X, focus.Y, focus.Height))
        {
            _placed = false;
            return;
        }
        if (!_placed || _mateTessa != Tessa || focus.DistanceTo(new WorldPos(_mateX, _mateY)) > Lost)
        {
            var other = _mateTessa != Tessa && _placed;
            var spot = other ? new WorldPos(_mateX, _mateY) : Stand(focus.X + 1.3, focus.Y, 0);
            (_mateX, _mateY, _placed, _mateTessa) = (spot.X, spot.Y, true, Tessa);
            (_aheadX, _aheadY) = (0, 0);
            _trail.Clear();
        }
        if (_trail.Count == 0 || focus.DistanceTo(new WorldPos(_trail[^1].X, _trail[^1].Y)) > 0.6)
        {
            if (_trail.Count > 0)
            {
                double ax = focus.X - _trail[^1].X, ay = focus.Y - _trail[^1].Y, a = Math.Sqrt(ax * ax + ay * ay);
                (_aheadX, _aheadY) = (ax / a, ay / a);
            }
            _trail.Add((focus.X, focus.Y));
        }
        if (_trail.Count > 80) _trail.RemoveAt(0);
        var step = FollowSpeed * seconds;
        _mateSpeed = 0;
        if (Lead?.Invoke(focus) is { } ahead && terrain.CanStand(ahead.X, ahead.Y, terrain.GroundHeight(ahead.X, ahead.Y, focus.Height)))
        {
            _trail.Clear();
            double dx = ahead.X - _mateX, dy = ahead.Y - _mateY, d = Math.Sqrt(dx * dx + dy * dy);
            if (d > 0.4)
            {
                var move = Math.Min(step, d);
                (_mateX, _mateY, _mateHeading) = (_mateX + dx / d * move, _mateY + dy / d * move, Math.Atan2(dy, dx));
                _mateSpeed = d > 3 ? FollowSpeed : 2.4;
            }
            // there: look round for whoever comes behind
            else _mateHeading = Math.Atan2(focus.Y - _mateY, focus.X - _mateX);
        }
        else if (Beside(focus, step)) { }
        else if (focus.DistanceTo(new WorldPos(_mateX, _mateY)) > FollowBehind && _trail.Count > 0)
        {
            var (tx, ty) = _trail[0];
            double dx = tx - _mateX, dy = ty - _mateY, d = Math.Sqrt(dx * dx + dy * dy);
            if (d <= step) _trail.RemoveAt(0);
            if (d > 1e-3)
            {
                var move = Math.Min(step, d);
                (_mateX, _mateY) = (_mateX + dx / d * move, _mateY + dy / d * move);
                _mateHeading = Math.Atan2(dy, dx);
                _mateSpeed = focus.DistanceTo(new WorldPos(_mateX, _mateY)) > 5 ? FollowSpeed : 2.4;
            }
        }
        Span<Solid> solids = stackalloc Solid[32];
        OnFoot.PushOut(ref _mateX, ref _mateY, terrain.GroundHeight(_mateX, _mateY, focus.Height), solids[..fleet.CopySolids(solids, _mateX, _mateY, 8)]);
        var seed = Seed(Tessa ? "speaker.tammo" : "speaker.tessa");
        // standing still the companion turns to the player for a gesture
        var reacting = _cheerLeft > 0 && _mateSpeed == 0;
        if (reacting) _mateHeading = Math.Atan2(focus.Y - _mateY, focus.X - _mateX);
        people.Set(People - 1, new WorldPos(_mateX, _mateY, _session.World.Terrain!.GroundHeight(_mateX, _mateY, focus.Height)),
            _mateHeading, _mateSpeed, seed, action: reacting ? _cheer : CharacterAction.Move);
    }

    private const double SideBy = 0.95, SideBack = 0.55, BesideFrom = 3.5;

    // walks up to the spot at the player's right shoulder while it is near and free; else it follows the footsteps
    private bool Beside(WorldPos focus, double step)
    {
        if (_aheadX == 0 && _aheadY == 0 || focus.DistanceTo(new WorldPos(_mateX, _mateY)) > BesideFrom) return false;
        var terrain = _session.World.Terrain!;
        var (x, y) = (focus.X - _aheadX * SideBack + _aheadY * SideBy, focus.Y - _aheadY * SideBack - _aheadX * SideBy);
        if (!terrain.CanStand(x, y, terrain.GroundHeight(x, y, focus.Height))) return false;
        double dx = x - _mateX, dy = y - _mateY, d = Math.Sqrt(dx * dx + dy * dy);
        // near enough stands still, facing the same way
        if (d < 0.2) _mateHeading = Math.Atan2(_aheadY, _aheadX);
        else
        {
            var move = Math.Min(step, d);
            (_mateX, _mateY) = (_mateX + dx / d * move, _mateY + dy / d * move);
            _mateHeading = Math.Atan2(dy, dx);
            _mateSpeed = d > 1.5 ? FollowSpeed : 2.4;
        }
        _trail.Clear();
        _trail.Add((focus.X, focus.Y));
        return true;
    }

    /// <summary>What the player sits in and on which seat, or null.</summary>
    public Func<(BoardVehicle Vehicle, int Seat)?> SeatOf { get; init; } = () => null;

    public required VehicleDoorView Boarders { get; init; }
    public Func<VehicleSpec, Color> VehiclePaint { get; init; } = Models.DefaultPaint;
    public Func<(double X, double Y)> Origin { get; init; } = () => (0, 0);

    private const long MateBoarding = -2;
    private BoardVehicle? _mateIn;

    private BoardVehicle? _mateSat;
    private BoardVehicle _mateWas;
    private int _mateSeat, _mateSeed;

    /// <summary>The companion in their seat. Every frame: what is queued to be drawn sitting lasts one frame.</summary>
    public void Seated(CharacterRenderer people, float blend, double originX, double originY)
    {
        if (_mateSat is not { } car) return;
        var from = _mateWas.Position;
        var position = new WorldPos(from.X + (car.Position.X - from.X) * blend, from.Y + (car.Position.Y - from.Y) * blend,
            from.Height + (car.Position.Height - from.Height) * blend);
        var heading = _mateWas.Heading + Math.IEEERemainder(car.Heading - _mateWas.Heading, Math.Tau) * blend;
        var shown = car with { Position = position, Heading = heading };
        var place = Occupants.Places(shown.Spec)[_mateSeat];
        var at = shown.ToWorld((place.Along, place.Right));
        people.Ride(MateBoarding, shown.Spec.Id,
            new Vector3((float)(at.X - originX), (float)(at.Height + place.Hip - RideSeats.HipOf(RideSeats.Chair) * RideSeats.CabScale), (float)(at.Y - originY)),
            (float)shown.Heading, 0, new RiderWho(_mateSeed), RideSeats.Chair);
    }

    // the companion walks to the door at the other side, gets in and sits there, and gets out there again
    private bool RidesAlong(CharacterRenderer people, bool riding)
    {
        var now = Time.GetTicksMsec() / 1000.0;
        var seed = Seed(Tessa ? "speaker.tammo" : "speaker.tessa");
        var mine = riding && _placed | _mateIn is not null ? SeatOf() : null;
        // beside the driver; a saddle, a column of their own or a vehicle for one leaves no room
        (BoardVehicle Vehicle, int Seat)? seat = mine is { Seat: 0 } m && _cast.Mounts.Count == 0 && _cast.Convoy.Length == 0
            && Occupants.Places(m.Vehicle.Spec) is { Length: > 1 } places && !places[1].Astride ? (m.Vehicle, 1) : null;
        if (seat is null && _mateIn is { } left)
        {
            // out: on their own side, or the driver's when a wall is in the way
            var spot = left.ToWorld(Boarding.Door(left.Spec, 1).Approach);
            var terrain = _session.World.Terrain!;
            if (!terrain.CanStand(spot.X, spot.Y, terrain.GroundHeight(spot.X, spot.Y, spot.Height))) spot = left.ToWorld(Boarding.Door(left.Spec, 0).Approach);
            (_mateX, _mateY, _placed, _mateTessa) = (spot.X, spot.Y, true, Tessa);
            _trail.Clear();
        }
        _mateIn = seat?.Vehicle;
        if (_placed || seat is not null)
            Boarders.Watch.Observe(MateBoarding, seat?.Vehicle, seat?.Seat ?? 1,
                new WorldPos(_mateX, _mateY, _session.World.Terrain!.GroundHeight(_mateX, _mateY)), now);
        var (originX, originY) = Origin();
        if (Boarders.Watch.TryPose(MateBoarding, now, out var pose))
        {
            var (action, speed) = VehicleDoorView.ActionOf(pose);
            people.Set(People - 1, pose.At, pose.Heading, speed, seed, action: action);
            people.Limbs(People - 1, pose.Body);
            Boarders.Draw(MateBoarding, pose, VehiclePaint(pose.Vehicle.Spec), originX, originY);
            _mateSat = null;
            return true;
        }
        Boarders.Draw(MateBoarding, null, default, originX, originY);
        if (seat is not { } sat)
        {
            _mateSat = null;
            return false;
        }
        // drawn every frame by Seated, between where the car was the tick before and where it is now
        _mateWas = _mateSat is { } before && before.Id == sat.Vehicle.Id ? before : sat.Vehicle;
        (_mateSat, _mateSeat, _mateSeed) = (sat.Vehicle, sat.Seat, seed);
        return true;
    }

    private readonly List<(double X, double Y)> _road = [];

    // vehicles that drive where the player drove, one behind the other
    private void Column(VehicleFleet fleet, WorldPos focus, bool riding)
    {
        if (_cast.Convoy.Length == 0)
        {
            _road.Clear();
            return;
        }
        if (riding && (_road.Count == 0 || focus.DistanceTo(new WorldPos(_road[^1].X, _road[^1].Y)) > 1.5)) _road.Add((focus.X, focus.Y));
        if (_road.Count > 200) _road.RemoveAt(0);
        var behind = 0.0;
        var next = 0;
        for (var i = _road.Count - 1; i > 0 && next < _cast.Convoy.Length; i--)
        {
            double dx = _road[i].X - _road[i - 1].X, dy = _road[i].Y - _road[i - 1].Y;
            behind += Math.Sqrt(dx * dx + dy * dy);
            if (behind < Spacing * (next + 1)) continue;
            var model = _cast.Convoy[next];
            fleet.Set(Mounts + 10 + next, model, Ground(_road[i - 1].X, _road[i - 1].Y), Math.Atan2(dy, dx), Paint(model), 8,
                rider: model.EndsWith("fiets", StringComparison.Ordinal), who: new RiderWho(Seed(Tessa ? "speaker.tammo" : "speaker.tessa") + next));
            next++;
        }
    }

    // the whole inventory waits at the portiek while the move is on: beside the door, against the wall
    private void Boxes(double originX, double originY)
    {
        if (!_movingIn)
        {
            if (_boxes is not null) _boxes.Visible = false;
            return;
        }
        if (_boxes is null) AddChild(_boxes = StoryProps.Belongings());
        var (x, y) = (HomeStart.LobbyX + HomeStart.LobbyNy * 2.6 + HomeStart.LobbyNx * 0.75, HomeStart.LobbyY - HomeStart.LobbyNx * 2.6 + HomeStart.LobbyNy * 0.75);
        _boxes.Visible = true;
        _boxes.Position = new Vector3((float)(x - originX), (float)_session.World.Terrain!.TerrainHeight(x, y), (float)(y - originY));
        // its x along the wall
        _boxes.Rotation = new Vector3(0, -(float)Math.Atan2(HomeStart.LobbyNx, -HomeStart.LobbyNy), 0);
    }

    // a seed whose look is a woman or a man, the same for one name on every screen (CharacterLook.From picks the rig by its hash)
    internal static int Seed(string speaker) => Seed(speaker, Woman(speaker));

    /// <summary>Whether this speaker ("speaker.x" or "x") is drawn as a woman.</summary>
    internal static bool Woman(string speaker)
    {
        var name = speaker[(speaker.IndexOf('.') + 1)..];
        return Array.IndexOf(Women, name) >= 0 || name.StartsWith("mevrouw-", StringComparison.Ordinal);
    }

    /// <summary>The seed of a named person: a look that is a woman or a man, the same on every screen.</summary>
    internal static int Seed(string speaker, bool woman) => Gde.Cutscenes.FilmHeads.Seed(speaker, woman);

    private Node3D Add(StoryPropKind kind)
    {
        var node = StoryProps.Build(kind);
        AddChild(node);
        return node;
    }

    /// <summary>Once per frame: the props at their spots.</summary>
    public void Draw(double originX, double originY)
    {
        _heist?.Draw(originX, originY);
        Banner(originX, originY);
        Boxes(originX, originY);
        for (var i = 0; i < _cast.Props.Count; i++)
        {
            var prop = _cast.Props[i];
            if (i == _props.Count) _props.Add((prop.Kind, Add(prop.Kind)));
            else if (_props[i].Kind != prop.Kind)
            {
                _props[i].Node.QueueFree();
                _props[i] = (prop.Kind, Add(prop.Kind));
            }
            var node = _props[i].Node;
            node.Visible = true;
            var height = _session.World.Terrain!.TerrainHeight(prop.X, prop.Y);
            node.Position = new Vector3((float)(prop.X - originX), (float)height + prop.Level * 2.5f + (prop.Lift > 0 ? (float)prop.Lift - 40 : 0), (float)(prop.Y - originY));
        }
        for (var i = _cast.Props.Count; i < _props.Count; i++) _props[i].Node.Visible = false;
    }
}
