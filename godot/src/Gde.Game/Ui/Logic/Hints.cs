using Gde.Vehicles;

namespace Gde.Ui;

/// <summary>
/// One short card the first time in a kind of vehicle or with a weapon (hintkit.js): each once per machine, not in
/// the first quiet minutes and never two close after each other.
/// </summary>
public sealed class Hints(Func<string> seen, Action<string> remember)
{
    public const double Settle = 1.2, Quiet = 120, Gap = 40, GapCalm = 90, CalmUntil = 600, Show = 9;

    private double _played, _lastAt = double.NegativeInfinity, _in, _left;
    private string? _was, _current;
    private bool _back;

    /// <summary>After this many days away the controls are told once more.</summary>
    public const long AwayDays = 7;

    /// <summary>The game starts: <paramref name="last"/> is the day it last ran here (0: never).</summary>
    public void Started(long last, long today) => _back = last > 0 && today - last >= AwayDays;

    public string? Current => _current;
    /// <summary>A card stays until it is put away.</summary>
    public bool Hold { get; set; }

    public static string? IdOf(VehicleFamily? family) => family switch
    {
        VehicleFamily.Bicycle => "fiets",
        VehicleFamily.Scooter => "scooter",
        VehicleFamily.Motorcycle => "motor",
        VehicleFamily.Boat => "boot",
        VehicleFamily.Bus => "bus",
        VehicleFamily.Tractor => "trekker",
        VehicleFamily.Truck => "vracht",
        VehicleFamily.Helicopter => "heli",
        VehicleFamily.Plane => "vliegtuig",
        VehicleFamily.Car => "auto",
        _ => null,
    };

    /// <summary><paramref name="now"/>: the vehicle or weapon the player is in or holds, or null.</summary>
    public void Update(double delta, string? now, bool blocked)
    {
        if (blocked) return;
        _played += delta;
        // the card about the controls goes first and does not wait for the quiet minutes
        if (_back && _current is null && _played >= Settle)
        {
            (_back, _current, _left, _lastAt) = (false, "terug", Show * 2, _played);
            return;
        }
        // a hint about a vehicle goes when the player is no longer in it
        if (_current is not null && ((!Hold && (_left -= delta) <= 0) || _current != "terug" && now != _current)) _current = null;
        _in = now is not null && now == _was ? _in + delta : 0;
        _was = now;
        if (now is null || _current is not null || _in < Settle || _played < Quiet
            || _played - _lastAt < (_played < CalmUntil ? GapCalm : Gap)) return;
        var known = seen().Split(',', StringSplitOptions.RemoveEmptyEntries);
        var id = "h-" + now;
        if (known.Contains(id)) return;
        (_current, _left, _lastAt) = (now, Show, _played);
        remember(string.Join(',', known.Append(id)));
    }

    public void Clear() => _current = null;
}

/// <summary>What the player did this frame, for the practice round.</summary>
public readonly record struct PracticeMoment(double Metres, double Seconds, bool InVehicle, bool Running, bool MapOpen, bool MenuOpen);

/// <summary>
/// The practice round (practicekit.js): seven small steps, ticked off by doing them. No mission, no failing and
/// no money; it can be stopped at any time. Local to one player.
/// </summary>
public sealed class Practice
{
    private static readonly (string Id, double Need)[] Steps =
    [
        ("lopen", 8), ("rennen", 1.5), ("kaart", 1), ("instappen", 1), ("rijden", 40), ("uitstappen", 1), ("menu", 1),
    ];

    public const double DoneShow = 9;

    private int _step = -1;
    private double _progress, _done;
    private PracticeMoment _was;
    private bool _first;

    public bool Active => _step >= 0;

    /// <summary>The card of the moment: a step, the closing card, or null.</summary>
    public string? Current => _done > 0 ? "klaar" : _step >= 0 ? Steps[_step].Id : null;

    public void Start() => (_step, _progress, _done, _first) = (0, 0, 0, true);

    public void Stop() => (_step, _done) = (-1, 0);

    public void Update(in PracticeMoment now, bool blocked)
    {
        if (_done > 0) _done -= now.Seconds;
        if (_step < 0) return;
        var was = _first ? now : _was;
        (_was, _first) = (now, false);
        // the map and the menu are the very thing that is practised, so they count while the rest waits
        var add = Steps[_step].Id switch
        {
            "lopen" => now.InVehicle || blocked ? 0 : now.Metres,
            "rennen" => !now.InVehicle && now.Running && now.Metres > 0 && !blocked ? now.Seconds : 0,
            "kaart" => now.MapOpen && !was.MapOpen ? 1 : 0,
            "instappen" => now.InVehicle && !was.InVehicle ? 1 : 0,
            "rijden" => now.InVehicle && !blocked ? now.Metres : 0,
            "uitstappen" => !now.InVehicle && was.InVehicle ? 1 : 0,
            _ => now.MenuOpen && !was.MenuOpen ? 1 : 0,
        };
        _progress += add;
        if (_progress < Steps[_step].Need) return;
        _progress = 0;
        if (++_step < Steps.Length) return;
        (_step, _done) = (-1, DoneShow);
    }
}
