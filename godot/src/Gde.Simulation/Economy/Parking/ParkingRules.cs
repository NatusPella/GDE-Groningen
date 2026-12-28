using System.IO.Compression;
using System.Text.Json;

namespace Gde.Parking;

/// <summary>Who may use a bay, in the order of the data.</summary>
public enum BayGroup { Paid, Permit, Loading, Shared, Charging, Disabled, Taxi, Doctor, Kiss, Other, Driveway }

/// <summary>A paid parking area. Hours is per day, Monday first, or null when that day is free.</summary>
public sealed record Zone(int Cents, int IntroMinutes, int IntroCents, int MaxMinutes, int DayMax, bool Permit, int[]?[] Hours);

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

/// <summary>The bays of the municipality from data/parkeren_groningen.json.gz (CC BY 4.0), read once.</summary>
public sealed class ParkingMap
{
    public readonly record struct Bay(double X, double Y, BayGroup Group, Zone? Zone);

    private const double Cell = 256;
    private readonly Dictionary<(int, int), List<Bay>> _cells = [];
    private readonly List<(double X, double Y)> _meters = [];

    public static ParkingMap Empty { get; } = new();

    public void Add(Bay bay)
    {
        var key = ((int)Math.Floor(bay.X / Cell), (int)Math.Floor(bay.Y / Cell));
        if (!_cells.TryGetValue(key, out var list)) _cells[key] = list = [];
        list.Add(bay);
    }

    public void AddMeter(double x, double y) => _meters.Add((x, y));

    public Bay? Near(double x, double y, double radius)
    {
        Bay? best = null;
        var distance = radius * radius;
        for (var cx = (int)Math.Floor((x - radius) / Cell); cx <= (int)Math.Floor((x + radius) / Cell); cx++)
            for (var cy = (int)Math.Floor((y - radius) / Cell); cy <= (int)Math.Floor((y + radius) / Cell); cy++)
                if (_cells.TryGetValue((cx, cy), out var list))
                    foreach (var bay in list)
                    {
                        var d = (bay.X - x) * (bay.X - x) + (bay.Y - y) * (bay.Y - y);
                        if (d < distance) (distance, best) = (d, bay);
                    }
        return best;
    }

    public bool MeterNear(double x, double y, double radius)
    {
        foreach (var meter in _meters)
            if (Math.Abs(meter.X - x) < radius && Math.Abs(meter.Y - y) < radius) return true;
        return false;
    }

    public IReadOnlyList<(double X, double Y)> Meters => _meters;

    /// <summary>How many bays there are.</summary>
    public int Count => _cells.Values.Sum(c => c.Count);

    /// <summary>
    /// The files of build_parkeren.mjs: the bays of the municipality with their zones and meters, then those of
    /// OpenStreetMap and the BGT in the same shape, without either (free). A file that is missing adds nothing.
    /// </summary>
    public static ParkingMap Load(params ReadOnlySpan<string> files)
    {
        var map = new ParkingMap();
        foreach (var file in files) map.Read(file);
        return map;
    }

    private void Read(string file)
    {
        if (!File.Exists(file)) return;
        using var stream = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var document = JsonDocument.Parse(stream);
        var root = document.RootElement;
        var zones = !root.TryGetProperty("zones", out var list) ? [] : list.EnumerateArray().Select(z => new Zone(
            z.GetProperty("cent").GetInt32(), z.GetProperty("introMin").GetInt32(), z.GetProperty("introCent").GetInt32(),
            z.GetProperty("maxMin").GetInt32(), z.GetProperty("dagMax").GetInt32(), z.GetProperty("vergunning").GetBoolean(),
            z.GetProperty("tijden").EnumerateArray().Select(d => d.ValueKind == JsonValueKind.Array ? d.EnumerateArray().Select(h => (int)h.GetDouble()).ToArray() : null).ToArray())).ToArray();
        foreach (var cell in root.GetProperty("cellen").EnumerateObject())
        {
            var comma = cell.Name.IndexOf(',');
            double x0 = int.Parse(cell.Name[..comma]) * Cell, y0 = int.Parse(cell.Name[(comma + 1)..]) * Cell;
            var values = cell.Value.EnumerateArray().Select(v => v.GetInt32()).ToArray();
            for (var i = 0; i + 4 < values.Length; i += 5)
                Add(new Bay(x0 + values[i] / 10.0, y0 + values[i + 1] / 10.0, (BayGroup)(values[i + 3] & 15),
                    values[i + 4] >= 0 && values[i + 4] < zones.Length ? zones[values[i + 4]] : null));
        }
        if (!root.TryGetProperty("automaten", out var meters)) return;
        foreach (var meter in meters.EnumerateArray())
            AddMeter(meter[0].GetDouble() / 10, meter[1].GetDouble() / 10);
    }
}
