using System.Text.Json;

namespace Gde.Activities;

public sealed record TrackPoint(double X, double Y, double Z = 0, double Nx = 0, double Ny = 0, double R = 0, double Heading = 0, double Speed = 0, bool Grounded = false);
public sealed record TrackStrip(double X, double Y, double Heading, double Length, double Width);
public sealed record TrackBand(double Lo, double Hi);
public sealed record TrackCorridor(TrackPoint A, double Angle, double Length, double Width, TrackPoint? B = null);
public sealed record TrackMill(string Name, double X, double Y, int Side);
public sealed record MillRules(double Dmin, double Dmax, double Ceiling);
public sealed record TrackField(double X, double Y, double Heading, double Length, double Width);
public sealed record TrackGate(double X, double Y, double Nx, double Ny, double Width, double Hi, double Lo);
public sealed record TrackBearing(double Angle);

/// <summary>A lesson's course; the field names are those of game/js/vliegschoolrules.js.</summary>
public sealed record LessonTrack
{
    public required string Kind { get; init; }
    public double Seconds { get; init; }
    public required TrackPoint Start { get; init; }
    public TrackPoint[] Rings { get; init; } = [];
    public double Past { get; init; }
    public TrackPoint? Mark { get; init; }
    public TrackStrip? Strip { get; init; }
    public TrackBand? Band { get; init; }
    public TrackCorridor? Corridor { get; init; }
    public double Safe { get; init; }
    public TrackMill[] Mills { get; init; } = [];
    public MillRules? Limits { get; init; }
    public TrackField? Field { get; init; }
    public TrackGate[] Gates { get; init; } = [];
    public double Margin { get; init; }
    public TrackPoint? Circle { get; init; }
    public double Needed { get; init; }
    public double Target { get; init; }
    public TrackBearing[] Bearings { get; init; } = [];
    public double Hold { get; init; }
    public double PerBearing { get; init; }
}

public sealed record Lesson(string Id, bool Helicopter, double[] Thresholds, LessonTrack Track);

/// <summary>
/// One flight lesson, judged from the aircraft the player flies (game/js/vliegschoolrules.js stap and beoordeel).
/// The game puts the aircraft at the lesson's start when the cue "lesson" arrives.
/// </summary>
public sealed class LessonRun : ActivityRun
{
    private const double BoardingSeconds = 30;
    private readonly Difficulty _difficulty;
    private AircraftState _last;
    private bool _flying, _left, _touched, _hard, _inField, _onRunway;
    private double _time, _waiting, _distance, _after, _within, _covered, _from = double.NaN, _closest = double.PositiveInfinity, _heightAt, _hold, _inside, _bearingTime, _offside;
    private int _side;

    public LessonRun(RunSetup setup)
    {
        Lesson = setup.Data.Lessons[setup.Option];
        _difficulty = setup.Difficulty;
    }

    public Lesson Lesson { get; }
    public LessonTrack Track => Lesson.Track;
    /// <summary>Index of the next ring, mill, gate or bearing.</summary>
    public int Next { get; private set; }
    public int Good { get; private set; }
    public int Missed { get; private set; }
    public double Time => _time;
    private int _medal;
    public override int? Medal => _medal;

    public static bool Valid(ActivityData data, int option) => option >= 0 && option < data.Lessons.Length;

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        if (context.World.Aircraft(context.Player) is not { } c || c.Helicopter != Lesson.Helicopter)
        {
            // still walking to the aircraft, or out of it
            if (_waiting == 0) Cue("lesson", 0);
            if ((_waiting += dt) >= BoardingSeconds) Finish(0, failed: true);
            return;
        }
        if (!_flying)
        {
            _flying = true;
            _last = c;
        }
        _time += dt;
        if (c.Crashed) { Fail("crashed"); return; }
        Step(c, dt);
        _last = c;
        if (Done || _time < Track.Seconds) return;
        // out of time: some lessons count what was done
        if (Track.Kind is "ringen" or "water" or "slalom" or "opening" or "koers") Judge();
        else Fail("time");
    }

    private void Fail(string why)
    {
        _medal = 0;
        Cue("lesson_failed." + why);
        Finish(0);
    }

    private void Count(bool good)
    {
        if (good) Good++;
        else Missed++;
        Cue(good ? "good" : "miss", Next);
        Next++;
        _closest = double.PositiveInfinity;
    }

    // where the flight path crossed the plane through a gate
    private bool Crossed(AircraftState c, double x, double y, double nx, double ny, double z, out double across, out double dz, out double agl, out int direction)
    {
        across = dz = agl = 0;
        direction = 0;
        var s0 = (_last.X - x) * nx + (_last.Y - y) * ny;
        var s1 = (c.X - x) * nx + (c.Y - y) * ny;
        if (!((s0 < 0 && s1 >= 0) || (s0 > 0 && s1 <= 0))) return false;
        var t = s0 / (s0 - s1);
        var px = _last.X + (c.X - _last.X) * t;
        var py = _last.Y + (c.Y - _last.Y) * t;
        across = (px - x) * -ny + (py - y) * nx;
        dz = _last.Altitude + (c.Altitude - _last.Altitude) * t - z;
        agl = _last.Agl + (c.Agl - _last.Agl) * t;
        direction = s1 > s0 ? 1 : -1;
        return true;
    }

    private static double Far(double x0, double y0, double x1, double y1) => Math.Sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));

    private void Step(AircraftState c, double dt)
    {
        var track = Track;
        switch (track.Kind)
        {
            case "ringen":
            {
                if (Next >= track.Rings.Length) { Judge(); return; }
                var g = track.Rings[Next];
                if (Crossed(c, g.X, g.Y, g.Nx, g.Ny, g.Z, out var across, out var dz, out _, out var direction))
                {
                    var d = Math.Sqrt(across * across + dz * dz);
                    if (direction > 0 && d <= g.R * 4) Count(d <= g.R);
                }
                else if ((c.X - g.X) * g.Nx + (c.Y - g.Y) * g.Ny > track.Past) Count(false);
                if (Next >= track.Rings.Length) Judge();
                break;
            }
            case "landen":
            case "nood":
            {
                if (c.Touchdown && !_touched)
                {
                    _touched = true;
                    _hard = c.HardTouchdown;
                    _onRunway = c.OnRunway;
                    _distance = Far(c.X, c.Y, track.Mark!.X, track.Mark.Y);
                    if (track.Field is { } v)
                    {
                        var (ca, sa) = (Math.Cos(v.Heading), Math.Sin(v.Heading));
                        var u = (c.X - v.X) * ca + (c.Y - v.Y) * sa;
                        var w = -(c.X - v.X) * sa + (c.Y - v.Y) * ca;
                        _inField = Math.Abs(u) <= v.Length / 2 + 15 && Math.Abs(w) <= v.Width / 2 + 8;
                    }
                }
                if (_touched && (_after += dt) > 2) Judge();
                break;
            }
            case "water":
            {
                var a = track.Corridor!;
                var (ux, uy) = (Math.Cos(a.Angle), Math.Sin(a.Angle));
                var along = (c.X - a.A.X) * ux + (c.Y - a.A.Y) * uy;
                var across = -(c.X - a.A.X) * uy + (c.Y - a.A.Y) * ux;
                if (double.IsNaN(_from) && along >= 0 && along <= a.Length && Math.Abs(across) <= a.Width) _from = along;
                if (double.IsNaN(_from)) return;
                var step = Math.Max(0, Math.Min(along, a.Length) - _from);
                if (step > 0 && c.Agl >= track.Band!.Lo && c.Agl <= track.Band.Hi) _within += step;
                _from = Math.Max(_from, Math.Min(along, a.Length));
                if (c.Agl < track.Safe) Fail("water");
                else if (Math.Abs(across) > a.Width + 40) Fail("course");
                else if (along >= a.Length) Judge();
                break;
            }
            case "koers":
            {
                var a = track.Corridor!;
                var (ux, uy) = (Math.Cos(a.Angle), Math.Sin(a.Angle));
                var along = (c.X - a.A.X) * ux + (c.Y - a.A.Y) * uy;
                var across = -(c.X - a.A.X) * uy + (c.Y - a.A.Y) * ux;
                if (double.IsNaN(_from)) _from = Math.Max(0, along);
                var step = Math.Max(0, Math.Min(along, a.Length) - _from);
                _covered += step;
                if (Math.Abs(across) <= a.Width && (track.Band is not { } band || (c.Agl >= band.Lo && c.Agl <= band.Hi))) _within += step;
                _from = Math.Max(_from, Math.Min(along, a.Length));
                if (Math.Abs(across) > a.Width + 120) Fail("course");
                else if (along >= a.Length) Judge();
                break;
            }
            case "slalom":
            {
                if (Next >= track.Mills.Length) { Judge(); return; }
                var mill = track.Mills[Next];
                var d = Far(c.X, c.Y, mill.X, mill.Y);
                if (d < _closest)
                {
                    _closest = d;
                    _side = Math.Sign(Math.Cos(c.Heading) * (mill.Y - c.Y) - Math.Sin(c.Heading) * (mill.X - c.X));
                    _heightAt = c.Agl;
                }
                if (d > _closest + (Lesson.Helicopter ? 30 : 45) && _closest < 900)
                    Count(_side == mill.Side && _closest >= track.Limits!.Dmin && _closest <= track.Limits.Dmax && _heightAt <= track.Limits.Ceiling);
                if (Next >= track.Mills.Length) Judge();
                break;
            }
            case "opening":
            {
                if (Next >= track.Gates.Length) { Judge(); return; }
                var g = track.Gates[Next];
                var d = Far(c.X, c.Y, g.X, g.Y);
                _closest = Math.Min(_closest, d);
                if (Crossed(c, g.X, g.Y, g.Nx, g.Ny, 0, out var across, out _, out var agl, out _))
                {
                    if (Math.Abs(across) <= 200)
                        Count(Math.Abs(across) <= g.Width / 2 - track.Margin && agl <= g.Hi && agl >= g.Lo);
                }
                else if (_closest < 320 && d > _closest + 90) Count(false);
                if (Next >= track.Gates.Length) Judge();
                break;
            }
            case "hoveren":
            {
                var ring = track.Circle!;
                var still = Far(c.X, c.Y, ring.X, ring.Y) <= ring.R && c.Speed < 3.5 && c.Agl >= track.Band!.Lo && c.Agl <= track.Band.Hi && !c.OnGround;
                _inside = still ? _inside + dt : Math.Max(0, _inside - dt * 1.5);
                if (_inside >= track.Needed) Judge();
                break;
            }
            case "opstijgen":
            {
                var s = track.Strip!;
                var across = Math.Abs(-(c.X - s.X) * Math.Sin(s.Heading) + (c.Y - s.Y) * Math.Cos(s.Heading));
                if (c.OnGround && !_left)
                {
                    _offside = Math.Max(_offside, across);
                    if (across > s.Width / 2 + 6) Fail("runway");
                    return;
                }
                _left = true;
                _offside = Math.Max(_offside, Math.Min(across, 60) * 0.5);
                if (c.OnGround) Fail("ground");
                else if (c.Agl >= track.Target) Judge();
                break;
            }
            case "peiling":
            {
                if (Next >= track.Bearings.Length) { Judge(); return; }
                _bearingTime += dt;
                var off = Math.Abs(Math.IEEERemainder(c.Heading - track.Bearings[Next].Angle, Math.Tau));
                _hold = off <= track.Margin ? _hold + dt : Math.Max(0, _hold - dt * 2);
                if (_hold >= track.Hold || _bearingTime >= track.PerBearing)
                {
                    Count(_hold >= track.Hold);
                    _hold = _bearingTime = 0;
                }
                if (Next >= track.Bearings.Length) Judge();
                break;
            }
        }
    }

    private static int Tier(double value, double[] limits)
    {
        var medal = 0;
        for (var i = 0; i < limits.Length; i++)
            if (value >= limits[i]) medal = i + 1;
        return medal;
    }

    private void Judge()
    {
        var factor = Difficulties.Target(_difficulty);
        var track = Track;
        var limits = Array.ConvertAll(Lesson.Thresholds, v => track.Kind == "hoveren" ? v * factor : v >= 1 ? Math.Round(v / factor) : v / factor);
        var medal = 0;
        var points = 0.0;
        switch (track.Kind)
        {
            case "ringen": medal = Tier(Good, limits); points = Good * 100; break;
            case "slalom": medal = Tier(Good, limits); points = Good * 250; break;
            case "opening": medal = Tier(Good, limits); points = Good * 300; break;
            case "peiling": medal = Tier(Good, limits); points = Good * 250; break;
            case "water":
            case "koers":
                var share = track.Corridor!.Length > 0 ? _within / track.Corridor.Length : 0;
                medal = Tier(share, limits);
                points = Math.Round(share * 1000);
                break;
            case "landen" when _touched:
            {
                var heli = Lesson.Helicopter;
                var ok = heli ? _distance <= track.Mark!.R * factor + 1.5 : _onRunway;
                var (gold, silver) = heli ? (2.5 * factor, 5 * factor) : (25 * factor, 60 * factor);
                if (ok) medal = 1;
                if (ok && ((!_hard && _distance <= silver) || _distance <= gold)) medal = 2;
                if (ok && !_hard && _distance <= gold) medal = 3;
                points = Math.Max(0, Math.Round(1000 - _distance * (heli ? 50 : 8) + (_hard ? 0 : 200)));
                break;
            }
            case "nood" when _touched && _inField:
                medal = _hard ? 1 : _distance <= track.Mark!.R * factor ? 3 : 2;
                points = Math.Round(600 + (_hard ? 0 : 200) + Math.Max(0, 200 - _distance));
                break;
            case "hoveren":
                // limits are seconds here: faster is better
                for (var i = 0; i < limits.Length; i++)
                    if (_time <= limits[i]) medal = i + 1;
                points = Math.Max(0, Math.Round(1000 - _time * 8));
                break;
            case "opstijgen":
                medal = _offside <= 4 && _time <= 30 * factor ? 3 : _offside <= 8 * factor ? 2 : 1;
                points = Math.Max(0, Math.Round(1000 - _offside * 20 - _time * 5));
                break;
        }
        _medal = medal;
        Finish(points);
    }
}
