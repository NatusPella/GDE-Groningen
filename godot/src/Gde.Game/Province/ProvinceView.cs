using Gde.Business;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Ui;
using Gde.Parking;
using Gde.Province;
using Gde.Terrain;
using Gde.World;
using Godot;
using Surface = Gde.Vehicles.Surface;

namespace Gde.Game.Province;

/// <summary>
/// What the province shows round the local player: the towns with their props, shop boards and mood lines, the snack
/// wagons on their pitches, the matrix signs, the clubs of the village parks, the gates of the parking garages and the
/// animals of the grid. All of it follows from the data, the clock and the replicated game, so a guest sees the same.
/// </summary>
public sealed partial class ProvinceView : Node3D
{
    private const double SignReach = 900, ParkReach = 450, TownNear = 150, TownShow = 130, TownDrop = 180, BoardReach = 9,
        MoodFirst = 9, MoodEvery = 55, AnimalReach = 90, GarageReach = 400;
    private const long CrowdIds = 1L << 44;

    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly Func<TextKey, string> _texts = null!;
    private readonly Action<string> _say = null!;
    private readonly Node3D _towns = new(), _vans = new(), _signs = new(), _parks = new(), _garages = new();
    private readonly Dictionary<string, ArrayMesh> _meshes = [];

    // town
    private Gde.Province.Town? _town;
    private List<TownItem> _items = [];
    private readonly Dictionary<string, (double X, double Y, double Facing)> _spots = [];
    private readonly Dictionary<string, Node3D> _built = [];
    private readonly Dictionary<string, double> _spoken = [];
    private int _resolving;
    private double _moodIn, _scanIn, _time;
    private string _lastMood = "";
    private ulong _roll = 1;

    // vans, signs, parks
    private readonly List<VanSite> _sites = [], _picked = [];
    private readonly Dictionary<VanSite, Node3D> _wagons = [];
    private readonly List<MsiPortal> _portals = [];
    private readonly Dictionary<MsiPortal, (Node3D Node, MeshInstance3D[] Lanes, Node3D Upper, Node3D Lower)> _gantries = [];
    private readonly Dictionary<MsiDrip, Node3D> _drips = [];
    private readonly List<(double X, double Y)> _wrecks = [];
    private readonly HashSet<MsiPortal> _warning = [];
    /// <summary>Fills in where burnt out and where crawling vehicles are, on host and guest, for the matrix signs.</summary>
    public Action<List<(double X, double Y)>, List<(double X, double Y)>>? RoadState { get; set; }
    private readonly List<(double X, double Y)> _slow = [];
    /// <summary>The flashers stay on instead of blinking.</summary>
    public Func<bool>? Calm { get; set; }
    private readonly List<VillagePark> _near = [];
    private readonly Dictionary<long, Node3D> _fields = [];
    private readonly Dictionary<string, Node3D> _gates = [];
    private double _slowIn;

    // animals
    private readonly List<GridSighting> _animals = [];
    private MultiMesh[] _swarms = [];
    private double _animalsIn;

    private double _originX, _originY, _focusX, _focusY;

    public ProvinceView() => throw new NotSupportedException();

    public ProvinceView(GameSession session, PlayerId me, Func<TextKey, string> texts, Action<string> say) =>
        (_session, _me, _texts, _say) = (session, me, texts, say);

    private TerrainWorld Ground => _session.World.Terrain!;

    public override void _Ready()
    {
        foreach (var node in (ReadOnlySpan<Node3D>)[_towns, _vans, _signs, _parks, _garages]) AddChild(node);
        (Color Colour, int Shape)[] looks =
        [
            (new(0.15f, 0.2f, 0.18f), 0), (new(0.69f, 0.54f, 0.36f), 0), (new(0.56f, 0.45f, 0.35f), 0), (new(0.16f, 0.16f, 0.19f), 0),
            (new(0.91f, 0.9f, 0.86f), 1), (new(0.95f, 0.94f, 0.91f), 1), (new(0.91f, 0.72f, 0.24f), 2), (new(0.25f, 0.56f, 0.72f), 3), (new(0.17f, 0.15f, 0.19f), 4),
        ];
        _swarms = new MultiMesh[looks.Length];
        for (var i = 0; i < looks.Length; i++)
        {
            _swarms[i] = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = ProvinceMeshes.Animal(looks[i].Colour, looks[i].Shape), InstanceCount = 48, VisibleInstanceCount = 0 };
            AddChild(new MultiMeshInstance3D { Multimesh = _swarms[i], CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 300, 10000)) });
        }
    }

    private ArrayMesh Cached(string key, Func<ArrayMesh> make) => _meshes.TryGetValue(key, out var mesh) ? mesh : _meshes[key] = make();

    // a node at a place of the world; children are placed relative to it
    private Node3D Place(Node3D parent, double x, double y, double yaw)
    {
        var node = new Node3D { Rotation = new Vector3(0, (float)yaw, 0) };
        parent.AddChild(node);
        node.SetMeta("x", x);
        node.SetMeta("y", y);
        Move(node);
        return node;
    }

    private void Move(Node3D node)
    {
        double x = node.GetMeta("x").AsDouble(), y = node.GetMeta("y").AsDouble();
        var height = node.HasMeta("h") ? node.GetMeta("h").AsDouble() : Ground.TerrainHeight(x, y);
        node.SetMeta("h", height);
        node.Position = new Vector3((float)(x - _originX), (float)height, (float)(y - _originY));
    }

    private static Label3D Label(Node3D parent, string text, Vector3 at, int size, Color colour, bool turning = true)
    {
        var label = new WorldSign
        {
            Text = text, Position = at, FontSize = size, PixelSize = 0.008f, Font = UiTheme.RoadSign, Modulate = colour, OutlineSize = 10,
            Billboard = turning ? BaseMaterial3D.BillboardModeEnum.FixedY : BaseMaterial3D.BillboardModeEnum.Disabled,
        };
        parent.AddChild(label);
        return label;
    }

    public void Draw(double focusX, double focusY, double originX, double originY, double delta)
    {
        var moved = originX != _originX || originY != _originY;
        (_focusX, _focusY, _originX, _originY) = (focusX, focusY, originX, originY);
        _time += delta;
        if (moved)
            foreach (var parent in (ReadOnlySpan<Node3D>)[_towns, _vans, _signs, _parks, _garages])
                foreach (var child in parent.GetChildren())
                    Move((Node3D)child);
        if (!Ground.Ready(focusX, focusY)) return;
        UpdateTown(delta);
        if ((_slowIn -= delta) <= 0)
        {
            _slowIn = 0.5;
            UpdateVans();
            UpdateSigns();
            UpdateParks();
            UpdateGarages();
            UpdateDiscSigns();
        }
        Blink();
        UpdateAnimals(delta);
    }

    private double Roll() => new DeterministicRandom(_roll++).NextDouble();

    private void UpdateTown(double delta)
    {
        if (_session.Towns is not { } towns) return;
        var town = towns.At(_focusX, _focusY);
        if (town != _town)
        {
            foreach (var node in _built.Values) node.QueueFree();
            _built.Clear();
            _spots.Clear();
            (_town, _moodIn, _resolving) = (town, MoodFirst, 0);
            _items = town is null ? [] : TownProfiles.Plan(town);
        }
        if (town is null) return;
        if ((_moodIn -= delta) <= 0)
        {
            _moodIn = MoodEvery;
            _lastMood = TownProfiles.Mood(town, _session.Clock.Hour, Roll(), _lastMood);
            _say(_texts(new TextKey(_lastMood)));
        }
        // a few candidates per frame: a kerb search samples the ground many times
        for (var n = 0; n < 2 && _items.Count > 0; n++)
        {
            var item = _items[_resolving++ % _items.Count];
            if (_spots.ContainsKey(item.Id)) continue;
            Resolve(item);
        }
        if ((_scanIn -= delta) > 0) return;
        _scanIn = 0.5;
        foreach (var item in _items)
        {
            if (!_spots.TryGetValue(item.Id, out var spot)) continue;
            var d = Math.Sqrt(Math.Pow(spot.X - _focusX, 2) + Math.Pow(spot.Y - _focusY, 2));
            if (d < TownShow && !_built.ContainsKey(item.Id)) Build(item, spot);
            else if (d > TownDrop && _built.Remove(item.Id, out var old)) old.QueueFree();
            if (item.Shop is { } shop && d < BoardReach && _time - _spoken.GetValueOrDefault(item.Id, -1000) > 120)
            {
                _spoken[item.Id] = _time;
                _say(_texts(new TextKey(shop.Text)));
            }
        }
    }

    private void Resolve(TownItem item)
    {
        bool Road(double x, double y) => Ground.SurfaceAt(x, y) == Surface.Road;
        bool Free(double x, double y) => !Ground.IsWater(x, y) && Ground.CanStand(x, y, Ground.TerrainHeight(x, y));
        var gap = item.Shop is null ? TownProfiles.PropSpacing : TownProfiles.ShopSpacing;
        foreach (var (x, y) in item.Tries)
        {
            if (Math.Abs(x - _focusX) > TownNear || Math.Abs(y - _focusY) > TownNear || !Ground.Ready(x, y)) continue;
            if (!TownProfiles.Kerb(x, y, Road, Free, out var kx, out var ky, out var facing)) continue;
            if (item.WantsWater && !WaterNear(kx, ky)) continue;
            var taken = false;
            foreach (var s in _spots.Values) taken |= Math.Abs(s.X - kx) < gap && Math.Abs(s.Y - ky) < gap;
            if (taken) continue;
            _spots[item.Id] = (kx, ky, facing);
            return;
        }
    }

    private bool WaterNear(double x, double y)
    {
        for (var r = 8; r <= 40; r += 8)
            for (var i = 0; i < 12; i++)
                if (Ground.IsWater(x + Math.Cos(i * Math.PI / 6) * r, y + Math.Sin(i * Math.PI / 6) * r)) return true;
        return false;
    }

    private void Build(TownItem item, (double X, double Y, double Facing) spot)
    {
        // the front of a mesh is +Z; it looks at the road
        var node = Place(_towns, spot.X, spot.Y, Math.Atan2(Math.Cos(spot.Facing), Math.Sin(spot.Facing)));
        node.AddChild(new MeshInstance3D { Mesh = Cached(item.Kind, () => ProvinceMeshes.Prop(item.Kind)), VisibilityRangeEnd = 250 });
        if (item.Shop is { } shop)
            Label(node, _texts(new TextKey(shop.Text)).Split(':')[0], new Vector3(0, 2.35f, 0), 34, UiTheme.Paper);
        _built[item.Id] = node;
    }

    private void UpdateVans()
    {
        var wagons = _session.Business.Wagons;
        _sites.Clear();
        var spots = _session.BusinessCatalog.Wagon.Spots;
        void Add(string? id, VanOwner owner)
        {
            if (id is null || spots.FirstOrDefault(s => s.Id == id) is not { } def) return;
            var at = FuelStations.ToWorld(def.Lat, def.Lon);
            _sites.Add(new VanSite(id, owner, at.X, at.Y));
        }
        foreach (var player in _session.Simulation.Players)
        {
            if (!player.Connected || wagons.Of(player.Id) is not { } business) continue;
            Add(business.Own?.Spot, player.Id == _me ? VanOwner.Own : VanOwner.Employee);
            foreach (var wagon in business.FleetWagons) Add(wagon.Spot, VanOwner.Employee);
        }
        // the rival only shows once there is a snack business to compete with
        if (wagons.Of(_me)?.Own is not null)
            foreach (var id in SnackWagonSystem.RivalOpening)
                if (wagons.RivalHolds(_me, id)) Add(id, VanOwner.Rival);

        SnackVanPlan.Pick(_sites, _focusX, _focusY, _wagons.Keys, _picked);
        foreach (var old in _wagons.Keys.Where(k => !_picked.Contains(k)).ToArray())
        {
            _wagons[old].QueueFree();
            _wagons.Remove(old);
        }
        foreach (var site in _picked)
        {
            if (_wagons.ContainsKey(site) || !Ground.Ready(site.X, site.Y)) continue;
            var node = Place(_vans, site.X, site.Y, SnackVanPlan.Heading(site.Spot));
            var spec = _session.VehicleCatalog["fjordfrituur"];
            var paint = site.Owner switch { VanOwner.Own => new Color(0.16f, 0.36f, 0.62f), VanOwner.Rival => new Color(0.72f, 0.2f, 0.16f), _ => new Color(0.25f, 0.5f, 0.28f) };
            var body = new MeshInstance3D { Mesh = VehicleModels.Models.Mesh(spec) };
            VehicleModels.Models.Apply(body, paint);
            node.AddChild(body);
            Label(node, _texts(new TextKey(site.Owner == VanOwner.Rival ? "klein.van.rival" : "klein.van.own")), new Vector3(0, 3.3f, 0), 56, UiTheme.Paper);
            _wagons[site] = node;
        }
    }

    private void UpdateSigns()
    {
        if (_session.MatrixSigns is not { } signs) return;
        signs.Near(_focusX, _focusY, SignReach, _portals);
        foreach (var old in _gantries.Keys.Where(k => !_portals.Contains(k)).ToArray())
        {
            _gantries[old].Node.QueueFree();
            _gantries.Remove(old);
            _warning.Remove(old);
        }
        UpdateDrips(signs);
        _wrecks.Clear();
        _slow.Clear();
        RoadState?.Invoke(_wrecks, _slow);
        var wet = _session.Weather.In(Gde.Environment.Region.Stad).Wet;
        foreach (var portal in _portals)
        {
            if (!_gantries.TryGetValue(portal, out var gantry))
            {
                if (!Ground.Ready(portal.X, portal.Y)) continue;
                _gantries[portal] = gantry = Gantry(portal);
            }
            var incident = MsiNetwork.Incident(portal, _wrecks);
            var shown = MsiNetwork.Show(portal, wet, incident?.Distance, MsiNetwork.Jam(portal, _slow));
            var speed = shown.Kmh > 0 ? shown.Kmh.ToString(System.Globalization.CultureInfo.InvariantCulture) : MsiPicture.Blank;
            for (var i = 0; i < gantry.Lanes.Length; i++)
            {
                var image = MsiNetwork.LaneImage(i, incident);
                var picture = image switch { MsiLane.Cross => MsiPicture.Cross, MsiLane.Left => MsiPicture.Left, MsiLane.Right => MsiPicture.Right, _ => speed };
                gantry.Lanes[i].Mesh = Cached("msi:" + picture, () => ProvinceMeshes.Leds(picture));
            }
            if (shown.Reason is MsiReason.Incident or MsiReason.Jam) _warning.Add(portal);
            else
            {
                _warning.Remove(portal);
                gantry.Upper.Visible = gantry.Lower.Visible = false;
            }
        }
    }

    // every frame: the signs themselves are only redone a few times a second
    private void Blink()
    {
        if (_warning.Count == 0) return;
        var (upper, lower) = MsiNetwork.Flashers(Time.GetTicksMsec() / 1000.0, Calm?.Invoke() ?? false);
        foreach (var portal in _warning)
            if (_gantries.TryGetValue(portal, out var gantry)) (gantry.Upper.Visible, gantry.Lower.Visible) = (upper, lower);
    }

    // the text panels of the NDW table: a dark board on two legs, without the live text
    private void UpdateDrips(MsiNetwork signs)
    {
        foreach (var drip in signs.Drips)
        {
            var near = Math.Abs(drip.X - _focusX) < SignReach && Math.Abs(drip.Y - _focusY) < SignReach;
            if (_drips.TryGetValue(drip, out var node))
            {
                if (near) continue;
                node.QueueFree();
                _drips.Remove(drip);
            }
            else if (near && Ground.Ready(drip.X, drip.Y))
            {
                node = Place(_signs, drip.X, drip.Y, Math.Atan2(-drip.Ux, -drip.Uy));
                // the text panel: a dark LED board on two posts in the verge, or higher up on a gantry
                var high = drip.OverRoad ? 6.4f : 3.2f;
                var parts = new List<(Vector3, Vector3, Color)> { (new(0, high, 0), new(4.1f, 1.7f, 0.45f), MsiHousing) };
                foreach (var side in (ReadOnlySpan<float>)[-1.6f, 1.6f]) parts.Add((new(side, high / 2, 0), new(0.18f, high, 0.18f), MsiSteel));
                node.AddChild(new MeshInstance3D { Mesh = ProvinceMeshes.Box([.. parts]) });
                node.AddChild(new MeshInstance3D { Mesh = Cached("drip", ProvinceMeshes.DripLeds), Position = new Vector3(0, high, 0.235f) });
                _drips[drip] = node;
            }
        }
    }

    private static readonly Color MsiSteel = new(0.6f, 0.63f, 0.64f), MsiHousing = new(0.17f, 0.18f, 0.19f);

    // a gantry of game/js/roadsigns/msi3d.js: over the carriageway, a housing with an LED face per lane and four flashers
    private (Node3D, MeshInstance3D[], Node3D, Node3D) Gantry(MsiPortal portal)
    {
        const float panel = 1.3f;
        // in a road tunnel the signs hang from the roof, without steelwork
        var floor = Ground.TunnelFloor(portal.X, portal.Y, portal.Ux, portal.Uy);
        var high = floor is null ? 6.4f : 4.1f;
        // the same rule as for the exit gantries: the lanes of the road that is there, the legs beside it
        var fit = GantryFit.Fit(Ground.OnRoad, Ground.OnRoad, portal.X, portal.Y, portal.Ux, portal.Uy, portal.Lanes);
        var lanes = fit?.Lanes.Select(v => (float)v).ToArray() ?? Enumerable.Range(0, portal.Lanes).Select(i => (i - (portal.Lanes - 1) / 2f) * 3.5f).ToArray();
        float left = (float)(fit?.LeftLeg ?? lanes[0] - 3), right = (float)(fit?.RightLeg ?? lanes[^1] + 3);
        // the boards face the traffic coming from behind: +Z looks against the direction of travel, +X to its right
        var node = Place(_signs, portal.X, portal.Y, Math.Atan2(-portal.Ux, -portal.Uy));
        var parts = new List<(Vector3, Vector3, Color)>();
        var frame = GantryFrame.Members(left, right, 0, 0, high - 0.6f, high + 0.8f);
        if (floor is null) node.AddChild(new MeshInstance3D { Mesh = ProvinceMeshes.Bars(frame.Select(m => (new Vector3(m.S0, m.H0, -0.15f), new Vector3(m.S1, m.H1, -0.15f), m.Half, MsiSteel))) });
        if (floor is { } below) node.SetMeta("h", below);
        Move(node);
        var faces = new MeshInstance3D[portal.Lanes];
        for (var i = 0; i < portal.Lanes; i++)
        {
            parts.Add((new(lanes[i], high, 0.05f), new(panel + 0.16f, panel + 0.16f, 0.45f), MsiHousing));
            faces[i] = new MeshInstance3D { Mesh = Cached("msi:", () => ProvinceMeshes.Leds(MsiPicture.Blank)), Position = new Vector3(lanes[i], high, 0.285f) };
            node.AddChild(faces[i]);
        }
        node.AddChild(new MeshInstance3D { Mesh = ProvinceMeshes.Box([.. parts]) });
        Node3D Lamps(float height)
        {
            var group = new Node3D { Visible = false };
            foreach (var x in lanes)
            foreach (var side in (ReadOnlySpan<float>)[-panel / 2 - 0.05f, panel / 2 + 0.05f])
                group.AddChild(new MeshInstance3D { Mesh = Cached("flasher", ProvinceMeshes.Flasher), Position = new Vector3(x + side, height, 0.3f) });
            node.AddChild(group);
            return group;
        }
        return (node, faces, Lamps(high + panel / 2 + 0.05f), Lamps(high - panel / 2 - 0.05f));
    }

    private void UpdateParks()
    {
        if (_session.Parks is not { } parks) return;
        parks.Near(_focusX, _focusY, ParkReach, _near);
        foreach (var old in _fields.Keys.Where(id => _near.All(p => p.Id != id)).ToArray())
        {
            _fields[old].QueueFree();
            _fields.Remove(old);
        }
        foreach (var park in _near)
        {
            if (_fields.ContainsKey(park.Id) || !Ground.Ready(park.Ground.X, park.Ground.Y)) continue;
            var node = Place(_parks, park.Ground.X, park.Ground.Y, 0);
            Label(node, _texts(new TextKey(park.NameKey)), new Vector3(0, 6, 0), 110, UiTheme.Paper);
            _fields[park.Id] = node;
        }
    }

    /// <summary>The people along the line at a village park (the pitch itself is baked). Between Begin and Draw of the renderer.</summary>
    public void AddActors(CharacterRenderer people)
    {
        var hour = _session.Clock.Hour;
        if (hour is < 10 or >= 21) return;
        foreach (var park in _near)
        {
            var plot = park.Ground;
            if (Math.Abs(plot.X - _focusX) > 150 || Math.Abs(plot.Y - _focusY) > 150) continue;
            var (_, width) = plot.Size;
            double cos = Math.Cos(plot.Angle), sin = Math.Sin(plot.Angle);
            for (var i = 0; i < 6; i++)
            {
                double along = (i - 2.5) * 6, across = width / 2 + 2 + i % 2 * 0.7;
                double x = plot.X + cos * along - sin * across, y = plot.Y + sin * along + cos * across;
                if (Ground.IsWater(x, y)) continue;
                people.Set(CrowdIds + park.Id * 8L + i, new WorldPos(x, y, Ground.TerrainHeight(x, y)), Math.Atan2(-cos, sin), 0, (int)(park.Id % 100000) * 31 + i);
            }
        }
    }

    private readonly Dictionary<(double, double), Node3D> _discSigns = [];

    private void UpdateDiscSigns()
    {
        foreach (var at in _session.Parking.Map.DiscSigns)
        {
            var near = Math.Abs(at.X - _focusX) < 150 && Math.Abs(at.Y - _focusY) < 150;
            if (!near)
            {
                if (_discSigns.Remove(at, out var old)) old.QueueFree();
                continue;
            }
            if (_discSigns.ContainsKey(at) || !Ground.Ready(at.X, at.Y)) continue;
            var node = Place(_garages, at.X, at.Y, 0);
            node.AddChild(new MeshInstance3D { Mesh = Cached("discsign", ProvinceMeshes.DiscSign), VisibilityRangeEnd = 150 });
            Label(node, "P", new Vector3(0, 2.86f, 0.05f), 60, UiTheme.Paper, false);
            _discSigns[at] = node;
        }
    }

    private void UpdateGarages()
    {
        foreach (var site in ParkingSystem.Garages)
        {
            var near = Math.Abs(site.X - _focusX) < GarageReach && Math.Abs(site.Y - _focusY) < GarageReach;
            if (!near)
            {
                if (_gates.Remove(site.Id, out var old)) old.QueueFree();
                continue;
            }
            if (_gates.ContainsKey(site.Id) || !Ground.Ready(site.X, site.Y)) continue;
            // the gate building where it fits round the spot, or only the sign
            var free = GateSpot(site.X, site.Y, out var x, out var y);
            var node = Place(_garages, x, y, 0);
            node.AddChild(new MeshInstance3D { Mesh = Cached(free ? "garage" : "psign", free ? ProvinceMeshes.GarageGate : ProvinceMeshes.ParkingSign), VisibilityRangeEnd = 350 });
            Label(node, "P", free ? new Vector3(0, 5.1f, 3.99f) : new Vector3(0, 3.2f, 0.09f), 150, UiTheme.Paper, false);
            _gates[site.Id] = node;
        }
    }

    // a spot near the garage where the whole block stands clear of buildings and water
    private bool GateSpot(double siteX, double siteY, out double x, out double y)
    {
        for (var r = 0; r <= 12; r += 3)
        for (var i = 0; i < 12; i++)
        {
            (x, y) = (siteX + Math.Cos(i * Math.PI / 6) * r, siteY + Math.Sin(i * Math.PI / 6) * r);
            var free = true;
            for (var a = -5; a <= 5 && free; a += 5)
            for (var c = -4; c <= 4 && free; c += 4)
                free = !Ground.IsWater(x + a, y + c) && Ground.CanStand(x + a, y + c, Ground.TerrainHeight(x + a, y + c));
            if (free) return true;
        }
        // no room for the building: the sign at least outside the walls
        for (var r = 0; r <= 24; r += 2)
        for (var i = 0; i < 16; i++)
        {
            (x, y) = (siteX + Math.Cos(i * Math.PI / 8) * r, siteY + Math.Sin(i * Math.PI / 8) * r);
            if (!Ground.IsWater(x, y) && Ground.CanStand(x, y, Ground.TerrainHeight(x, y))) return false;
        }
        (x, y) = (siteX, siteY);
        return false;
    }

    private Habitat HabitatAt(double x, double y)
    {
        if (Ground.IsWater(x, y)) return Habitat.Water | Habitat.Ditch;
        if (Ground.SurfaceAt(x, y) == Surface.Grass) return Habitat.Meadow | Habitat.Verge | Habitat.Mound;
        return _town is not null || x * x + y * y < 7000d * 7000 ? Habitat.Village : Habitat.None;
    }

    private void UpdateAnimals(double delta)
    {
        if (_session.Animals is not { } grid) return;
        if ((_animalsIn -= delta) <= 0)
        {
            _animalsIn = 1;
            _animals.Clear();
            const double step = FaunaGrid.PlanSpacing;
            for (var i = Math.Floor((_focusX - AnimalReach) / step); i <= Math.Floor((_focusX + AnimalReach) / step); i++)
            for (var j = Math.Floor((_focusY - AnimalReach) / step); j <= Math.Floor((_focusY + AnimalReach) / step); j++)
            {
                double x = (i + 0.5) * step, y = (j + 0.5) * step;
                if (Ground.Ready(x, y)) grid.Plan(x, y, HabitatAt(x, y) | HabitatAt(x + 16, y + 16) | HabitatAt(x - 16, y - 16), _session.Clock.Day, _session.Clock.Hour, HabitatAt, _animals);
            }
        }
        Span<int> shown = stackalloc int[_swarms.Length];
        for (var n = 0; n < _animals.Count; n++)
        {
            var animal = _animals[n];
            var kind = (int)animal.Kind;
            if (shown[kind] == _swarms[kind].InstanceCount) continue;
            var flying = animal.Kind is GridAnimal.Butterfly or GridAnimal.Dragonfly or GridAnimal.Bat;
            double x = animal.X, y = animal.Y, lift = 0, yaw = (animal.X * 7 + animal.Y * 13) % Math.Tau;
            if (flying)
            {
                var bat = animal.Kind == GridAnimal.Bat;
                var turn = _time * (bat ? 1.7 : 0.9) + n;
                (x, y) = (x + Math.Cos(turn) * (bat ? 5 : 1.5), y + Math.Sin(turn) * (bat ? 5 : 1.5));
                lift = (bat ? 4 : 0.9) + Math.Sin(_time * 3 + n) * (bat ? 0.8 : 0.3);
                yaw = -turn;
            }
            _swarms[kind].SetInstanceTransform(shown[kind]++, new Transform3D(new Basis(Vector3.Up, (float)yaw),
                new Vector3((float)(x - _originX), (float)(Ground.TerrainHeight(x, y) + lift), (float)(y - _originY))));
        }
        for (var i = 0; i < _swarms.Length; i++) _swarms[i].VisibleInstanceCount = shown[i];
    }
}
