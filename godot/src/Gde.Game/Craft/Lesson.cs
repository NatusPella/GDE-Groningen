using Gde.Core;

namespace Gde.Game.Craft;

/// <summary>A ring, a gap between buildings or a mill; (Nx, Ny) is the direction to pass it.</summary>
public readonly record struct Gate(double X, double Y, double Z, double Nx, double Ny, double Size, double High = 0, double Low = 0);

/// <summary>What the aircraft of a lesson does right now.</summary>
public readonly record struct Sample(double X, double Y, double Z, double Agl, double Speed, double Heading, bool OnGround,
    Touchdown Touchdown, bool Crashed, bool OnRunway, double Roll = 0);

public enum Touchdown { None, Soft, Hard }

public enum LessonPhase { Flying, Done, Failed }

/// <summary>Something the instructor says, with a number to fill in.</summary>
public readonly record struct Feedback(TextKey Text, int Value = 0);

public sealed record LessonResult(int Medal, int Points);

/// <summary>
/// One flown lesson: the course built from the measured places, what has been passed and the verdict
/// (game/js/vliegschoolrules.js and vliegbasis.js). No engine, no world.
/// </summary>
public sealed class Lesson
{
    private const double PlaneRing = 26, HeliRing = 11, PlaneSpeed = 45, TakeoffHeight = 60, BearingMargin = 0.17, BearingHold = 2.5, BearingTime = 45;
    private static readonly double[] Bearings = [-90, 90, 0, 180];

    public required LessonDef Def { get; init; }
    public Gate[] Gates { get; private init; } = [];
    public double StartX { get; private set; }
    public double StartY { get; private set; }
    public double StartZ { get; private set; }
    public double StartHeading { get; private set; }
    public double StartSpeed { get; private set; }
    public bool StartsOnGround { get; private set; }
    /// <summary>Marking to land on, field to reach or circle to hover over.</summary>
    public double MarkX { get; private set; }
    public double MarkY { get; private set; }
    public double MarkRadius { get; private set; }
    public double MarkZ { get; private set; }
    /// <summary>Corridor of the course and water lessons: start, direction, length and half width.</summary>
    public double LineX { get; private set; }
    public double LineY { get; private set; }
    public double LineHeading { get; private set; }
    public double LineLength { get; private set; }
    public double LineWidth { get; private set; }
    public double BandLow { get; private set; }
    public double BandHigh { get; private set; }
    public Strip? Runway { get; private set; }
    public FieldDef? Field { get; private set; }

    public LessonPhase Phase { get; private set; }
    public TextKey Reason { get; private set; }
    public double Time { get; private set; }
    public int Index { get; private set; }
    public int Good { get; private set; }
    public double Inside { get; private set; }
    public double Held { get; private set; }
    public bool Landed { get; private set; }
    public double TouchdownDistance { get; private set; }
    public Touchdown Landing { get; private set; }

    private bool _touchedRunway, _inField, _hasPrevious, _lifted, _saidGas, _saidRotate, _overWater;
    private double _px, _py, _pz, _after, _previousAlong, _hintAt, _bearingTime, _closest = double.PositiveInfinity, _side, _heightThere;

    public int Total => Def.Kind == LessonKind.Bearing ? Bearings.Length : Gates.Length;

    private static double Angle(double a) => Math.IEEERemainder(a, Math.Tau);

    private static double Toward(double ax, double ay, double bx, double by) => Math.Atan2(by - ay, bx - ax);

    /// <summary>Null when the lesson cannot be flown with these places.</summary>
    public static Lesson? Build(LessonDef def, CraftData data, Func<double, double, double> ground, double wide = 1)
    {
        var plane = def.Aircraft == Aircraft.Plane;
        var strip = data.Strips[0];
        var gates = new List<Gate>();

        void Ringed(ReadOnlySpan<double> turns, ReadOnlySpan<double> heights, double step, double x, double y, double heading)
        {
            var size = (plane ? PlaneRing : HeliRing) * wide;
            for (var i = 0; i < turns.Length; i++)
            {
                heading += turns[i];
                x += Math.Cos(heading) * step;
                y += Math.Sin(heading) * step;
                gates.Add(new Gate(x, y, ground(x, y) + heights[i], Math.Cos(heading), Math.Sin(heading), size));
            }
        }

        var from = strip.Point(40);
        switch (def.Kind)
        {
            case LessonKind.Rings:
                if (plane) Ringed([0, 0.35, -0.35, 0.35, -0.5, 0.5, -0.35, 0], [70, 90, 110, 90, 70, 60, 80, 100], 380, from.X, from.Y, strip.Heading);
                else Ringed([0, 0.6, -0.6, 0.6, -0.9, 0.9, -0.6], [26, 30, 38, 30, 26, 30, 36], 170, from.X, from.Y, strip.Heading);
                break;
            case LessonKind.Circuit:
                Span<double> turns = stackalloc double[12];
                turns.Fill(-0.52);
                Ringed(turns, [80, 90, 100, 110, 100, 90, 80, 90, 100, 110, 100, 90], 330, from.X, from.Y, strip.Heading);
                break;
            case LessonKind.Slalom:
                if (data.Mills.Length < def.Mills) return null;
                for (var i = 0; i < def.Mills; i++) gates.Add(new Gate(data.Mills[i].X, data.Mills[i].Y, ground(data.Mills[i].X, data.Mills[i].Y), 0, 0, i % 2 == 0 ? 1 : -1));
                break;
            case LessonKind.Gap:
                if (data.Gaps.Length < 3) return null;
                for (var i = 0; i < 3; i++)
                {
                    var g = data.Gaps[i];
                    gates.Add(new Gate(g.X, g.Y, ground(g.X, g.Y), g.Nx, g.Ny, g.Width * wide, g.Height, def.Low));
                }
                break;
        }

        var lesson = new Lesson { Def = def, Gates = [.. gates] };

        void Start(double x, double y, double heading, double agl, double speed)
        {
            (lesson.StartX, lesson.StartY, lesson.StartZ) = (x, y, ground(x, y) + agl);
            (lesson.StartHeading, lesson.StartSpeed) = (heading, speed);
        }

        switch (def.Kind)
        {
            case LessonKind.Takeoff:
                var head = strip.Point(6);
                Start(head.X, head.Y, strip.Heading, 0, 0);
                lesson.StartsOnGround = true;
                lesson.Runway = strip;
                break;
            case LessonKind.Course:
                var begin = strip.Point(plane ? 40 : 60);
                (lesson.LineX, lesson.LineY, lesson.LineHeading, lesson.LineLength, lesson.LineWidth) = (begin.X, begin.Y, strip.Heading, def.Length, def.Width);
                if (def.Band is [var lo, var hi]) (lesson.BandLow, lesson.BandHigh) = (lo, hi);
                Start(begin.X, begin.Y, strip.Heading, plane ? 100 : 20, plane ? PlaneSpeed : 0);
                break;
            case LessonKind.Bearing:
                Start(from.X, from.Y, strip.Heading, 110, PlaneSpeed);
                break;
            case LessonKind.Circuit:
                Start(from.X, from.Y, strip.Heading, 90, PlaneSpeed);
                break;
            case LessonKind.Rings:
                Start(from.X, from.Y, strip.Heading, plane ? 90 : 28, plane ? PlaneSpeed : 0);
                break;
            case LessonKind.Landing when plane:
                var mark = strip.Point(strip.Length * 0.35);
                (lesson.MarkX, lesson.MarkY, lesson.MarkRadius, lesson.MarkZ) = (mark.X, mark.Y, 30, ground(mark.X, mark.Y));
                var approach = strip.Point(-1400);
                Start(approach.X, approach.Y, strip.Heading, 140, 40);
                lesson.Runway = strip;
                break;
            case LessonKind.Landing:
                var pad = data.Pad;
                (lesson.MarkX, lesson.MarkY, lesson.MarkRadius, lesson.MarkZ) = (pad.X, pad.Y, Math.Max(5, pad.Radius), ground(pad.X, pad.Y));
                var back = strip.Heading + Math.PI;
                double sx = pad.X + Math.Cos(back) * 260, sy = pad.Y + Math.Sin(back) * 260;
                Start(sx, sy, Toward(sx, sy, pad.X, pad.Y), 55, 0);
                break;
            case LessonKind.Spot:
                if (data.Fields.Length == 0) return null;
                var spot = data.Fields[0];
                (lesson.MarkX, lesson.MarkY, lesson.MarkRadius, lesson.MarkZ) = (spot.X, spot.Y, 6, ground(spot.X, spot.Y));
                Away(spot, 320, 45);
                break;
            case LessonKind.Hover:
                if (data.Fields.Length == 0) return null;
                var circle = data.Fields[0];
                (lesson.MarkX, lesson.MarkY, lesson.MarkRadius, lesson.MarkZ) = (circle.X, circle.Y, def.Radius, ground(circle.X, circle.Y));
                (lesson.BandLow, lesson.BandHigh) = (4, 30);
                Away(circle, 220, 40);
                break;
            case LessonKind.Water:
                if (data.Water.Length == 0 || def.Band is not [var low, var high]) return null;
                var w = data.Water[0];
                var run = Toward(w.Ax, w.Ay, w.Bx, w.By);
                (lesson.LineX, lesson.LineY, lesson.LineHeading) = (w.Ax, w.Ay, run);
                lesson.LineLength = Math.Sqrt((w.Bx - w.Ax) * (w.Bx - w.Ax) + (w.By - w.Ay) * (w.By - w.Ay));
                (lesson.LineWidth, lesson.BandLow, lesson.BandHigh) = (Math.Min(def.Width, w.HalfWidth), low, high);
                Start(w.Ax - Math.Cos(run) * 500, w.Ay - Math.Sin(run) * 500, run, plane ? 45 : 18, plane ? PlaneSpeed : 0);
                break;
            case LessonKind.Slalom:
                var first = strip.Point(40);
                Start(first.X, first.Y, Toward(data.Eelde.X, data.Eelde.Y, lesson.Gates[0].X, lesson.Gates[0].Y), plane ? 100 : 40, plane ? PlaneSpeed : 0);
                break;
            case LessonKind.Emergency:
                if (data.Fields.Length <= def.Field) return null;
                var v = data.Fields[def.Field];
                lesson.Field = v;
                (lesson.MarkX, lesson.MarkY, lesson.MarkRadius, lesson.MarkZ) = (v.X, v.Y, plane ? 60 : 18, ground(v.X, v.Y));
                if (plane)
                {
                    double ca = Math.Cos(v.Heading), sa = Math.Sin(v.Heading);
                    var dir = (data.Eelde.X - v.X) * ca + (data.Eelde.Y - v.Y) * sa >= 0 ? -1 : 1;
                    Start(v.X - ca * dir * 1600 - sa * 110, v.Y - sa * dir * 1600 + ca * 110, Math.Atan2(sa * dir, ca * dir), 190, 40);
                }
                else Away(v, 700, 100);
                break;
            case LessonKind.Gap:
                var g0 = lesson.Gates[0];
                var through = Math.Atan2(g0.Ny, g0.Nx);
                var d = plane ? 700 : 260;
                Start(g0.X - Math.Cos(through) * d, g0.Y - Math.Sin(through) * d, through, plane ? 35 : 20, plane ? PlaneSpeed : 0);
                break;
        }
        return lesson;

        void Away(FieldDef f, double distance, double agl)
        {
            var toEelde = Toward(f.X, f.Y, data.Eelde.X, data.Eelde.Y);
            Start(f.X + Math.Cos(toEelde) * distance, f.Y + Math.Sin(toEelde) * distance, toEelde + Math.PI, agl, 0);
        }
    }

    /// <summary>The next place to fly to, for the arrow on the board; null when there is none.</summary>
    public (double X, double Y, double Z)? Target() => Def.Kind switch
    {
        LessonKind.Rings or LessonKind.Circuit or LessonKind.Slalom or LessonKind.Gap =>
            Index < Gates.Length ? (Gates[Index].X, Gates[Index].Y, Gates[Index].Z) : null,
        LessonKind.Water when !_overWater => (LineX, LineY, StartZ),
        LessonKind.Water or LessonKind.Course => (LineX + Math.Cos(LineHeading) * LineLength, LineY + Math.Sin(LineHeading) * LineLength, StartZ),
        LessonKind.Landing or LessonKind.Spot or LessonKind.Emergency or LessonKind.Hover => (MarkX, MarkY, MarkZ),
        _ => null,
    };

    /// <summary>The heading asked for in the bearing lesson.</summary>
    public double WantedHeading => StartHeading + Bearings[Math.Min(Index, Bearings.Length - 1)] * Math.PI / 180;

    private void Finish(TextKey reason)
    {
        if (Phase == LessonPhase.Flying) (Phase, Reason) = (LessonPhase.Done, reason);
    }

    private void Fail(TextKey reason)
    {
        if (Phase == LessonPhase.Flying) (Phase, Reason) = (LessonPhase.Failed, reason);
    }

    private static void Say(List<Feedback> says, TextKey text, int value = 0) => says.Add(new Feedback(text, value));

    public void Step(in Sample c, double dt, List<Feedback> says)
    {
        if (Phase != LessonPhase.Flying) return;
        Time += dt;
        if (c.Crashed) { Fail(new TextKey("craft.end.crash")); return; }
        var done = new TextKey("craft.end.done");
        switch (Def.Kind)
        {
            case LessonKind.Rings or LessonKind.Circuit: Rings(c, says); break;
            case LessonKind.Gap: Gaps(c, says); break;
            case LessonKind.Slalom: Slalom(c, says); break;
            case LessonKind.Takeoff: Takeoff(c, says); break;
            case LessonKind.Course: Course(c, says); break;
            case LessonKind.Water: Water(c, says); break;
            case LessonKind.Bearing:
                _bearingTime += dt;
                if (_bearingTime <= dt) Say(says, new TextKey("craft.feedback.bearing"), Compass.Degrees(WantedHeading));
                Held = Math.Abs(Angle(c.Heading - WantedHeading)) <= BearingMargin && Math.Abs(c.Roll) < 0.3 ? Held + dt : Math.Max(0, Held - dt * 2);
                if (Held < BearingHold && _bearingTime < BearingTime) break;
                if (Held >= BearingHold) { Good++; Say(says, new TextKey("craft.feedback.bearing_held")); }
                else Say(says, new TextKey("craft.feedback.bearing_lost"));
                Index++;
                Held = _bearingTime = 0;
                if (Index >= Bearings.Length) Finish(done);
                break;
            case LessonKind.Landing or LessonKind.Spot or LessonKind.Emergency:
                if (c.Touchdown != Touchdown.None && !Landed)
                {
                    Landed = true;
                    Landing = c.Touchdown;
                    _touchedRunway = c.OnRunway;
                    TouchdownDistance = Math.Sqrt((c.X - MarkX) * (c.X - MarkX) + (c.Y - MarkY) * (c.Y - MarkY));
                    if (Field is { } f)
                    {
                        double ca = Math.Cos(f.Heading), sa = Math.Sin(f.Heading);
                        double u = (c.X - f.X) * ca + (c.Y - f.Y) * sa, w = -(c.X - f.X) * sa + (c.Y - f.Y) * ca;
                        _inField = Math.Abs(u) <= f.Length / 2 + 15 && Math.Abs(w) <= f.Width / 2 + 8;
                        Say(says, _inField ? new TextKey("craft.feedback.in_field") : new TextKey("craft.feedback.off_field"));
                    }
                    else Say(says, new TextKey("craft.feedback.landed"), (int)Math.Round(TouchdownDistance));
                }
                if (Landed && (_after += dt) > 2) Finish(done);
                break;
            case LessonKind.Hover:
                var inside = Math.Sqrt((c.X - MarkX) * (c.X - MarkX) + (c.Y - MarkY) * (c.Y - MarkY)) <= MarkRadius
                    && c.Speed < 3.5 && c.Agl >= BandLow && c.Agl <= BandHigh && !c.OnGround;
                Held = inside ? Held + dt : Math.Max(0, Held - dt * 1.5);
                if (Held >= Def.Hold) Finish(done);
                break;
        }
        if (Phase == LessonPhase.Flying && Time >= Def.Time)
        {
            var late = new TextKey("craft.end.time");
            if (Def.Kind is LessonKind.Rings or LessonKind.Circuit or LessonKind.Water or LessonKind.Slalom or LessonKind.Gap or LessonKind.Course)
                Finish(late);
            else Fail(late);
        }
        (_px, _py, _pz, _hasPrevious) = (c.X, c.Y, c.Z, true);
    }

    /// <summary>Where the last movement crossed the plane of a gate.</summary>
    private bool Crossed(in Sample c, in Gate g, out double across, out double dz, out bool forward)
    {
        across = dz = 0;
        forward = false;
        if (!_hasPrevious) return false;
        double s0 = (_px - g.X) * g.Nx + (_py - g.Y) * g.Ny, s1 = (c.X - g.X) * g.Nx + (c.Y - g.Y) * g.Ny;
        if (!(s0 < 0 && s1 >= 0 || s0 > 0 && s1 <= 0)) return false;
        var t = s0 / (s0 - s1);
        across = (_px + (c.X - _px) * t - g.X) * -g.Ny + (_py + (c.Y - _py) * t - g.Y) * g.Nx;
        dz = _pz + (c.Z - _pz) * t - g.Z;
        forward = s1 > s0;
        return true;
    }

    private void Rings(in Sample c, List<Feedback> says)
    {
        var passed = Def.Aircraft == Aircraft.Plane ? 160 : 70;
        for (var guard = 0; guard < 4 && Index < Gates.Length; guard++)
        {
            var g = Gates[Index];
            var crossed = Crossed(c, g, out var across, out var dz, out var forward);
            var d = Math.Sqrt(across * across + dz * dz);
            TextKey text;
            if (crossed && forward && d <= g.Size) { Good++; text = new TextKey("craft.feedback.ring"); }
            else if (crossed && forward && d <= g.Size * 4) text = new TextKey("craft.feedback.ring_wide");
            else if (!crossed && (c.X - g.X) * g.Nx + (c.Y - g.Y) * g.Ny > passed) text = new TextKey("craft.feedback.ring_missed");
            else break;
            Say(says, text, ++Index);
        }
        if (Index >= Gates.Length) Finish(new TextKey("craft.end.done"));
    }

    private void Gaps(in Sample c, List<Feedback> says)
    {
        if (Index < Gates.Length)
        {
            var g = Gates[Index];
            var d = Math.Sqrt((c.X - g.X) * (c.X - g.X) + (c.Y - g.Y) * (c.Y - g.Y));
            _closest = Math.Min(_closest, d);
            if (Crossed(c, g, out var across, out var dz, out _))
            {
                var room = g.Size / 2 - (Def.Aircraft == Aircraft.Plane ? 5.3 : 4.6);
                TextKey text;
                if (Math.Abs(across) > g.Size / 2) text = new TextKey("craft.feedback.gap_building");
                else if (Math.Abs(across) > room) text = new TextKey("craft.feedback.gap_skew");
                else if (dz > g.High || dz < g.Low) text = new TextKey("craft.feedback.gap_height");
                else { Good++; text = new TextKey("craft.feedback.gap_good"); }
                Say(says, text, ++Index);
                _closest = double.PositiveInfinity;
            }
            else if (_closest < 320 && d > _closest + 90)
            {
                Say(says, new TextKey("craft.feedback.gap_missed"), ++Index);
                _closest = double.PositiveInfinity;
            }
        }
        if (Index >= Gates.Length) Finish(new TextKey("craft.end.done"));
    }

    private void Slalom(in Sample c, List<Feedback> says)
    {
        var plane = Def.Aircraft == Aircraft.Plane;
        if (Index < Gates.Length)
        {
            var m = Gates[Index];
            var d = Math.Sqrt((c.X - m.X) * (c.X - m.X) + (c.Y - m.Y) * (c.Y - m.Y));
            if (d < _closest)
            {
                _closest = d;
                _side = Math.Sign(Math.Cos(c.Heading) * (m.Y - c.Y) - Math.Sin(c.Heading) * (m.X - c.X));
                if (_side == 0) _side = 1;
                _heightThere = c.Agl;
            }
            if (d > _closest + (plane ? 45 : 30) && _closest < 900)
            {
                TextKey text;
                if (_side != m.Size) text = new TextKey("craft.feedback.mill_side");
                else if (_closest < (plane ? 28 : 18)) text = new TextKey("craft.feedback.mill_close");
                else if (_closest > (plane ? 170 : 110)) text = new TextKey("craft.feedback.mill_far");
                else if (_heightThere > (plane ? 220 : 130)) text = new TextKey("craft.feedback.mill_high");
                else { Good++; text = new TextKey("craft.feedback.mill_good"); }
                Say(says, text, ++Index);
                _closest = double.PositiveInfinity;
            }
        }
        if (Index >= Gates.Length) Finish(new TextKey("craft.end.done"));
    }

    private void Takeoff(in Sample c, List<Feedback> says)
    {
        var s = Runway!;
        var across = -(c.X - s.X) * Math.Sin(s.Heading) + (c.Y - s.Y) * Math.Cos(s.Heading);
        if (c.OnGround && !_lifted)
        {
            if (c.Speed > 1 && !_saidGas) { _saidGas = true; Say(says, new TextKey("craft.feedback.gas")); }
            if (c.Speed >= 30 && !_saidRotate) { _saidRotate = true; Say(says, new TextKey("craft.feedback.rotate")); }
            if (Math.Abs(across) > s.Width / 2 + 6) Fail(new TextKey("craft.end.off_runway"));
            Inside = Math.Max(Inside, Math.Abs(across));
            return;
        }
        if (!_lifted) { _lifted = true; Say(says, new TextKey("craft.feedback.airborne")); }
        if (c.OnGround) Fail(new TextKey("craft.end.touched"));
        else if (c.Agl >= TakeoffHeight) Finish(new TextKey("craft.end.done"));
        Inside = Math.Max(Inside, Math.Min(Math.Abs(across), 60) * 0.5);
    }

    private (double Along, double Across) OnLine(in Sample c)
    {
        double ux = Math.Cos(LineHeading), uy = Math.Sin(LineHeading), dx = c.X - LineX, dy = c.Y - LineY;
        return (dx * ux + dy * uy, -dx * uy + dy * ux);
    }

    private void Course(in Sample c, List<Feedback> says)
    {
        var (along, across) = OnLine(c);
        if (!_hasPrevious) _previousAlong = Math.Max(0, along);
        var ds = Math.Max(0, Math.Min(along, LineLength) - _previousAlong);
        var banded = BandHigh > 0;
        if (Math.Abs(across) <= LineWidth && (!banded || c.Agl >= BandLow && c.Agl <= BandHigh)) Inside += ds;
        _previousAlong += ds;
        if (Math.Abs(across) > LineWidth + 120) { Fail(new TextKey("craft.end.off_course")); return; }
        if (along >= LineLength) { Finish(new TextKey("craft.end.done")); return; }
        if (Time - _hintAt < 4) return;
        TextKey? hint = banded && c.Agl > BandHigh ? new TextKey("craft.feedback.too_high")
            : banded && c.Agl < BandLow ? new TextKey("craft.feedback.too_low")
            : across > LineWidth ? new TextKey("craft.feedback.go_left")
            : across < -LineWidth ? new TextKey("craft.feedback.go_right")
            : null;
        if (hint is { } say) { _hintAt = Time; Say(says, say); }
    }

    private void Water(in Sample c, List<Feedback> says)
    {
        var (along, across) = OnLine(c);
        if (!_overWater)
        {
            if (along < 0 || along > LineLength || Math.Abs(across) > LineWidth) return;
            _overWater = true;
            _previousAlong = along;
            Say(says, new TextKey("craft.feedback.water_start"));
        }
        var ds = Math.Max(0, Math.Min(along, LineLength) - _previousAlong);
        if (c.Agl >= BandLow && c.Agl <= BandHigh) Inside += ds;
        _previousAlong += ds;
        if (c.Agl < Def.Safe) Fail(new TextKey("craft.end.water"));
        else if (Math.Abs(across) > LineWidth + 40) Fail(new TextKey("craft.end.off_course"));
        else if (along >= LineLength) Finish(new TextKey("craft.end.done"));
        else if (Time - _hintAt >= 4 && (c.Agl > BandHigh + 3 || c.Agl < BandLow))
        {
            _hintAt = Time;
            Say(says, c.Agl < BandLow ? new TextKey("craft.feedback.too_low") : new TextKey("craft.feedback.too_high"));
        }
    }

    private static int Grade(double value, double[] grades, bool lower = false)
    {
        var medal = 0;
        for (var i = 0; i < grades.Length; i++)
            if (lower ? value <= grades[i] : value >= grades[i]) medal = i + 1;
        return medal;
    }

    public LessonResult Verdict()
    {
        int medal = 0, points = 0;
        var heli = Def.Aircraft == Aircraft.Helicopter;
        switch (Def.Kind)
        {
            case LessonKind.Rings or LessonKind.Circuit:
                medal = Grade(Good, Def.Grades);
                points = Good * 100 + (Good == Gates.Length ? Math.Max(0, (int)Math.Round((Def.Time - Time) * 2)) : 0);
                break;
            case LessonKind.Gap: (medal, points) = (Grade(Good, Def.Grades), Good * 300); break;
            case LessonKind.Slalom: (medal, points) = (Grade(Good, Def.Grades), Good * 250); break;
            case LessonKind.Bearing: (medal, points) = (Grade(Good, Def.Grades), Good * 250); break;
            case LessonKind.Water or LessonKind.Course:
                var share = LineLength > 0 ? Inside / LineLength : 0;
                if (Phase == LessonPhase.Done) medal = Grade(share, Def.Grades);
                points = (int)Math.Round(share * 1000);
                break;
            case LessonKind.Takeoff:
                if (Phase == LessonPhase.Done) medal = Inside <= 4 && Time <= 30 ? 3 : Inside <= 8 ? 2 : 1;
                points = Phase == LessonPhase.Done ? Math.Max(0, (int)Math.Round(1000 - Inside * 20 - Time * 5)) : 0;
                break;
            case LessonKind.Landing or LessonKind.Spot when Landed:
                var soft = Landing == Touchdown.Soft;
                double d = TouchdownDistance, gold = heli ? 2.5 : 25, silver = heli ? 5 : 60;
                if (!(heli ? d <= MarkRadius + 1.5 : _touchedRunway)) break;
                medal = soft && d <= gold ? 3 : soft && d <= silver || d <= gold ? 2 : 1;
                points = Math.Max(0, (int)Math.Round(1000 - d * (heli ? 50 : 8) + (soft ? 200 : 0)));
                break;
            case LessonKind.Emergency when Landed && _inField:
                var gentle = Landing == Touchdown.Soft;
                medal = gentle && TouchdownDistance <= MarkRadius ? 3 : gentle ? 2 : 1;
                points = (int)Math.Round(600 + (gentle ? 200 : 0) + Math.Max(0, 200 - TouchdownDistance));
                break;
            case LessonKind.Hover when Phase == LessonPhase.Done:
                (medal, points) = (Grade(Time, Def.Grades, true), Math.Max(0, (int)Math.Round(1000 - Time * 8)));
                break;
        }
        return new LessonResult(Phase == LessonPhase.Failed ? 0 : medal, points);
    }
}
