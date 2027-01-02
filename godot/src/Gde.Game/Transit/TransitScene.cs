using Gde.Game.Ui;
using Gde.Core;
using Gde.Environment;
using Gde.Game.VehicleModels;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>A bus stop with the wait for the next bus of its line.</summary>
public readonly record struct BusStopNear(ServiceLine Line, int Stop, WorldPos Position, double SecondsUntil);

/// <summary>
/// Public transport on screen: track, platforms and station signs, trains, buses and their stops, the tour boat, the
/// moving bridge parts and the air traffic. Call <see cref="Tick"/> once after every simulation step and <see cref="Draw"/> once per frame.
/// Only shows things; positions follow from the clock and the bridge system, so it is the same for every player.
/// </summary>
public sealed class TransitScene
{
    internal static readonly Color Livery = new("1f2a3a");
    internal const double Siding = 4.5, TrainReach = 1500, BusReach = 1200, StopReach = 350, Lane = 1.8, Gap = 0.35;
    private const float Water = -0.05f;

    // the sets of game/js/railway.js: a regional one has its short motor module in the middle
    internal static readonly (string Model, double Length)[]
        Gtw = [("trein-gtw-car-kop", 17.5), ("trein-gtw-power", 4.6), ("trein-gtw-car-staart", 17.5)],
        Wink = [("trein-wink-car-kop", 19.5), ("trein-wink-power", 5), ("trein-wink-car-staart", 19.5)],
        Virm = [("trein-virm-car-kop", 26.5), ("trein-virm-car", 26.5), ("trein-virm-car-staart", 26.5)],
        Goods = [("trein-goederen-loco", 17), ("trein-goederen-flat", 14), ("trein-goederen-flat", 14), ("trein-goederen-flat", 14)],
        Steam = [("trein-stoom-car-kop", 17.5), ("trein-stoom-power", 4.6), ("trein-stoom-car-staart", 17.5)];
    private readonly (Route Path, double Along, (string Model, double Length)[] Set)[] _standing;

    private readonly Node3D _root = new() { Name = "Transit" };
    private readonly TransitData _data;
    private readonly BridgeSystem _bridges;
    private readonly TrackMesh _track;
    private readonly BridgeMeshes _bridgeMeshes;
    private readonly ExtraFleet _cars, _buses, _boats;
    private readonly AirView _air;
    private CrossingMeshes? _crossings;
    private SignalMeshes? _signals;
    private LockMeshes? _lockMeshes;

    public string Dries { get; init; } = "";
    /// <summary>The locks of the world, when it has them.</summary>
    public LockSystem? Locks { get; init; }
    private TrainSystem? _trains;
    private int _day;
    private double _daySeconds;
    private readonly BusView[] _near = new BusView[96];
    private readonly ServiceVehicle[] _vehicles = new ServiceVehicle[64];
    private readonly List<(Node3D Node, double X, double Y, double Height)> _fixed = [];
    private readonly (int Line, int Stop, double X, double Y, float Yaw)[] _stops;
    // world stops by index, real stops by -1 - index
    private readonly Dictionary<int, (Node3D Node, double X, double Y)> _stopSigns = [];
    private readonly List<int> _real = [], _gone = [];
    private readonly HashSet<int> _wanted = [];
    // half metre pavers with joints, the same tile on every platform (game/js/stationperronmateriaal.js)
    private readonly StandardMaterial3D _stone = new()
    {
        AlbedoColor = new Color(0.66f, 0.64f, 0.6f), CullMode = BaseMaterial3D.CullModeEnum.Disabled, AlbedoTexture = PaverTile(),
        Uv1Triplanar = true, Uv1Scale = new Vector3(2, 2, 2),
    };

    private static ImageTexture PaverTile()
    {
        const int size = 32;
        var image = Image.CreateEmpty(size, size, false, Image.Format.Rgb8);
        for (var y = 0; y < size; y++)
            for (var x = 0; x < size; x++)
            {
                var joint = y % 16 == 0 || (x + (y / 16 % 2) * 8) % 16 == 0;
                image.SetPixel(x, y, joint ? new Color(0.72f, 0.72f, 0.72f) : new Color(0.97f, 0.96f, 0.94f));
            }
        image.GenerateMipmaps();
        return ImageTexture.CreateFromImage(image);
    }
    private readonly StandardMaterial3D _blue = new() { AlbedoColor = new Color(0.1f, 0.3f, 0.65f) };
    private readonly StandardMaterial3D _white = new() { AlbedoColor = new Color(0.96f, 0.96f, 0.93f) };
    private double _stopTimer;

    private readonly Func<double, double, double> _ground;

    /// <summary>Who is on a journey of the map, to draw their vehicle; kept up to date from the events.</summary>
    public readonly Dictionary<PlayerId, RideMode> Journeys = [];

    public IReadOnlyList<Player> Players { get; set; } = [];

    public TransitScene(Node parent, TransitData data, BridgeSystem bridges, Func<double, double, double> ground)
    {
        (_data, _bridges, _ground) = (data, bridges, ground);
        parent.AddChild(_root);
        _track = new TrackMesh(_root, data);
        _stationBoards = new StationBoardView(_root, StationBoards.Near, i => StationBoards.All[i],
            i => ground(StationBoards.All[i].Post.X, StationBoards.All[i].Post.Y));
        // a board of length -2.2 has its post on its own spot (StationBoard.Post)
        _platformBoards = new StationBoardView(_root, (x, y, found) => PlatformBoards.Near(PlatformSpots, x, y, found),
            i => new StationBoard(PlatformSpots[i].X, PlatformSpots[i].Y, -2.2, PlatformSpots[i].Angle, ""), i => PlatformSpots[i].Floor);
        _bridgeMeshes = new BridgeMeshes(_root, bridges, ground);
        _air = new AirView(_root);
        _cars = new ExtraFleet(_root, 168);
        _buses = new ExtraFleet(_root, 96);
        _boats = new ExtraFleet(_root, 32);
        _standing = Standing();
        _stops = Stops();
        Platforms();
        foreach (var station in data.Stations) Sign(station);
    }

    // one sign per place, however many lines stop there
    private (int, int, double, double, float)[] Stops()
    {
        var stops = new List<(int, int, double, double, float)>();
        var seen = new HashSet<(long, long)>();
        for (var l = 0; l < _data.Buses.Count; l++)
        {
            var line = _data.Buses[l];
            for (var i = 0; i < line.Stops.Count; i++)
            {
                var (p, heading) = line.Route.At(line.Stops[i]);
                double x = p.X - Math.Sin(heading) * 4.5, y = p.Y + Math.Cos(heading) * 4.5;
                if (seen.Add(((long)Math.Round(x / 12), (long)Math.Round(y / 12)))) stops.Add((l, i, x, y, (float)(Math.PI / 2 - heading)));
            }
        }
        return [.. stops];
    }

    private void Platforms()
    {
        foreach (var platform in _data.Platforms)
        {
            if (platform.Points.Length < 2) continue;
            var (ox, oy, _, _) = platform.Points[0];
            var tool = new SurfaceTool();
            tool.Begin(Mesh.PrimitiveType.Triangles);
            for (var i = 1; i < platform.Points.Length; i++)
            {
                var (ax, ay, ah, az) = platform.Points[i - 1];
                var (bx, by, bh, bz) = platform.Points[i];
                var side = new Vector3((float)(ay - by), 0, (float)(bx - ax)).Normalized();
                Vector3 a = new((float)(ax - ox), (float)az, (float)(ay - oy)), b = new((float)(bx - ox), (float)bz, (float)(by - oy));
                Vector3 al = a - side * (float)ah, ar = a + side * (float)ah, bl = b - side * (float)bh, br = b + side * (float)bh;
                var down = Vector3.Down * 0.9f;
                // top and both edges
                foreach (var v in (ReadOnlySpan<Vector3>)[al, br, bl, al, ar, br, al, bl, bl + down, al, bl + down, al + down, ar, br + down, br, ar, ar + down, br + down])
                    tool.AddVertex(v);
            }
            tool.GenerateNormals();
            var mesh = new MeshInstance3D { Mesh = tool.Commit(), MaterialOverride = _stone };
            _root.AddChild(mesh);
            _fixed.Add((mesh, ox, oy, 0));
        }
    }

    private void Sign(RailStation station)
    {
        var height = _data.RailHeight(station.X, station.Y);
        var label = new WorldSign { Font = Ui.UiTheme.RoadSign, Text = station.Name, FontSize = 96, PixelSize = 0.02f, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, OutlineSize = 24 };
        _root.AddChild(label);
        _fixed.Add((label, station.X, station.Y, height + 7));
    }

    /// <summary>A train by a film's spot: the films bring their own, a timetable train would stand in front of the actors.</summary>
    public Func<double, double, bool>? TrainHidden { get; set; }

    /// <summary>Height of the road or street at a place; without it the bare ground.</summary>
    public Func<double, double, double>? Surface { get; init; }

    /// <summary>Buses that are not drawn for this player: those in the way of a film.</summary>
    public Func<WorldPos, bool>? Hidden { get; init; }

    /// <summary>Call once after every simulation step, with the point the viewer is at. Positions come from the simulation, so what you see is what you can board.</summary>
    public void Tick(ClockSystem clock, TrainSystem trains, BusSystem buses, double x, double y)
    {
        (_day, _daySeconds) = (clock.Day, clock.DaySeconds);
        _trains = trains;
        _cars.Begin();
        foreach (var train in trains.Trains) Compose(train, x, y);
        for (var i = 0; i < _standing.Length; i++) Stand(i, x, y);

        _buses.Begin();
        ShowStationBoard(clock, x, y);
        _stationBoards.Tick(StopBoardText, clock.Day * 86400.0 + clock.DaySeconds, x, y);
        _platformBoards.Tick(BoardText is null ? null : PlatformText, clock.Day * 86400.0 + clock.DaySeconds, x, y);
        DrawJourneys();
        var count = buses.Near(new WorldPos(x, y), BusReach, _near);
        var signs = 0;
        var icons = 0;
        _realBuses.Clear();
        for (var i = 0; i < count; i++)
        {
            var v = _near[i];
            // buses keep right
            var at = new WorldPos(v.Position.X - Math.Sin(v.Heading) * Lane, v.Position.Y + Math.Cos(v.Heading) * Lane, v.Position.Height);
            if (Hidden?.Invoke(at) ?? false || InsideBus != 0 && CabinSystem.KeyOf(v.Id) == InsideBus) continue;
            if (v.Live && Math.Abs(at.X - x) < LiveReach && Math.Abs(at.Y - y) < LiveReach) LiveIcon(icons++, BusKey(v), at);
            if (signs < BusSigns && Math.Abs(at.X - x) < SignReach && Math.Abs(at.Y - y) < SignReach) Sign(signs++, BusKey(v), SignText(buses, v));
            // the rigid 12 m bus of the Ommelandlijn
            // a real bus is drawn by the fleet of vehicles; only its displays and icon come from here
            if (v.Vehicle != 0) _realBuses[BusKey(v)] = (at, v.Heading);
            else _buses.Set(BusKey(v), LineBus, at, v.Heading, Livery, doors: v.AtStop);
        }
        for (var i = icons; i < _icons.Count; i++) _icons[i].Node.Visible = false;
        _iconsShown = icons;

        for (var i = signs; i < _signs.Count; i++) _signs[i].Node.Visible = false;
        _signsShown = signs;

        _boats.Begin();
        var boats = _data.Boat.Active(clock.DaySeconds, _vehicles);
        for (var i = 0; i < boats; i++)
        {
            var v = _vehicles[i];
            _boats.Set(v.Run, "rondvaartboot", v.Position with { Height = Water }, v.Heading, new Color("1d3350"));
        }
    }

    /// <summary>What the departure board of a station reads.</summary>
    public Func<RailStation, string>? BoardText { get; set; }

    /// <summary>What the board beside a station shelter reads.</summary>
    public Func<StationBoard, string>? StopBoardText { get; set; }
    private readonly StationBoardView _stationBoards, _platformBoards;

    /// <summary>The canopies of the platforms (platforms.json of the bake): each gets a departure board (#1740).</summary>
    public PlatformBoards.Spot[] PlatformSpots { get; set; } = [];
    private readonly List<int> _platformNear = [];

    private string PlatformText(StationBoard board) => StationAt(board.X, board.Y, 300) is { } station ? BoardText!(station) : "";

    private const double BoardReach = 60, BoardEvery = 5;
    private Label3D? _departureBoard;
    private (double X, double Y, double Height) _boardPosition;
    private RailStation? _boardOf;
    private double _boardAt = double.NegativeInfinity;

    private void ShowStationBoard(ClockSystem clock, double x, double y)
    {
        var station = BoardText is null ? null : StationAt(x, y, BoardReach);
        // real boards on the platform replace the floating one
        PlatformBoards.Near(PlatformSpots, x, y, _platformNear);
        if (_platformNear.Count > 0) station = null;
        if (station is null)
        {
            if (_departureBoard is not null) _departureBoard.Visible = false;
            _boardOf = null;
            return;
        }
        if (_departureBoard is null)
            _root.AddChild(_departureBoard = new WorldSign
            {
                Font = Ui.UiTheme.RoadSign, FontSize = 48, PixelSize = 0.006f, OutlineSize = 16, Billboard = BaseMaterial3D.BillboardModeEnum.FixedY,
                Modulate = new Color(1f, 0.82f, 0.25f), OutlineModulate = new Color(0.06f, 0.14f, 0.25f),
            });
        var at = clock.Day * 86400.0 + clock.DaySeconds;
        if (station != _boardOf || Math.Abs(at - _boardAt) >= BoardEvery)
        {
            (_boardOf, _boardAt) = (station, at);
            _departureBoard.Text = BoardText!(station);
        }
        _departureBoard.Visible = true;
        // the root may have been moved with the origin: the board stands in the same frame as the signs
        _boardPosition = (station.X + 6, station.Y, _data.RailHeight(station.X, station.Y) + 2.6);
    }

    // the number and the end stop, in the displays of the buses near by (game/js/busboard.js)
    private const int BusSigns = 12;
    private const double SignReach = 140;
    private const string LineBus = "streekbus";
    private readonly List<(Node3D Node, Label3D[] Labels)> _signs = [];
    private readonly long[] _signIds = new long[BusSigns];
    private readonly Dictionary<(int Line, int Direction), (string Full, string Number)> _signTexts = [];
    private int _signsShown;

    // the live icon above a bus that drives where the real one is (ADR 0136)
    private const double LiveReach = 300;
    private readonly List<(Sprite3D Node, WorldPos At)> _icons = [];
    private readonly Dictionary<long, (WorldPos At, double Heading)> _realBuses = [];
    private int _iconsShown;

    private void LiveIcon(int index, long id, WorldPos at)
    {
        if (index == _icons.Count)
        {
            var texture = Ui.Icons.Get("wifi-high")!;
            var node = new Sprite3D
            {
                Texture = texture, PixelSize = 1.1f / texture.GetWidth(), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
                Shaded = false, Modulate = new Color("4fe08a"), Visible = false,
            };
            _root.AddChild(node);
            _icons.Add((node, at));
        }
        _icons[index] = (_icons[index].Node, at);
    }

    private static long BusKey(in BusView v) => v.Id.Line * 100_000L + v.Id.Run * 2 + (v.Id.Direction > 0 ? 0 : 1);

    private (string Full, string Number) SignText(BusSystem buses, in BusView v)
    {
        var key = (v.Id.Line, v.Id.Direction);
        if (_signTexts.TryGetValue(key, out var text)) return text;
        var end = v.Id.Direction > 0 ? v.Line.Stops.Count - 1 : 0;
        var place = "";
        foreach (var stop in buses.Stops)
            if (stop.Line == v.Id.Line && stop.Stop == end) place = stop.Place;
        var label = $"{v.Line.Ref}  {place}".Trim();
        if (PassesWinsum(v.Line.Route)) label += "  " + Dries;
        return _signTexts[key] = (label, v.Line.Ref);
    }

    // the line past Winsum carries the name of its old driver (game/js/vervoer.js)
    private static bool PassesWinsum(Gde.Transit.Route route)
    {
        for (var s = 0.0; s <= route.Length; s += 100)
        {
            var (at, _) = route.At(s, 9);
            if (Math.Abs(at.X + 3473) < 800 && Math.Abs(at.Y + 12580) < 800) return true;
        }
        return false;
    }

    private void Sign(int index, long id, (string Full, string Number) text)
    {
        if (index == _signs.Count) _signs.Add(Displays());
        _signIds[index] = id;
        var spots = Models.Displays(LineBus);
        var labels = _signs[index].Labels;
        for (var i = 0; i < labels.Length; i++)
            BusLabel.Write(labels[i], spots[i], spots[i].Face == BusDisplay.Face.Front ? text.Full : text.Number);
    }

    // one label per display, lying flat in it: nothing turns to the camera and nothing hangs in the air
    private (Node3D, Label3D[]) Displays()
    {
        var node = new Node3D { Visible = false };
        var spots = Models.Displays(LineBus);
        var labels = new Label3D[spots.Length];
        for (var i = 0; i < spots.Length; i++) node.AddChild(labels[i] = BusLabel.In(spots[i]));
        _root.AddChild(node);
        return (node, labels);
    }

    // the goods train of H16 and the museum steam train of M19 wait beside the running line (game/js/fjordtrain.js,
    // missions_akte4.js); the story of the port does not drive them yet
    private (Route Path, double Along, (string Model, double Length)[] Set)[] Standing()
    {
        var found = new List<(Route, double, (string, double)[])>();
        if (_data.Lines.FirstOrDefault(l => l.Name == "Stoptrein Leeuwarden") is { } west) found.Add((west.Route, 520 + 33, Goods));
        foreach (var line in _data.Lines)
            if (line.Stops.FirstOrDefault(s => !s.OffMap && s.Name.Contains("Veendam")) is { } stop)
            {
                found.Add((line.Route, stop.S, Steam));
                break;
            }
        return [.. found];
    }

    private void Stand(int i, double x, double y)
    {
        var (path, along, set) = _standing[i];
        var (at, _) = path.At(along);
        if (Math.Abs(at.X - x) > TrainReach || Math.Abs(at.Y - y) > TrainReach || (TrainHidden?.Invoke(at.X, at.Y) ?? false)) return;
        Consist(_cars, _data, _ground, -1 - i, path, along, set, Siding);
    }

    internal static void Consist(ExtraFleet cars, TransitData data, Func<double, double, double> ground, long id, Route route, double along, (string Model, double Length)[] set, double aside, bool doors = false)
    {
        var front = 0.0;
        foreach (var (_, segment) in set) front += (segment + Gap) / 2;
        var behindFront = 0.0;
        for (var k = 0; k < set.Length; k++)
        {
            var (model, length) = set[k];
            var s = Math.Clamp(along + front - behindFront - length / 2, 0, route.Length);
            behindFront += length + Gap;
            var (ahead, _) = route.At(Math.Min(route.Length, s + length * 0.35));
            var (behind, _) = route.At(Math.Max(0, s - length * 0.35));
            var (p, tangent) = route.At(s);
            var heading = ahead == behind ? tangent : Math.Atan2(ahead.Y - behind.Y, ahead.X - behind.X);
            // the baked rails of the province lie on the terrain
            var height = ground(p.X, p.Y) + data.RailHeight(p.X, p.Y) + 0.2;
            cars.Set(id * 8 + k, model, new WorldPos(p.X - Math.Sin(heading) * aside, p.Y + Math.Cos(heading) * aside, height), heading, Colors.White, doors);
        }
    }

    // one vehicle for those who travel together
    private void DrawJourneys()
    {
        for (var i = 0; i < Players.Count; i++)
        {
            var player = Players[i];
            if (!Journeys.TryGetValue(player.Id, out var mode)) continue;
            var shared = false;
            for (var k = 0; k < i; k++)
                shared |= Journeys.TryGetValue(Players[k].Id, out var other) && other == mode && Players[k].Position.DistanceTo(player.Position) < 10;
            if (shared) continue;
            var key = -1L - player.Id.Value;
            var p = player.Position;
            if (mode == RideMode.Train) _cars.Set(key, "trein-wink-car-kop", p, player.Heading, Colors.White);
            else if (mode == RideMode.Bus) _buses.Set(key, "streekbus", p, player.Heading, new Color("1f2a3a"));
            else _cars.Set(key, "taxi", p, player.Heading, new Color("e8c547"));
        }
    }

    /// <summary>The scheduled bus (<see cref="CabinSystem.KeyOf"/>) whose inside is shown: its shell is not drawn.</summary>
    public long InsideBus { get; set; }

    /// <summary>The train whose inside is shown to this player: its shell is not drawn.</summary>
    public TrainId? Inside { get; set; }

    /// <summary>The place, way and floor height of car <paramref name="index"/> of a train; the rail height without the floor.</summary>
    public (WorldPos At, double Heading) CarPose(in TrainView train, int index)
    {
        var set = SetOf(train.Leg);
        var front = 0.0;
        foreach (var (_, segment) in set) front += (segment + Gap) / 2;
        var behind = 0.0;
        for (var k = 0; k < index; k++) behind += set[k].Length + Gap;
        var route = train.Leg.Path;
        var length = set[index].Length;
        var wanted = train.Along + front - behind - length / 2;
        var s = Math.Clamp(wanted, 0, route.Length);
        var (ahead, _) = route.At(Math.Min(route.Length, s + length * 0.35));
        var (back, _) = route.At(Math.Max(0, s - length * 0.35));
        var (p, tangent) = route.At(s);
        var heading = ahead == back ? tangent : Math.Atan2(ahead.Y - back.Y, ahead.X - back.X);
        // past an end of the way the cars stay coupled behind each other instead of piling up: one walks from car to car
        var over = wanted - s;
        double x = p.X + Math.Cos(heading) * over, y = p.Y + Math.Sin(heading) * over;
        return (new WorldPos(x, y, _ground(x, y) + _data.RailHeight(x, y) + 0.2), heading);
    }

    private static (string Model, double Length)[] SetOf(TrainLeg leg) =>
        TrainInterior.SetOf(leg) switch { 2 => Virm, 1 => Wink, _ => Gtw };

    private void Compose(in TrainView train, double x, double y)
    {
        if (train.Id == Inside) return;
        var route = train.Leg.Path;
        if (Math.Abs(train.Position.X - x) > TrainReach || Math.Abs(train.Position.Y - y) > TrainReach) return;
        if (TrainHidden?.Invoke(train.Position.X, train.Position.Y) ?? false) return;
        var set = SetOf(train.Leg);
        var id = ((long)train.Id.Type * 10_000 + train.Id.Leg) * 1000 + train.Id.Call;
        Consist(_cars, _data, _ground, id, route, train.Along, set, 0, train.Boardable);
    }

    /// <summary>Call once per frame. <paramref name="blend"/> is the part of a tick passed since the last step.</summary>
    /// <summary>Who draws the people in the service buses (and the train drivers), and what a service bus is.</summary>
    public (IRiderSink Riders, Gde.Vehicles.VehicleSpec Spec) Cab { set => (_buses.Cab, _cars.Drivers) = (value, value.Riders); }

    public void Draw(double delta, float blend, double x, double y, double originX, double originY, bool rain = false)
    {
        _air.Draw(_day, _daySeconds + blend * Simulation.TickSeconds, rain, originX, originY);
        _cars.Draw(blend, x, y, originX, originY);
        _buses.Draw(blend, x, y, originX, originY);
        for (var i = 0; i < _signsShown; i++)
        {
            // on the bus exactly as it is drawn this frame
            var drawn = _buses.Poses.TryGetValue(_signIds[i], out var pose);
            if (!drawn && _realBuses.TryGetValue(_signIds[i], out var real))
            {
                drawn = true;
                pose = new Transform3D(new Basis(Vector3.Up, (float)(Math.PI / 2 - real.Heading)),
                    new Vector3((float)(real.At.X - originX), (float)real.At.Height, (float)(real.At.Y - originY)));
            }
            _signs[i].Node.Visible = drawn;
            if (drawn) _signs[i].Node.Transform = pose;
        }
        for (var i = 0; i < _iconsShown; i++)
        {
            var (node, at) = _icons[i];
            node.Visible = true;
            node.Position = new Vector3((float)(at.X - originX), (float)at.Height + 4.2f, (float)(at.Y - originY));
        }
        _boats.Draw(blend, x, y, originX, originY);
        _track.Update(x, y, originX, originY);
        _bridgeMeshes.Draw(x, y, originX, originY, Time.GetTicksMsec() / 1000.0);
        if (_trains is not null) (_crossings ??= new CrossingMeshes(_root, _trains, _ground, Surface ?? _ground, _data.Tracks)).Draw(x, y, originX, originY, Time.GetTicksMsec() / 1000.0);
        if (Locks is not null) (_lockMeshes ??= new LockMeshes(_root, Locks, _ground)).Draw(x, y, originX, originY);
        if (_trains is not null) (_signals ??= new SignalMeshes(_root, _trains, _ground)).Draw(x, y, originX, originY);
        foreach (var (node, fx, fy, height) in _fixed) node.Position = new Vector3((float)(fx - originX), (float)height, (float)(fy - originY));
        // no station name over a film: it would be cut off above the actors
        foreach (var (node, fx, fy, _) in _fixed)
            if (node is Label3D) node.Visible = !(TrainHidden?.Invoke(fx, fy) ?? false);
        _stationBoards.Draw(originX, originY);
        _platformBoards.Draw(originX, originY);
        if (_departureBoard is { Visible: true })
            _departureBoard.Position = new Vector3((float)(_boardPosition.X - originX), (float)_boardPosition.Height, (float)(_boardPosition.Y - originY));
        if ((_stopTimer -= delta) <= 0)
        {
            _stopTimer = 1;
            ShowStops(x, y);
        }
        foreach (var (node, sx, sy) in _stopSigns.Values) node.Position = new Vector3((float)(sx - originX), 0, (float)(sy - originY));
    }

    private void ShowStops(double x, double y)
    {
        _wanted.Clear();
        for (var i = 0; i < _stops.Length; i++)
            if (Math.Abs(_stops[i].X - x) < StopReach && Math.Abs(_stops[i].Y - y) < StopReach)
            {
                _wanted.Add(i);
                Put(i, _stops[i].X, _stops[i].Y, _stops[i].Yaw);
            }
        if (_data.Real is { } real)
        {
            real.StopsNear(x, y, StopReach, _real);
            foreach (var i in _real)
            {
                var (sx, sy) = real.Position(i);
                // a pole of the world stands there already
                var taken = false;
                foreach (var w in _wanted)
                    taken |= w >= 0 && Math.Abs(_stops[w].X - sx) < 15 && Math.Abs(_stops[w].Y - sy) < 15;
                if (taken) continue;
                _wanted.Add(-1 - i);
                Put(-1 - i, sx, sy, 0);
            }
        }
        _gone.Clear();
        foreach (var key in _stopSigns.Keys)
            if (!_wanted.Contains(key)) _gone.Add(key);
        foreach (var key in _gone)
        {
            _stopSigns[key].Node.QueueFree();
            _stopSigns.Remove(key);
        }
    }

    private void Put(int key, double x, double y, float yaw)
    {
        if (_stopSigns.ContainsKey(key)) return;
        var sign = new Node3D { Rotation = new Vector3(0, yaw, 0) };
        sign.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.1f, 2.6f, 0.1f) }, Position = new Vector3(0, 1.3f, 0), MaterialOverride = _stone });
        sign.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.6f, 0.6f, 0.08f) }, Position = new Vector3(0, 2.6f, 0), MaterialOverride = _blue });
        // L3 of the RVV (#1714): a white bus on both faces
        foreach (var face in (ReadOnlySpan<float>)[0.043f, -0.043f])
        {
            void Part(float x, float y, float width, float height, float out_, Material material) => sign.AddChild(new MeshInstance3D
            {
                Mesh = new BoxMesh { Size = new Vector3(width, height, 0.004f) }, Position = new Vector3(x, 2.6f + y, face * out_), MaterialOverride = material,
            });
            Part(0, 0.02f, 0.42f, 0.26f, 1, _white);
            for (var window = -1; window <= 1; window++) Part(window * 0.12f, 0.06f, 0.09f, 0.09f, 1.08f, _blue);
            Part(-0.12f, -0.12f, 0.08f, 0.08f, 1, _white);
            Part(0.12f, -0.12f, 0.08f, 0.08f, 1, _white);
        }
        _root.AddChild(sign);
        _stopSigns[key] = (sign, x, y);
    }

    /// <summary>The poles of the lines within reach with the way their line drives there (cleared first).</summary>
    public void StopsAround(double x, double y, double reach, List<(double X, double Y, double AlongX, double AlongY)> found)
    {
        found.Clear();
        foreach (var (line, stop, sx, sy, _) in _stops)
        {
            if (Math.Abs(sx - x) > reach || Math.Abs(sy - y) > reach) continue;
            var (_, heading) = _data.Buses[line].Route.At(_data.Buses[line].Stops[stop]);
            found.Add((sx, sy, Math.Cos(heading), Math.Sin(heading)));
        }
    }

    /// <summary>The stops of the real timetable at this spot (cleared first).</summary>
    public void RealStopsAt(double x, double y, double reach, List<int> found)
    {
        found.Clear();
        _data.Real?.StopsNear(x, y, reach, found);
    }

    public RealTimetable? Real => _data.Real;

    /// <summary>The station within reach of a point, or null.</summary>
    public RailStation? StationAt(double x, double y, double reach = 150) =>
        _data.Stations.FirstOrDefault(s => Math.Abs(s.X - x) < reach && Math.Abs(s.Y - y) < reach);

    public RailStation? NearestStation(double x, double y) =>
        _data.Stations.MinBy(s => (s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y));

    /// <summary>Fills the departure board of a station; returns the number of rows.</summary>
    public int Board(RailStation station, ClockSystem clock, Span<Departure> rows) =>
        _data.Timetable.Board(_data.Timetable.StationIndex(station.Name), clock.Day, clock.Hour, rows);

    /// <summary>The station code of the timetable, empty when the timetable does not know the station.</summary>
    public string StationCode(RailStation station) =>
        _data.Timetable.StationIndex(station.Name) is var i && i >= 0 ? _data.Timetable.Stations[i].Code : "";

    /// <summary>The nearest bus stop sign within reach and when its line is next there, or null.</summary>
    public BusStopNear? BusStopAt(double x, double y, ClockSystem clock, double reach = 8)
    {
        var best = -1;
        var bestDistance = reach * reach;
        for (var i = 0; i < _stops.Length; i++)
        {
            var d = (_stops[i].X - x) * (_stops[i].X - x) + (_stops[i].Y - y) * (_stops[i].Y - y);
            if (d < bestDistance) (best, bestDistance) = (i, d);
        }
        if (best < 0) return null;
        var (l, stop, sx, sy, _) = _stops[best];
        return new BusStopNear(_data.Buses[l], stop, new WorldPos(sx, sy), _data.Buses[l].SecondsUntil(stop, clock.DaySeconds));
    }
}
