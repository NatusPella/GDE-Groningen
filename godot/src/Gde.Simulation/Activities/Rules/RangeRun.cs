using Gde.Core;

namespace Gde.Activities;

/// <summary>
/// The driving range (game/js/golfplekken.js): three balls at the flags, closest counts. Press: A yaw from straight ahead,
/// B power, C the deviation of the strike moment, Index the loft. The best ball counts fully, the others half.
/// </summary>
public sealed class RangeRun : ActivityRun
{
    public const int Balls = 3;
    private const double CarryMax = 124, Falloff = 22, CircleBonus = 20, Circle = 5;
    private static readonly int[] Flags = [45, 70, 95, 120];
    private readonly int _offset;
    private readonly List<double> _distances = new(Balls);
    private double _flight;

    public RangeRun(RunSetup setup)
    {
        var hash = 0u;
        foreach (var c in setup.Definition.Id) hash = unchecked(hash * 31 + c);
        _offset = (int)(hash % (uint)Flags.Length);
    }

    public int Thrown => _distances.Count;
    /// <summary>How far the flag of the next ball stands.</summary>
    public int Flag => Flags[(_offset + Thrown) % Flags.Length];

    public static int Points(double distance) =>
        (int)Math.Round(Math.Max(0, 100 * (1 - distance / Falloff)) + (distance <= Circle ? CircleBonus : 0));

    /// <summary>Where a ball lands, in metres ahead and to the right of the tee.</summary>
    public static Spot Land(int hole, double yaw, double power, double deviation, GolfStrike.Loft loft)
    {
        var (turn, share) = GolfStrike.Stroke(deviation);
        var (_, carry) = GolfStrike.Flight(loft);
        var (wx, wy) = GolfStrike.WindPush(hole);
        var heading = Math.Clamp(yaw, -0.6, 0.6) + turn;
        // the wind along and across the line, a gentle push here (the full wind engine is that of pitch & putt)
        var along = (wx * Math.Cos(heading) + wy * Math.Sin(heading)) / GolfStrike.WindGain;
        var across = (-wx * Math.Sin(heading) + wy * Math.Cos(heading)) / GolfStrike.WindGain;
        var metres = Math.Max(1, CarryMax * Math.Clamp(power, 0.05, 1) * carry * share * (1 + along * 0.012));
        var course = heading + across * 0.003;
        return new Spot(Math.Cos(course) * metres, Math.Sin(course) * metres);
    }

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || _flight > 0 || Thrown >= Balls || press.Button != Buttons.Primary || press.B <= 0) return;
        var flag = Flag;
        var at = Land(Thrown, press.A, press.B, press.C, (GolfStrike.Loft)Math.Clamp(press.Index, 0, 2));
        var distance = Math.Sqrt((at.X - flag) * (at.X - flag) + at.Y * at.Y);
        _distances.Add(distance);
        _flight = 0.9 + Math.Sqrt(at.X * at.X + at.Y * at.Y) * 0.03;
        Cue("closest", Math.Round(distance));
        var points = _distances.Select(Points).OrderDescending().ToList();
        Score = points[0] + points.Skip(1).Sum(p => (int)Math.Round(p / 2.0, MidpointRounding.AwayFromZero));
    }

    public override void Tick(in RunContext context)
    {
        if (_flight > 0 && (_flight -= context.Delta) <= 0 && Thrown >= Balls) Finish(Score);
    }
}
