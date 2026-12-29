using Gde.Core;

namespace Gde.Game.Audio;

public enum FlightKind { None, Plane, Helicopter, Balloon }

/// <summary>The flight of the local player, every frame. Altitude above ground in metres.</summary>
public readonly record struct FlightState(FlightKind Kind, bool OnGround, double Speed, double Height, double Climb,
    double Throttle, WorldPos Position, double Rain);

/// <summary>A line of a tower; Emergency lines may cut others off.</summary>
public readonly record struct TowerLine(string Speaker, string Line, bool Emergency);

/// <summary>
/// The air traffic control of the JavaScript game (atcflow.js): from what the flight does to the next tower line.
/// Never the same variant twice in a row, a routine line waits its turn and goes stale, an emergency goes first. Pure.
/// Without the traffic calls: the port does not tell what else is in the air.
/// </summary>
public sealed class TowerRadio(VoiceCatalog catalog, Func<double> random)
{
    public const double RoutineGap = 9, EmergencyGap = 1.2, RoutineLife = 20, EmergencyLife = 6, KeyCooldown = 25, LineSeconds = 4;

    private sealed record Station(string Id, bool Tower, bool Heli, bool Plane, double Reach, double Approach);

    // stations of atcdata.js, in world metres
    private static readonly Station[] Stations =
    [
        new("eelde", true, true, true, 900, 2200), new("neerwold", false, false, true, 420, 1200),
        new("glimmen", false, false, true, 420, 1200), new("tupi", false, false, true, 420, 1200),
        new("noordlaren", false, false, true, 420, 1200), new("lauwersoog", false, true, false, 140, 600),
        new("eemshaven", false, true, false, 140, 600), new("umcg", false, true, false, 90, 600),
    ];

    private readonly List<(string Key, double At)> _queue = [];
    private readonly Dictionary<string, double> _asked = [];
    private readonly Dictionary<string, int> _last = [];
    private readonly HashSet<string> _approached = [];
    private FlightState _before;
    private double _now, _spoken = double.NegativeInfinity, _route = -1;
    private bool _inside = true;

    private WorldPos? Where(string station) => catalog.Stations.TryGetValue(station, out var at) ? new WorldPos(at[0], at[1]) : null;

    private void Ask(string key)
    {
        if (!catalog.Atc.TryGetValue(key, out var set) || _now - _asked.GetValueOrDefault(key, double.NegativeInfinity) < KeyCooldown) return;
        if (_queue.Any(q => q.Key == key)) return;
        if (set.Emergency) _queue.RemoveAll(q => !catalog.Atc[q.Key].Emergency);
        else if (_queue.Count(q => !catalog.Atc[q.Key].Emergency) >= 2) return;
        _asked[key] = _now;
        _queue.Add((key, _now));
    }

    public TowerLine? Update(double delta, in FlightState flight, bool channelFree)
    {
        _now += delta;
        Observe(flight);
        _before = flight;
        _queue.RemoveAll(q => _now - q.At > (catalog.Atc[q.Key].Emergency ? EmergencyLife : RoutineLife));
        var next = _queue.OrderByDescending(q => catalog.Atc[q.Key].Emergency).ThenBy(q => q.At).FirstOrDefault();
        if (next.Key is null) return null;
        var set = catalog.Atc[next.Key];
        if ((!channelFree && !set.Emergency) || _now < _spoken + (set.Emergency ? EmergencyGap : RoutineGap)) return null;
        _queue.Remove(next);
        var last = _last.GetValueOrDefault(next.Key, -1);
        var index = (int)(random() * set.Lines.Length) % set.Lines.Length;
        if (index == last) index = (index + 1) % set.Lines.Length;
        _last[next.Key] = index;
        _spoken = _now + LineSeconds;
        return new TowerLine(set.Who, set.Lines[index], set.Emergency);
    }

    private (Station? Station, double Distance) Nearest(FlightKind kind, WorldPos at)
    {
        (Station? best, var distance) = ((Station?)null, double.MaxValue);
        foreach (var station in Stations)
        {
            if (!(kind == FlightKind.Plane ? station.Plane : station.Heli) || Where(station.Id) is not { } place) continue;
            var d = at.DistanceTo(place);
            if (d < distance) (best, distance) = (station, d);
        }
        return (best, distance);
    }

    private void Observe(in FlightState f)
    {
        if (f.Kind == FlightKind.None)
        {
            _route = -1;
            _approached.Clear();
            return;
        }
        var rider = _before.Kind != f.Kind;
        var tookOff = !rider && _before.OnGround && !f.OnGround;
        var landed = !rider && !_before.OnGround && f.OnGround;
        var fly = !f.OnGround && f.Height > 3;
        if (f.Kind == FlightKind.Balloon)
        {
            if (rider) Ask("ballon.start");
            else if (fly && Route()) Ask("ballon.tijdens");
            return;
        }
        var heli = f.Kind == FlightKind.Helicopter;
        var (station, distance) = Nearest(f.Kind, f.Position);
        if (station is not null)
        {
            if (rider && f.OnGround && distance <= station.Reach * 1.2)
            {
                if (!heli && station.Tower) Ask("eelde.klaar");
                else if (heli && station.Id == "eelde") Ask("eelde.heli_klaar");
            }
            if (!heli && station.Tower && f.OnGround && f.Speed > 5 && f.Throttle > 0.3 && distance <= station.Reach * 1.2) Ask("eelde.vrij");
            if (tookOff && distance <= station.Reach * 1.6)
                Ask(heli ? (station.Tower ? "" : station.Id + ".vertrek") : station.Tower ? "eelde.opstijgen" : "veld.vertrek");
            if (fly && f.Height < 300 && f.Climb < -0.5)
            {
                if (distance < station.Approach && _approached.Add(station.Id)) Ask(station.Tower ? (heli ? "" : "eelde.naderen") : station.Id + ".nadert");
                if (!heli && station.Tower && distance < 1000 && f.Height < 140 && _approached.Add("landing")) Ask("eelde.landing");
                if (!heli && station.Tower && distance < 500 && f.Height < 22 && _approached.Add("flare")) Ask("eelde.afronden");
            }
            if (distance > station.Approach * 1.6) _approached.Clear();
            if (landed && distance <= station.Reach * 1.3) Ask(station.Tower ? (heli ? "eelde.heli_geland" : "eelde.geland") : station.Id + ".geland");
        }
        if (fly && Where("eelde") is { } home)
        {
            var away = f.Position.DistanceTo(home);
            if (tookOff) _inside = away < 5750;
            else if (_inside && away > 6500) { _inside = false; Ask("route.verlaten"); }
            else if (!_inside && away < 5000) { _inside = true; Ask("route.terug"); }
        }
        if (!fly) return;
        if (!heli && f.Height < 16 && f.Climb < -2.5 && f.Speed > 20 && (station is null || distance > 450)) Ask("nood.te_laag");
        if (!heli && f.Speed > 68) Ask("nood.te_snel");
        if (f.Rain > 0.8) Ask("nood.storm");
        if (Route()) Ask(f.Rain > 0.15 ? "route.weer_buien" : random() < 0.3 ? "route.weer_goed" : heli ? "route.koers_heli" : "route.koers");
    }

    // the information en route comes every 80 to 140 seconds, the first after half a minute or so
    private bool Route()
    {
        if (_route < 0) _route = _now + 30 + random() * 20;
        if (_now < _route) return false;
        _route = _now + 80 + random() * 60;
        return true;
    }
}
