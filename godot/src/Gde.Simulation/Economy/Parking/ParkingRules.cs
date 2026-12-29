using System.IO.Compression;
using System.Text.Json;

namespace Gde.Parking;

/// <summary>Who may use a bay, in the order of the data.</summary>
public enum BayGroup { Paid, Permit, Charging, Shared, Loading, Disabled, Taxi, Doctor, Kiss, Other, Driveway }

/// <summary>The kind of place, which decides how full it is by the hour (game/js/parkeerbezetting.js).</summary>
public enum BayClass : byte { Home, District, InnerRing, Centre, Shop, Station, Event, Office, CarPark, Garage, ParkAndRide, Village, Charger, SharedCar, Disabled, Loading, Taxi, Kiss, Driveway }

/// <summary>A car park of OpenStreetMap: fee 0 no, 1 yes, 2 unknown; the outline in world metres, empty for a point.</summary>
public sealed record Lot(double X, double Y, int Type, int Fee, int Access, bool ParkRide, bool Private, (double X, double Y)[] Outline)
{
    private bool Garage => Type is 2 or 3 or 5 or 7; // multi-storey, underground, garage, rooftop
    private bool Open => !Private && Access is < 4 or > 8; // not private, permit, no, delivery, destination

    public bool Contains(double x, double y)
    {
        if (Outline.Length < 3) return (x - X) * (x - X) + (y - Y) * (y - Y) < 15 * 15;
        var inside = false;
        for (int i = 0, j = Outline.Length - 1; i < Outline.Length; j = i++)
        {
            var ((ax, ay), (bx, by)) = (Outline[i], Outline[j]);
            if ((ay > y) != (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
        }
        return inside;
    }

    /// <summary>Cents per hour and per day, or null when free. The zone of the municipality around it decides an unknown fee.</summary>
    public (int Cents, int DayMax)? Tariff(Zone? zone)
    {
        if (ParkRide) return (100, 500);
        if (!(Fee == 1 || Fee == 2 && Garage || Fee == 2 && Open && zone is { Cents: > 0 })) return null;
        return Garage ? (ParkingRules.GarageCentsPerHour, ParkingRules.GarageDayMax) : (150, 900);
    }

    /// <summary>Whole euros on leaving: one of the fixed steps, 0 when nothing is due.</summary>
    public int Bill(double minutes, Zone? zone)
    {
        if (Tariff(zone) is not var (cents, max) || minutes <= 0) return 0;
        var euros = Math.Max(2, Math.Min((int)Math.Ceiling(minutes / 60) * cents, max) / 100.0);
        foreach (var step in (ReadOnlySpan<int>)[2, 4, 6, 9, 12, 18])
            if (step >= euros) return step;
        return 18;
    }
}

/// <summary>A paid parking area. Hours is per day, Monday first, or null when that day is free.</summary>
public sealed record Zone(int Cents, int IntroMinutes, int IntroCents, int MaxMinutes, int DayMax, bool Permit, int[]?[] Hours, BayClass Class = BayClass.District);

public enum Ticket { None, ChargeHigh, ChargeLow, Disabled, Loading, Permit, BlueZone }

/// <summary>The parking policy of the municipality (game/js/parkeerbeleid.js): pure, no map and no money.</summary>
public static class ParkingRules
{
    public const int LoadingMinutes = 20, GraceMinutes = 60, MeterStep = 30, GarageCentsPerHour = 250, GarageDayMax = 1800;

    /// <summary>Whole euros per kind of ticket.</summary>
    public static int Fine(Ticket ticket) => ticket switch
    {
        Ticket.ChargeHigh => 20, Ticket.ChargeLow => 18, Ticket.Disabled => 50, Ticket.Loading => 35, Ticket.Permit => 40, Ticket.BlueZone => 15, _ => 0,
    };

    private static int Maximum(Zone zone) => zone.MaxMinutes > 0 ? zone.MaxMinutes : 1440;

    public static bool PaidNow(Zone? zone, int weekday, double hour)
    {
        if (zone is not { Cents: > 0 }) return false;
        var today = zone.Hours[(weekday % 7 + 7) % 7];
        var h = (hour % 24 + 24) % 24;
        return today is not null && h >= today[0] && h < today[1];
    }

    /// <summary>Cents for some minutes: per started five minutes, with the cheap first stretch and the day ticket.</summary>
    public static int Cost(Zone zone, double minutes)
    {
        if (zone.Cents <= 0 || minutes <= 0) return 0;
        var step = (int)Math.Ceiling(minutes / 5) * 5;
        var cents = zone.IntroMinutes > 0
            ? step <= zone.IntroMinutes ? zone.IntroCents : zone.IntroCents + (int)Math.Ceiling((step - zone.IntroMinutes) * zone.Cents / 60.0)
            : (int)Math.Ceiling(step * zone.Cents / 60.0);
        return zone.DayMax > 0 ? Math.Min(cents, zone.DayMax) : cents;
    }

    /// <summary>The next half hour a meter sells, or null when the maximum time is bought.</summary>
    public static (int Cents, double Until)? Buy(Zone zone, double now, double paidUntil)
    {
        var last = now + Maximum(zone);
        var from = Math.Max(now, paidUntil);
        if (zone.Cents <= 0 || from >= last) return null;
        var until = from + Math.Min(MeterStep, last - from);
        return (Math.Max(0, Cost(zone, until - now) - Cost(zone, from - now)), until);
    }

    public static Ticket Assess(BayGroup group, Zone? zone, int weekday, double hour, double minutes, double paidUntil, double now)
    {
        if (group == BayGroup.Disabled) return minutes >= GraceMinutes ? Ticket.Disabled : Ticket.None;
        if (group == BayGroup.Loading) return minutes >= LoadingMinutes ? Ticket.Loading : Ticket.None;
        if (group == BayGroup.Permit || zone is { Permit: true }) return minutes >= GraceMinutes ? Ticket.Permit : Ticket.None;
        if (zone is null || group is not (BayGroup.Paid or BayGroup.Other)) return Ticket.None;
        var charge = zone.Cents >= 450 ? Ticket.ChargeHigh : Ticket.ChargeLow;
        var paying = PaidNow(zone, weekday, hour);
        if (paying && now >= paidUntil && minutes >= GraceMinutes) return charge;
        var limited = zone.MaxMinutes is > 0 and < 1440;
        if (limited && minutes > zone.MaxMinutes && paying) return charge;
        // outside the paid hours a short-stay zone asks for the parking disc
        return zone.Cents > 0 && limited && !paying && minutes > zone.MaxMinutes ? Ticket.BlueZone : Ticket.None;
    }

    public static int GarageCents(double minutes) => Math.Min((int)Math.Ceiling(Math.Max(0, minutes) / 60) * GarageCentsPerHour, GarageDayMax);
}

/// <summary>
/// Every parking place of the province from the real data (game/data/parkeren_*.json.gz), read once: the municipality
/// (CC BY 4.0) with zones and meters, OpenStreetMap (ODbL) with car parks and no-parking lines, and the BGT (CC0).
/// </summary>
public sealed class ParkingMap
{
    /// <summary>Angle: the axis of the car in radians. Shape: 0 along, 1 across, 2 herringbone, 3 unknown. Source: 0 municipality, 1 OSM, 2 BGT.</summary>
    public readonly record struct Bay(double X, double Y, BayGroup Group, Zone? Zone, float Angle = 0, byte Shape = 0, byte Source = 0, int Id = 0)
    {
        public double Length => Shape == 0 ? 6 : 5;
        public double Width => Shape == 0 ? 2 : 2.5;
    }

    private const double Cell = 256;
    private readonly Dictionary<(int, int), List<Bay>> _cells = [];
    private readonly Dictionary<(int, int), List<Lot>> _lots = [];
    private readonly Dictionary<(int, int), List<(double Ax, double Ay, double Bx, double By)>> _banned = [];
    private readonly List<(double X, double Y)> _meters = [];
    private int _count;

    public static ParkingMap Empty { get; } = new();

    private static int Index(double v) => (int)Math.Floor(v / Cell);

    private static void Put<T>(Dictionary<(int, int), List<T>> grid, int x, int y, T value)
    {
        if (!grid.TryGetValue((x, y), out var list)) grid[(x, y)] = list = [];
        list.Add(value);
    }

    public void Add(Bay bay)
    {
        Put(_cells, Index(bay.X), Index(bay.Y), bay);
        _count++;
    }

    private readonly List<(double X, double Y)> _discs = [];

    /// <summary>Where the sign of a blue zone stands: by each meter of a paid zone with a short maximum stay.</summary>
    public IReadOnlyList<(double X, double Y)> DiscSigns => _discs;

    public void AddMeter(double x, double y, Zone? zone = null)
    {
        _meters.Add((x, y));
        if (zone is { Cents: > 0, MaxMinutes: > 0 and < 1440, Permit: false }) _discs.Add((x + 1.2, y));
    }

    public void AddLot(Lot lot)
    {
        var (x0, y0, x1, y1) = (lot.X - 15, lot.Y - 15, lot.X + 15, lot.Y + 15);
        foreach (var (x, y) in lot.Outline) (x0, y0, x1, y1) = (Math.Min(x0, x), Math.Min(y0, y), Math.Max(x1, x), Math.Max(y1, y));
        for (var i = Index(x0); i <= Index(x1); i++)
            for (var j = Index(y0); j <= Index(y1); j++) Put(_lots, i, j, lot);
    }

    public void AddBanned(double ax, double ay, double bx, double by)
    {
        var line = (ax, ay, bx, by);
        for (var i = Index(Math.Min(ax, bx)); i <= Index(Math.Max(ax, bx)); i++)
            for (var j = Index(Math.Min(ay, by)); j <= Index(Math.Max(ay, by)); j++) Put(_banned, i, j, line);
    }

    public Bay? Near(double x, double y, double radius) => Near(x, y, radius, zoned: false);

    /// <summary>The paid zone of the municipality around a spot: that of the nearest bay that has one.</summary>
    public Zone? ZoneNear(double x, double y, double radius) => Near(x, y, radius, zoned: true)?.Zone;

    private Bay? Near(double x, double y, double radius, bool zoned)
    {
        Bay? best = null;
        var distance = radius * radius;
        for (var cx = Index(x - radius); cx <= Index(x + radius); cx++)
            for (var cy = Index(y - radius); cy <= Index(y + radius); cy++)
                if (_cells.TryGetValue((cx, cy), out var list))
                    foreach (var bay in list)
                    {
                        var d = (bay.X - x) * (bay.X - x) + (bay.Y - y) * (bay.Y - y);
                        if (d < distance && (!zoned || bay.Zone is not null)) (distance, best) = (d, bay);
                    }
        return best;
    }

    /// <summary>Adds the bays inside the box to <paramref name="found"/>.</summary>
    public void In(double x0, double y0, double x1, double y1, List<Bay> found)
    {
        for (var cx = Index(x0); cx <= Index(x1); cx++)
            for (var cy = Index(y0); cy <= Index(y1); cy++)
                if (_cells.TryGetValue((cx, cy), out var list))
                    foreach (var bay in list)
                        if (bay.X >= x0 && bay.X < x1 && bay.Y >= y0 && bay.Y < y1) found.Add(bay);
    }

    /// <summary>The car park a spot lies in; one with an outline goes before a point.</summary>
    public Lot? LotAt(double x, double y)
    {
        Lot? best = null;
        if (_lots.TryGetValue((Index(x), Index(y)), out var list))
            foreach (var lot in list)
                if ((best is null || lot.Outline.Length >= 3) && lot.Contains(x, y)) best = lot;
        return best;
    }

    /// <summary>Whether a road with a parking ban runs within the radius.</summary>
    public bool Banned(double x, double y, double radius)
    {
        for (var cx = Index(x - radius); cx <= Index(x + radius); cx++)
            for (var cy = Index(y - radius); cy <= Index(y + radius); cy++)
                if (_banned.TryGetValue((cx, cy), out var list))
                    foreach (var (ax, ay, bx, by) in list)
                    {
                        double ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
                        var t = l2 > 0 ? Math.Clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1) : 0;
                        double ox = x - ax - ex * t, oy = y - ay - ey * t;
                        if (ox * ox + oy * oy < radius * radius) return true;
                    }
        return false;
    }

    public bool MeterNear(double x, double y, double radius)
    {
        foreach (var meter in _meters)
            if (Math.Abs(meter.X - x) < radius && Math.Abs(meter.Y - y) < radius) return true;
        return false;
    }

    public IReadOnlyList<(double X, double Y)> Meters => _meters;

    /// <summary>How many bays there are.</summary>
    public int Count => _count;

    /// <summary>
    /// The files of build_parkeren.mjs in the order municipality, OpenStreetMap, BGT; only the first has zones and
    /// meters, the others are free. A file that is missing adds nothing.
    /// </summary>
    public static ParkingMap Load(params ReadOnlySpan<string> files)
    {
        var map = new ParkingMap();
        for (var i = 0; i < files.Length; i++) map.Read(files[i], (byte)i);
        return map;
    }

    private static BayClass ClassOf(string? name) => name switch
    {
        "centrum" => BayClass.Centre, "schil" => BayClass.InnerRing, "winkel" => BayClass.Shop, "station" => BayClass.Station,
        "evenement" => BayClass.Event, _ => BayClass.District,
    };

    private void Read(string file, byte source)
    {
        if (!File.Exists(file)) return;
        using var stream = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var document = JsonDocument.Parse(stream);
        var root = document.RootElement;
        var zones = !root.TryGetProperty("zones", out var list) ? [] : list.EnumerateArray().Select(z => new Zone(
            z.GetProperty("cent").GetInt32(), z.GetProperty("introMin").GetInt32(), z.GetProperty("introCent").GetInt32(),
            z.GetProperty("maxMin").GetInt32(), z.GetProperty("dagMax").GetInt32(), z.GetProperty("vergunning").GetBoolean(),
            z.GetProperty("tijden").EnumerateArray().Select(d => d.ValueKind == JsonValueKind.Array ? d.EnumerateArray().Select(h => (int)h.GetDouble()).ToArray() : null).ToArray(),
            ClassOf(z.TryGetProperty("klasse", out var kind) ? kind.GetString() : null))).ToArray();
        foreach (var cell in root.GetProperty("cellen").EnumerateObject())
        {
            var comma = cell.Name.IndexOf(',');
            double x0 = int.Parse(cell.Name[..comma]) * Cell, y0 = int.Parse(cell.Name[(comma + 1)..]) * Cell;
            var values = cell.Value.EnumerateArray().Select(v => v.GetInt32()).ToArray();
            for (var i = 0; i + 4 < values.Length; i += 5)
                Add(new Bay(x0 + values[i] / 10.0, y0 + values[i + 1] / 10.0, (BayGroup)(values[i + 3] & 15),
                    values[i + 4] >= 0 && values[i + 4] < zones.Length ? zones[values[i + 4]] : null,
                    (float)(values[i + 2] * Math.PI / 180), (byte)((values[i + 3] >> 4) & 3), source, _count + 1));
        }
        if (root.TryGetProperty("automaten", out var meters))
            foreach (var meter in meters.EnumerateArray())
                {
                var zone = meter[2].GetInt32();
                AddMeter(meter[0].GetDouble() / 10, meter[1].GetDouble() / 10, zone >= 0 && zone < zones.Length ? zones[zone] : null);
            }
        // x, y, type, capacity, fee, maxstay, access, flags (1 P+R, 8 private), disabled, charging, outline from the middle
        if (root.TryGetProperty("terreinen", out var lots))
            foreach (var lot in lots.EnumerateArray())
            {
                double x = lot[0].GetDouble() / 10, y = lot[1].GetDouble() / 10;
                var ring = lot[10].EnumerateArray().Select(v => v.GetDouble() / 10).ToArray();
                var outline = new (double X, double Y)[ring.Length / 2];
                for (var i = 0; i < outline.Length; i++) outline[i] = (x + ring[2 * i], y + ring[2 * i + 1]);
                var flags = lot[7].GetInt32();
                AddLot(new Lot(x, y, lot[2].GetInt32(), lot[4].GetInt32(), lot[6].GetInt32(), (flags & 1) != 0, (flags & 8) != 0, outline));
            }
        if (root.TryGetProperty("verboden", out var banned))
            foreach (var line in banned.EnumerateArray())
            {
                var v = line.EnumerateArray().Select(n => n.GetDouble() / 10).ToArray();
                for (var i = 0; i + 3 < v.Length; i += 2) AddBanned(v[i], v[i + 1], v[i + 2], v[i + 3]);
            }
    }
}
