using Gde.Core;

namespace Gde.SideJobs;

// Driving a stopping train yourself: game/js/machinistrules.js and zomerstoringen.js, one to one. Pure: where the
// train is goes in, what happened comes out. golden.json holds services of the JavaScript rules that the tests replay.

/// <summary>A halt of the service: name and distance along the run.</summary>
public readonly record struct Halt(string Name, double S);

public sealed class ServiceStop
{
    public required string Name;
    public double S, Due, Departure, Score, Error, Late, Punctual, Comfort, Penalty, Fares;
    public uint Seed;
    public int Waiting, Medal, Alight, Board;
    public bool Served, Early;
}

/// <summary>A line for the driver; {0}.. in the text are filled with the arguments.</summary>
public readonly record struct ServiceNotice(TextKey Text, string[]? Args = null);

public sealed record ServiceResult(int Score, int Medal, int Stops, int Made, int Punctual, int Comfort, int Safe, int Faults, bool Faultless,
    double AverageError, double AverageLate, int Riders, double Fares);

public sealed record ConductorOption(int Tip, string Question, string Label, string Reply);
public sealed record ConductorCase(string Id, ConductorOption[] Options);

public sealed class TrainService
{
    public const double Brake = 2.2, DoorsSeconds = 10, PlatformWindow = 60, MissBeyond = 40, StoppedSpeed = 0.25, BoardMinimum = 5, Fare = 0.7;
    /// <summary>A traveller without a ticket buys one of the driver (kaartverkoop.js); each sale holds the doors longer.</summary>
    public const double TicketPrice = 1.2, SellSeconds = 1.5, SellMostOpen = 20, TicketlessShare = 0.3;
    public const int TicketlessMost = 4;
    public const int FaultlessBonus = 25, Capacity = 90, PlatformMost = 8, EarlyPenalty = 10, StopsAhead = 6;
    public const double SignalTrigger = 300, SignalWait = 5, SignalMostRed = 50, CrossingNear = 220, CrossingLimit = 15;
    public const double HeatLength = 260, HeatLimit = 18, BranchWait = 6, BranchMostRed = 45;
    public const int SignalPenalty = 40, CrossingPenalty = 20, HeatPenalty = 15, BranchPenalty = 40;
    private const double HeatNear = 220, BranchNear = 250;
    private static readonly double[] StopTolerance = [15, 8, 3];
    private static readonly int[] MedalAt = [50, 70, 88];

    private enum Kind { Signal, Crossing, Heat, Branch }
    private enum State { Waiting, Active, Clear }

    private sealed class Disruption
    {
        public Kind Kind;
        public double S, TriggeredAt, Waited;
        public State State;
        public bool Passed, TooFast;
        // the board line, rebuilt only when what it says changes: this runs every tick
        public ServiceNotice? Board;
        public int BoardValue;
        public bool BoardStanding;
    }

    private readonly List<Disruption> _disruptions = [];
    private readonly double _vmax;
    private double _overStop, _doorsUntil, _opened;
    private int _safetyPenalty, _faults;
    private bool _moved;
    private ServiceStop? _served, _reopened;

    public List<ServiceStop> Plan { get; } = [];
    public int Index { get; private set; }
    public ServiceResult? Result { get; private set; }
    public bool Finished => Result is not null;
    public bool Abandoned { get; private set; }
    public double Limit { get; private set; }
    public double ToStop { get; private set; } = double.PositiveInfinity;
    public int Riders { get; private set; }
    public int Boarded { get; private set; }
    /// <summary>Who got in at the last stop without a ticket and has none yet.</summary>
    public int Ticketless { get; private set; }
    public double Fares { get; private set; }
    /// <summary>What the signal or the track ahead says, for the board.</summary>
    public ServiceNotice? Ahead { get; private set; }
    /// <summary>Lines of the last step or button.</summary>
    public List<ServiceNotice> Notices { get; } = [];
    public ServiceStop? Current => Finished ? null : Plan[Index];
    public ServiceStop? Served => _served;
    private double _at;

    public bool DoorsOpen(double time) => time < _doorsUntil;

    public static double RunTime(double distance, double vmax)
    {
        var cruise = vmax * 0.85;
        return Math.Max(15, distance / cruise + cruise / 1.6 * 0.5 + cruise / Brake * 0.5 + 8);
    }

    private static double HaltChance(uint seed, int n)
    {
        unchecked
        {
            var x = (uint)((int)(seed ^ 0x9e3779b1u) * (int)2654435761u) + (uint)((n + 1) * 40503);
            x ^= x >> 15;
            x = (uint)((int)x * (int)2246822519u);
            x ^= x >> 13;
            return x / 4294967296.0;
        }
    }

    private static int Whole(double v) => (int)Math.Floor(v + 0.5);

    /// <summary>Halts ahead of the train at <paramref name="c"/>, in driving order; null when there is none left.</summary>
    public static TrainService? Start(IEnumerable<Halt> halts, double c, double vmax, double time, bool disruptions = true)
    {
        var service = new TrainService(vmax);
        double at = time, previous = c;
        foreach (var halt in halts.Where(h => h.S - c > 5).OrderBy(h => h.S).Take(StopsAhead))
        {
            at += RunTime(Math.Abs(halt.S - previous), vmax) + (previous == c ? 0 : DoorsSeconds);
            previous = halt.S;
            var seed = unchecked((uint)(Whole(halt.S) * 31));
            service.Plan.Add(new ServiceStop
            {
                Name = halt.Name, S = halt.S, Seed = seed, Waiting = 1 + Whole((PlatformMost - 1) * HaltChance(seed, 0)), Due = at, Departure = at + 6,
            });
        }
        if (service.Plan.Count == 0) return null;
        if (disruptions) service.PlanDisruptions(c);
        return service;
    }

    private TrainService(double vmax) => (_vmax, Limit) = (vmax, vmax);

    private void PlanDisruptions(double c)
    {
        var previous = c;
        var count = 0;
        for (var i = 0; i < Plan.Count; i++)
        {
            var d = Math.Abs(Plan[i].S - previous);
            if (d > (i == 0 ? 900 : 500))
            {
                var kind = count++ % 2 == 1 ? Kind.Crossing : Kind.Signal;
                _disruptions.Add(new Disruption { Kind = kind, S = previous + d * (kind == Kind.Signal ? 0.45 : 0.62) });
            }
            previous = Plan[i].S;
        }
        previous = c;
        count = 0;
        var seed = Plan.Count % 2;
        foreach (var stop in Plan)
        {
            var d = Math.Abs(stop.S - previous);
            if (d > 700)
            {
                var kind = (count++ + seed) % 2 == 1 ? Kind.Branch : Kind.Heat;
                _disruptions.Add(new Disruption { Kind = kind, S = previous + d * (kind == Kind.Branch ? 0.8 : 0.2) });
            }
            previous = stop.S;
        }
    }

    public double SpeedLimit(double toStop) => toStop > 300 ? _vmax : toStop > 150 ? Math.Min(_vmax, 16) : toStop > 60 ? Math.Min(_vmax, 10) : Math.Min(_vmax, 6);

    private void Note(string slug, params string[] args) => Notices.Add(new ServiceNotice(JobRules.Lit(slug), args));

    private static string Number(double v) => Math.Max(0, Whole(v)).ToString(System.Globalization.CultureInfo.InvariantCulture);

    private void Fault(int penalty, string slug)
    {
        _faults++;
        _safetyPenalty += penalty;
        Note(slug);
    }

    /// <summary>One frame: the middle of the train, its nose, speed and the time.</summary>
    public void Step(double delta, double c, double nose, double speed, double time)
    {
        Notices.Clear();
        if (Finished) return;
        var stop = Plan[Index];
        _at = c;
        var toStop = stop.S - c;
        var limit = SpeedLimit(toStop);
        Ahead = null;
        limit = Math.Min(limit, Disruptions(nose, speed, time, delta));
        (Limit, ToStop) = (limit, toStop);
        if (speed > limit + 1 && !DoorsOpen(time)) _overStop += delta;
        if (toStop < -MissBeyond)
        {
            stop.Score = 0;
            Note("0_gemist", stop.Name);
            Next();
        }
        else if (speed < StoppedSpeed && Math.Abs(toStop) <= PlatformWindow && _moved) Serve(stop, toStop, time);
        if (speed > 1.5) _moved = true;
    }

    private void Serve(ServiceStop stop, double toStop, double time)
    {
        stop.Served = true;
        stop.Error = -toStop;
        stop.Late = time - stop.Due;
        var a = Math.Abs(stop.Error);
        stop.Medal = a <= StopTolerance[2] ? 3 : a <= StopTolerance[1] ? 2 : a <= StopTolerance[0] ? 1 : 0;
        var place = a <= StopTolerance[2] ? 50 : a <= StopTolerance[1] ? 38 : a <= StopTolerance[0] ? 25 : a <= PlatformWindow ? 10 : 0;
        var punctual = Whole(40 * Math.Clamp(1 - Math.Max(0, stop.Late - 10) / 80, 0, 1));
        var penalty = Math.Min(30, Whole(_overStop * 2));
        (stop.Punctual, stop.Comfort, stop.Penalty) = (punctual, 10, penalty);
        stop.Score = Math.Max(0, place + punctual + 10 - penalty);

        var last = Index >= Plan.Count - 1;
        stop.Alight = Math.Min(Riders, Whole(Riders * (0.15 + 0.45 * HaltChance(stop.Seed, 1))));
        var room = Capacity - (Riders - stop.Alight);
        stop.Board = last ? 0 : Math.Max(0, Math.Min(room, Whole(stop.Waiting * (0.55 + 0.45 * HaltChance(stop.Seed, 2)))));
        stop.Fares = Whole(stop.Board * Fare * 100) / 100.0;
        Riders += stop.Board - stop.Alight;
        Boarded += stop.Board;
        Fares = Math.Floor((Fares + stop.Fares) * 100 + 0.5) / 100;
        _opened = time;
        _doorsUntil = Math.Max(time + DoorsSeconds, Math.Min(time + 25, stop.Departure));
        _served = stop;
        Ticketless = TicketlessOf(stop.Board, stop.Seed);
        Note("0_1_punten_2_uit_3_in", stop.Name, Number(stop.Score), Number(stop.Alight), Number(stop.Board));
        Next();
    }

    private void Next()
    {
        _overStop = 0;
        _moved = false;
        if (++Index >= Plan.Count) Finish();
    }

    public void Abandon()
    {
        Notices.Clear();
        if (Finished) return;
        Abandoned = true;
        Finish();
    }

    private void Finish()
    {
        var n = Plan.Count;
        var made = Plan.Where(p => p.Served).ToArray();
        var score = Math.Max(0, Whole(Plan.Sum(p => p.Score) / n - _safetyPenalty * 0.5));
        var punctual = Whole(Plan.Sum(p => p.Punctual) / n / 40 * 100);
        var comfort = Whole(Plan.Sum(p => p.Comfort) / n / 10 * 100);
        var safe = Math.Clamp(100 - _safetyPenalty - Whole(Plan.Sum(p => p.Penalty) / Math.Max(1, n)), 0, 100);
        var medal = 0;
        for (var i = 0; i < MedalAt.Length; i++)
            if (score >= MedalAt[i]) medal = i + 1;
        Result = new ServiceResult(score, medal, n, made.Length, punctual, comfort, safe, _faults,
            !Abandoned && made.Length == n && safe == 100 && punctual >= 90,
            made.Length > 0 ? made.Average(p => Math.Abs(p.Error)) : 0, made.Length > 0 ? made.Average(p => Math.Max(0, p.Late)) : 0, Boarded, Fares);
    }

    /// <summary>Euros of a finished service; an abandoned one pays nothing.</summary>
    public int Pay => Result is not { } r || Abandoned ? 0 : Whole(r.Made * (6 + r.Score / 8.0) + r.Medal * 20 + r.Fares) + (r.Faultless ? FaultlessBonus : 0);

    /// <summary>The one medal of the whole service: score, on time, safe (0..3).</summary>
    public static (int Points, int Medal) ServiceMedal(double average, double onTime, double safe, int faults)
    {
        var points = Whole(Math.Max(0, average) * 0.5 + Math.Min(100, onTime) * 0.25 + Math.Min(100, safe) * 0.25 - faults * 5);
        return (points, points >= 85 ? 3 : points >= 65 ? 2 : points >= 45 ? 1 : 0);
    }

    /// <summary>Fixed per halt, so a repeat of the service sees the same travellers.</summary>
    public static int TicketlessOf(int boarding, uint seed)
    {
        if (boarding <= 0) return 0;
        var noise = unchecked((uint)((ulong)seed * 2654435761UL)) % 100 / 100.0;
        return Math.Min(TicketlessMost, Math.Min(boarding, Whole(boarding * TicketlessShare + (noise < 0.5 ? 0 : 0.5))));
    }

    /// <summary>Sells one ticket; only with the doors open at the halt. Unsold rides along for free.</summary>
    public bool SellTicket(double time, bool toFares = true)
    {
        if (Finished || Ticketless <= 0 || !DoorsOpen(time)) return false;
        Ticketless--;
        // sold by the conductor, the money is theirs and not the driver's
        if (toFares) Fares = Math.Floor((Fares + TicketPrice) * 100 + 0.5) / 100;
        _doorsUntil = Math.Min(_opened + SellMostOpen, Math.Max(_doorsUntil, time) + SellSeconds);
        return true;
    }

    public void PressDoors(double time, double speed)
    {
        Notices.Clear();
        if (Finished) { Note("geen_dienst_de_deuren_gaan_vanzelf"); return; }
        var stop = _served;
        if (DoorsOpen(time))
        {
            if (time - _opened < BoardMinimum) { Note("wacht_even_er_stappen_nog_reizigers_in"); return; }
            var early = stop is not null && time < stop.Departure - 12;
            _doorsUntil = time;
            if (early && !stop!.Early)
            {
                stop.Early = true;
                stop.Score = Math.Max(0, stop.Score - EarlyPenalty);
                stop.Punctual = Math.Max(0, stop.Punctual - EarlyPenalty);
                Note("deuren_dicht_maar_voor_de_vertrektijd");
                return;
            }
            Note("deuren_dicht");
            return;
        }
        if (stop is null || speed > StoppedSpeed || Math.Abs(stop.S - _at) > PlatformWindow) { Note("de_deuren_gaan_alleen_open_stilstaand_aan"); return; }
        if (_reopened == stop) { Note("de_deuren_zijn_al_een_keer_open"); return; }
        _reopened = stop;
        _opened = time;
        _doorsUntil = time + 6;
        Note("deuren_open");
    }

    private double Disruptions(double nose, double speed, double time, double delta)
    {
        var limit = double.PositiveInfinity;
        foreach (var g in _disruptions)
        {
            if (g.Passed) continue;
            var to = g.S - nose;
            switch (g.Kind)
            {
                case Kind.Signal or Kind.Branch:
                    var signal = g.Kind == Kind.Signal;
                    if (g.State == State.Waiting && to < (signal ? SignalTrigger : BranchNear) && to > 0)
                    {
                        (g.State, g.TriggeredAt) = (State.Active, time);
                        Note(signal ? "sein_op_rood_voor_je_stop_ervoor" : "tak_op_het_spoor_na_de_zomerbui");
                    }
                    var wait = signal ? SignalWait : BranchWait;
                    if (g.State == State.Active)
                    {
                        if (to < 90 && speed < 1) g.Waited += delta;
                        if (g.Waited >= wait || time - g.TriggeredAt > (signal ? SignalMostRed : BranchMostRed))
                        {
                            g.State = State.Clear;
                            Note(signal ? "het_sein_springt_op_groen" : "de_baanwachter_heeft_de_tak_weggehaald_rijden");
                        }
                    }
                    if (g.State == State.Active)
                    {
                        limit = Math.Min(limit, Math.Sqrt(2 * Brake * Math.Max(0, to - 12)));
                        var standing = to < 90 && speed < 1;
                        var value = Math.Max(0, Whole(standing ? Math.Ceiling(wait - g.Waited) : to));
                        if (g.Board is null || g.BoardValue != value || g.BoardStanding != standing)
                        {
                            (g.BoardValue, g.BoardStanding) = (value, standing);
                            var slug = standing
                                ? signal ? "sein_op_rood_wacht_nog_0_s" : "tak_op_het_spoor_de_baanwachter_ruimt"
                                : signal ? "sein_op_rood_over_0_m_stop" : "tak_op_het_spoor_over_0_m";
                            g.Board = new(JobRules.Lit(slug), [Number(value)]);
                        }
                        Ahead = g.Board;
                    }
                    if (to < -2)
                    {
                        g.Passed = true;
                        if (g.State == State.Active) Fault(signal ? SignalPenalty : BranchPenalty, signal ? "sein_op_rood_genegeerd_veiligheidsfout" : "tak_op_het_spoor_genegeerd_veiligheidsfout");
                    }
                    break;
                case Kind.Crossing:
                    if (g.State == State.Waiting && to < CrossingNear && to > 0) { g.State = State.Active; Note("de_slagbomen_van_de_overweg_gaan_dicht"); }
                    if (g.State == State.Active)
                    {
                        limit = Math.Min(limit, CrossingLimit);
                        if (to < 0 && speed > CrossingLimit + 2) g.TooFast = true;
                    }
                    if (to < -2)
                    {
                        g.Passed = true;
                        if (g.TooFast) Fault(CrossingPenalty, "te_hard_door_de_overweg_veiligheidsfout");
                    }
                    break;
                case Kind.Heat:
                    if (g.State == State.Waiting && to < HeatNear && to > -HeatLength) { g.State = State.Active; Note("hitte_de_rails_zetten_uit_rustig_aan"); }
                    if (g.State == State.Active)
                    {
                        limit = Math.Min(limit, HeatLimit);
                        if (to < 0 && speed > HeatLimit + 2) g.TooFast = true;
                    }
                    if (to < -HeatLength)
                    {
                        g.Passed = true;
                        if (g.TooFast) Fault(HeatPenalty, "te_hard_over_het_hete_spoor_veiligheidsfout");
                    }
                    break;
            }
        }
        return limit;
    }
}
