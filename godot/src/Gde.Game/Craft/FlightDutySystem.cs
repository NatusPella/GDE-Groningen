using Gde.Activities;
using Gde.Aviation;
using Gde.Challenge;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game.Craft;

public sealed record StartFlightDuty(PlayerId Player) : ICommand;

public sealed record StopFlightDuty(PlayerId Player) : ICommand;

/// <summary>The stop flown to now; Index counts from 0, the last one is the field to land on.</summary>
public sealed record FlightDutyLeg(PlayerId Player, TextKey From, TextKey To, double X, double Y, double Height, int Index, int Count) : IEvent;

public sealed record FlightDutySaid(PlayerId Player, TextKey Text) : IEvent;

/// <summary>Medal 0 is no medal. Flown is false for a flight that was stopped, crashed or missed the field.</summary>
public sealed record FlightDutyEnded(PlayerId Player, bool Flown, int Medal, int Points, long Earned) : IEvent;

/// <summary>A field of the flight duty; Name is a text key.</summary>
public sealed record DutyField(string Id, Strip Strip)
{
    public TextKey Name => new("craft.duty.field." + Id);
    public Spot Middle => Strip.Point(Strip.Length / 2);
}

/// <summary>
/// The Vluchtdienst of game/js/activities.js (arcadeplane.js, simdienst.js, luchtverkeer.js): from the field the
/// plane stands on through two gates to a landing on another field, against the clock. Every player flies an own
/// one in the plane they pilot. Not saved. Must tick after <see cref="VehicleSystem"/>.
/// </summary>
public sealed class FlightDutySystem(Strip[] strips, VehicleSystem vehicles, IWallet? wallet = null) : ISystem
{
    public const double Reach = 420, GateRadius = 220, GateSpeed = 62, GateHeight = 120, HeightMargin = 60, FieldRadius = 320;
    private const double Cruise = 48, MaxSpeed = 70, SpeedMargin = 8, OnTime = 30, Margin = 14, SoftSink = 4, StandStill = 3;
    private const int LandingBonus = 4, ChecklistBonus = 3, FieldStop = 40;
    private static readonly double[] GateShare = [0.35, 0.7], MedalAt = [55, 75, 92];
    private static readonly long[] Money = [0, 110, 150, 190];
    private static readonly int[] Xp = [2, 14, 20, 26];

    private readonly record struct Halt(double X, double Y, double Radius, double MaxSpeed, bool Field, double Due);

    private sealed class Duty
    {
        public required PlayerId Player;
        public required EntityId Vehicle;
        public required DutyField From, To;
        public required Halt[] Halts;
        public int Next, Made, InTime;
        public bool Exam, HardOnTour;
        public int Landings;
        public double Time, TooFast, Sink;
        public bool Near, WasOnGround = true, Judged, Checked, Landed, Soft;
    }

    private readonly List<Duty> _duties = [];
    private readonly DutyField[] _fields = [.. strips.Select(s => new DutyField(s.Id, s))];

    public string Key => "craft.duty";

    /// <summary>Counts the duties and judges the exam flight.</summary>
    public AviationSystem? Aviation { get; set; }

    /// <summary>The player's own difficulty: the time margin and the medal thresholds.</summary>
    public Func<PlayerId, DifficultyOptions>? Options { get; set; }

    /// <summary>Somebody busy otherwise (a lesson) cannot take a duty.</summary>
    public Func<PlayerId, bool>? Busy { get; set; }

    public bool Flying(PlayerId player) => Find(player) is not null;

    /// <summary>The field a duty can start from here, or null.</summary>
    public DutyField? FieldAt(double x, double y)
    {
        var field = Nearest(x, y, null);
        if (field is null) return null;
        var s = field.Strip;
        var along = Math.Clamp((x - s.X) * Math.Cos(s.Heading) + (y - s.Y) * Math.Sin(s.Heading), 0, s.Length);
        var on = s.Point(along);
        return Distance(on.X, on.Y, x, y) <= Reach ? field : null;
    }

    /// <summary>Home is Eelde: from there to the nearest other field, from anywhere else back home.</summary>
    public DutyField? Destination(DutyField from)
    {
        if (from.Id != "eelde" && Array.Find(_fields, f => f.Id == "eelde") is { } home) return home;
        var middle = from.Middle;
        return Nearest(middle.X, middle.Y, from);
    }

    private DutyField? Nearest(double x, double y, DutyField? not)
    {
        DutyField? best = null;
        var near = double.MaxValue;
        foreach (var f in _fields)
        {
            var m = f.Middle;
            if (f != not && Distance(m.X, m.Y, x, y) is var d && d < near) (best, near) = (f, d);
        }
        return best;
    }

    private static double Distance(double ax, double ay, double bx, double by) => Math.Sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

    private Duty? Find(PlayerId player)
    {
        foreach (var d in _duties)
            if (d.Player == player) return d;
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartFlightDuty start: Start(start.Player, context); break;
            case StopFlightDuty stop when Find(stop.Player) is { } duty: End(duty, false, context); break;
        }
    }

    private void Start(PlayerId player, SimContext context)
    {
        if (context.Find(player) is null || Find(player) is not null || Busy?.Invoke(player) == true) return;
        if (vehicles.VehicleOf(player) is not { Spec.Family: VehicleFamily.Plane, OnGround: true, Disabled: false, Wrecked: false } v
            || v.Driver != player) return;
        if (FieldAt(v.X, v.Y) is not { } from || Destination(from) is not { } to)
        {
            context.Publish(new FlightDutySaid(player, new TextKey("craft.duty.nofield")));
            return;
        }
        var (a, b) = (from.Middle, to.Middle);
        var factor = Options?.Invoke(player).TimeFactor ?? 1;
        // an easier level flies through wider gates (assist.js)
        var wide = Math.Max(1, Options?.Invoke(player).TargetFactor ?? 1);
        ExamHalt[]? exam = null;
        if (Aviation?.CountDuty(player, from.Id == ExamFlight.Home) == true)
            exam = ExamFlight.Route([.. _fields.Select(f => new ExamField(f.Id, f.Middle.X, f.Middle.Y))]);
        if (exam is not null) to = from;
        var halts = new Halt[exam?.Length ?? GateShare.Length + 1];
        var time = 0.0;
        var (px, py) = (double.NaN, double.NaN);
        for (var i = 0; i < halts.Length; i++)
        {
            double x, y;
            bool gate;
            if (exam is not null) (x, y, gate) = (exam[i].X, exam[i].Y, !exam[i].Field);
            else
            {
                gate = i < GateShare.Length;
                (x, y) = gate ? (a.X + (b.X - a.X) * GateShare[i], a.Y + (b.Y - a.Y) * GateShare[i]) : (b.X, b.Y);
            }
            if (i > 0) time += Math.Max(6, Distance(px, py, x, y) / Cruise);
            halts[i] = gate ? new Halt(x, y, GateRadius * wide, GateSpeed, false, time + Margin * factor * (i + 1))
                : new Halt(x, y, FieldRadius, double.MaxValue, true, time + Margin * factor * (i + 1));
            (px, py) = (x, y);
            // a landing and a take-off on the way cost time too
            if (!gate && i < halts.Length - 1) time += FieldStop;
        }
        var duty = new Duty { Player = player, Vehicle = v.Id, From = from, To = to, Halts = halts, Exam = exam is not null };
        _duties.Add(duty);
        context.Publish(new FlightDutySaid(player, Tower("leave", from.Id)));
        if (duty.Exam) context.Publish(new FlightDutySaid(player, new TextKey("aviation.exam.start")));
        Announce(duty, context);
    }

    // the tower of the field (luchtverkeer.js): the same line for the same field every time
    private static TextKey Tower(string kind, string field)
    {
        var hash = 0x811c9dc5u;
        foreach (var c in field) hash = (hash ^ c) * 0x01000193u;
        return new TextKey($"craft.duty.{kind}.{(hash ^ (kind == "leave" ? 0x5bd1u : 0x9e37u)) % 5}");
    }

    private static void Announce(Duty d, SimContext context)
    {
        var h = d.Halts[d.Next];
        context.Publish(new FlightDutyLeg(d.Player, d.From.Name, d.To.Name, h.X, h.Y, h.Field ? 0 : GateHeight, d.Next, d.Halts.Length));
    }

    public void Tick(SimContext context)
    {
        for (var i = _duties.Count - 1; i >= 0; i--)
        {
            var d = _duties[i];
            var v = vehicles.Find(d.Vehicle);
            if (v is null || context.Find(d.Player) is not { Connected: true } || v.Driver != d.Player || v.Disabled || v.Wrecked)
            {
                End(d, false, context);
                continue;
            }
            Step(d, v, context);
        }
    }

    private void Step(Duty d, Vehicle v, SimContext context)
    {
        d.Time += context.Delta;
        if (v.OnGround && !d.WasOnGround) (d.Landed, d.Soft) = (true, d.Sink <= SoftSink);
        d.WasOnGround = v.OnGround;
        // the vertical speed is gone once the plane stands, so remember it from the air
        d.Sink = v.OnGround ? 0 : -v.VerticalSpeed;
        if (!v.OnGround)
        {
            d.Landed = false;
            // the checklist is judged once, when the plane leaves the runway
            if (!d.Judged) (d.Judged, d.Checked) = (true, v.Input.Flaps <= 1 && v.Input.GearDown && Math.Abs(v.Roll) < 0.2);
        }
        var speed = Math.Abs(v.Speed);
        if (speed > MaxSpeed + SpeedMargin) d.TooFast += context.Delta;
        var h = d.Halts[d.Next];
        var away = Distance(h.X, h.Y, v.X, v.Y);
        // on the way the exam only asks to be on the ground; the last field asks to stand still
        var stop = d.Next == d.Halts.Length - 1 ? StandStill : double.MaxValue;
        var level = h.Field ? v.OnGround && speed <= stop : Math.Abs(v.Z - GateHeight) <= HeightMargin;
        if (away <= h.Radius && speed <= h.MaxSpeed && level)
        {
            d.Made++;
            if (h.Field)
            {
                d.Landings++;
                if (!d.Soft) d.HardOnTour = true;
            }
            if (Math.Abs(d.Time - h.Due) <= OnTime) d.InTime++;
            Advance(d, context);
        }
        else if (away <= h.Radius * 2) d.Near = true;
        // past a gate without going through it: it does not count, the flight goes on
        // an exam landing waits: a circuit to the runway swings wide
        else if (d.Near && away > h.Radius * 2.5 && !(d.Exam && h.Field))
        {
            context.Publish(new FlightDutySaid(d.Player, new TextKey("craft.duty.missed")));
            Advance(d, context);
        }
    }

    private void Advance(Duty d, SimContext context)
    {
        d.Near = false;
        if (++d.Next < d.Halts.Length)
        {
            if (d.Next == d.Halts.Length - 1) context.Publish(new FlightDutySaid(d.Player, Tower("approach", d.To.Id)));
            Announce(d, context);
        }
        else End(d, d.Landed, context);
    }

    private void End(Duty d, bool flown, SimContext context)
    {
        _duties.Remove(d);
        var total = d.Halts.Length;
        var safe = Math.Clamp(1 - d.TooFast / Math.Max(10, d.Time), 0, 1);
        var points = 55.0 * d.Made / total + (d.Made > 0 ? 25.0 * d.InTime / d.Made : 0) + 15 * safe
            + (d.Landed && d.Soft ? LandingBonus : 0) + (d.Checked ? ChecklistBonus : 0);
        if (!flown) points = Math.Min(points, 40);
        var score = (int)Math.Clamp(Math.Round(points), 0, 100);
        var target = Options?.Invoke(d.Player).TargetFactor ?? 1;
        var medal = MedalAt.Count(at => score >= Math.Round(at / target));
        var earned = flown ? Money[medal] : 0;
        if (earned > 0) wallet?.Earn(d.Player, earned, new TextKey("craft.duty.title"), context);
        if (flown) context.Publish(new ActivityXp(d.Player, "lucht", Xp[medal]));
        context.Publish(new FlightDutyEnded(d.Player, flown, medal, score, earned));
        if (d.Exam) Aviation!.EndExam(d.Player, ExamFlight.Judge(flown, d.Landings, !d.HardOnTour, d.Checked, medal), context);
    }

    public void Reset() => _duties.Clear();
}
