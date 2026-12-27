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
    private const double Siding = 4.5, TrainReach = 1500, BusReach = 1200, StopReach = 350, Lane = 1.8, Gap = 0.35;
    private const float Water = -0.05f;

    // the sets of game/js/railway.js: a regional one has its short motor module in the middle
    private static readonly (string Model, double Length)[]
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
    private TrainSystem? _trains;
    private int _day;
    private double _daySeconds;
    private readonly BusView[] _near = new BusView[96];
    private readonly ServiceVehicle[] _vehicles = new ServiceVehicle[64];
    private readonly List<(Node3D Node, double X, double Y, double Height)> _fixed = [];
    private readonly (int Line, int Stop, double X, double Y, float Yaw)[] _stops;
    private readonly Dictionary<int, Node3D> _stopSigns = [];
    private readonly StandardMaterial3D _stone = new() { AlbedoColor = new Color(0.66f, 0.64f, 0.6f), CullMode = BaseMaterial3D.CullModeEnum.Disabled };
    private readonly StandardMaterial3D _blue = new() { AlbedoColor = new Color(0.1f, 0.3f, 0.65f) };
    private double _stopTimer;

    private readonly Func<double, double, double> _ground;

    public TransitScene(Node parent, TransitData data, BridgeSystem bridges, Func<double, double, double> ground)
    {
        (_data, _bridges, _ground) = (data, bridges, ground);
        parent.AddChild(_root);
        _track = new TrackMesh(_root, data);
        _bridgeMeshes = new BridgeMeshes(_root, bridges);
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
        var label = new Label3D { Text = station.Name, FontSize = 96, PixelSize = 0.02f, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, OutlineSize = 24 };
        _root.AddChild(label);
        _fixed.Add((label, station.X, station.Y, height + 7));
    }

    /// <summary>Call once after every simulation step, with the point the viewer is at. Positions come from the simulation, so what you see is what you can board.</summary>
    public void Tick(ClockSystem clock, TrainSystem trains, BusSystem buses, double x, double y)
    {
        (_day, _daySeconds) = (clock.Day, clock.DaySeconds);
        _trains = trains;
        _cars.Begin();
        foreach (var train in trains.Trains) Compose(train, x, y);
        for (var i = 0; i < _standing.Length; i++) Stand(i, x, y);

        _buses.Begin();
        var count = buses.Near(new WorldPos(x, y), BusReach, _near);
        for (var i = 0; i < count; i++)
        {
            var v = _near[i];
            // buses keep right
            var at = new WorldPos(v.Position.X - Math.Sin(v.Heading) * Lane, v.Position.Y + Math.Cos(v.Heading) * Lane, 0.1);
            // the rigid 12 m bus of the Ommelandlijn
            _buses.Set(v.Id.Line * 100_000L + v.Id.Run * 2 + (v.Id.Direction > 0 ? 0 : 1), "streekbus", at, v.Heading, new Color("1f2a3a"));
        }

        _boats.Begin();
        var boats = _data.Boat.Active(clock.DaySeconds, _vehicles);
        for (var i = 0; i < boats; i++)
        {
            var v = _vehicles[i];
            _boats.Set(v.Run, "rondvaartboot", v.Position with { Height = Water }, v.Heading, new Color("1d3350"));
        }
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
        if (Math.Abs(at.X - x) > TrainReach || Math.Abs(at.Y - y) > TrainReach) return;
        Consist(-1 - i, path, along, set, Siding);
    }

    private void Consist(long id, Route route, double along, (string Model, double Length)[] set, double aside)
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
            var height = _data.RailHeight(p.X, p.Y) + 0.2;
            _cars.Set(id * 8 + k, model, new WorldPos(p.X - Math.Sin(heading) * aside, p.Y + Math.Cos(heading) * aside, height), heading, Colors.White);
        }
    }

    private void Compose(in TrainView train, double x, double y)
    {
        var route = train.Leg.Path;
        if (Math.Abs(train.Position.X - x) > TrainReach || Math.Abs(train.Position.Y - y) > TrainReach) return;
        var set = train.Leg.Intercity ? Virm : train.Leg.Destination.Contains("Winschoten") || train.Leg.Destination.Contains("Veendam") ? Wink : Gtw;
        var id = ((long)train.Id.Type * 10_000 + train.Id.Leg) * 1000 + train.Id.Call;
        Consist(id, route, train.Along, set, 0);
    }

    /// <summary>Call once per frame. <paramref name="blend"/> is the part of a tick passed since the last step.</summary>
    public void Draw(double delta, float blend, double x, double y, double originX, double originY, bool rain = false)
    {
        _air.Draw(_day, _daySeconds + blend * Simulation.TickSeconds, rain, originX, originY);
        _cars.Draw(blend, x, y, originX, originY);
        _buses.Draw(blend, x, y, originX, originY);
        _boats.Draw(blend, x, y, originX, originY);
        _track.Update(x, y, originX, originY);
        _bridgeMeshes.Draw(x, y, originX, originY, Time.GetTicksMsec() / 1000.0);
        if (_trains is not null) (_crossings ??= new CrossingMeshes(_root, _trains, _ground)).Draw(x, y, originX, originY, Time.GetTicksMsec() / 1000.0);
        foreach (var (node, fx, fy, height) in _fixed) node.Position = new Vector3((float)(fx - originX), (float)height, (float)(fy - originY));
        if ((_stopTimer -= delta) <= 0)
        {
            _stopTimer = 1;
            ShowStops(x, y);
        }
        foreach (var (i, sign) in _stopSigns) sign.Position = new Vector3((float)(_stops[i].X - originX), 0, (float)(_stops[i].Y - originY));
    }

    private void ShowStops(double x, double y)
    {
        for (var i = 0; i < _stops.Length; i++)
        {
            var near = Math.Abs(_stops[i].X - x) < StopReach && Math.Abs(_stops[i].Y - y) < StopReach;
            if (near == _stopSigns.ContainsKey(i)) continue;
            if (!near)
            {
                _stopSigns[i].QueueFree();
                _stopSigns.Remove(i);
                continue;
            }
            var sign = new Node3D { Rotation = new Vector3(0, _stops[i].Yaw, 0) };
            sign.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.1f, 2.6f, 0.1f) }, Position = new Vector3(0, 1.3f, 0), MaterialOverride = _stone });
            sign.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.6f, 0.45f, 0.08f) }, Position = new Vector3(0, 2.6f, 0), MaterialOverride = _blue });
            _root.AddChild(sign);
            _stopSigns[i] = sign;
        }
    }

    /// <summary>The station within reach of a point, or null.</summary>
    public RailStation? StationAt(double x, double y, double reach = 150) =>
        _data.Stations.FirstOrDefault(s => Math.Abs(s.X - x) < reach && Math.Abs(s.Y - y) < reach);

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
