namespace Gde.Activities;

/// <summary>A block, or a mill that slides across the lane with a fixed period, so it is never chance.</summary>
public sealed record MidgetObstacle(double Y, double W, double D, double X = 0, bool Mill = false, double Period = 1, double Range = 0)
{
    public double XAt(double time) => Mill ? Math.Sin(Math.Tau * time / Period) * Range : X;
}

/// <summary>A narrow strip: x across (0 the middle), y along; the ball starts at (0, 0) and the cup lies at (CupX, Length).</summary>
public sealed record MidgetLane(double Width, double Length, int Par, double CupX, MidgetObstacle[] Obstacles);

/// <summary>
/// Six lanes of midget golf (game/js/golfplekken.js). Press: A heading (0 straight ahead, positive to the right), B power.
/// The score is strokes against par; after six strokes the lane is over.
/// </summary>
public sealed class MidgetRun : ActivityRun
{
    public const int MaxStrokes = 6;
    private const double Ball = 0.07, CupRadius = 0.11, DropSpeed = 1.6, MaxSpeed = 7, Friction = 1.1, Dt = 1.0 / 120;
    private readonly MidgetLane[] _lanes;
    private double _clock, _flight;
    private bool _holed;

    public MidgetRun(RunSetup setup) => _lanes = setup.Data.Midget[setup.Definition.Id];

    public int Lane { get; private set; }
    public MidgetLane Current => _lanes[Math.Min(Lane, _lanes.Length - 1)];
    public int Lanes => _lanes.Length;
    public int Strokes { get; private set; }
    public Spot Lie { get; private set; } = new(0, 0);
    /// <summary>Time on the lane, which places the mills.</summary>
    public double Clock => _clock;

    public static (Spot End, bool Holed, double Time) Strike(MidgetLane lane, Spot start, double heading, double power, double time)
    {
        double x = start.X, y = Math.Max(start.Y, Ball), v0 = Math.Clamp(power, 0, 1) * MaxSpeed, t = 0;
        double vx = Math.Sin(heading) * v0, vy = Math.Cos(heading) * v0;
        while (t < 20)
        {
            var v = Math.Sqrt(vx * vx + vy * vy);
            if (v < 0.05) break;
            var scale = Math.Max(0, v - Friction * Dt) / v;
            vx *= scale;
            vy *= scale;
            double nx = x + vx * Dt, ny = y + vy * Dt;
            var half = lane.Width / 2 - Ball;
            if (nx > half) { nx = half; vx = -vx * 0.7; }
            else if (nx < -half) { nx = -half; vx = -vx * 0.7; }
            if (ny < Ball) { ny = Ball; vy = -vy * 0.7; }
            else if (ny > lane.Length + 0.6) { ny = lane.Length + 0.6; vy = -vy * 0.7; }
            foreach (var o in lane.Obstacles)
            {
                var ox = o.XAt(time + t);
                if (Math.Abs(nx - ox) > o.W / 2 + Ball || Math.Abs(ny - o.Y) > o.D / 2 + Ball) continue;
                // bounce along the axis the ball sits least in
                if (o.W / 2 + Ball - Math.Abs(nx - ox) < o.D / 2 + Ball - Math.Abs(ny - o.Y)) { vx = -vx * 0.7; nx = x; }
                else { vy = -vy * 0.7; ny = y; }
            }
            (x, y, t) = (nx, ny, t + Dt);
            if ((x - lane.CupX) * (x - lane.CupX) + (y - lane.Length) * (y - lane.Length) <= CupRadius * CupRadius && Math.Sqrt(vx * vx + vy * vy) <= DropSpeed)
                return (new Spot(lane.CupX, lane.Length), true, t);
        }
        return (new Spot(x, y), false, t);
    }

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || _flight > 0 || press.Button != Buttons.Primary || press.B <= 0) return;
        var (end, holed, time) = Strike(Current, Lie, press.A, press.B, _clock);
        (Lie, _holed, _flight) = (end, holed, Math.Max(0.2, time));
        Strokes++;
        Cue("shot", time);
    }

    public override void Tick(in RunContext context)
    {
        if (Done) return;
        _clock += context.Delta;
        if (_flight <= 0 || (_flight -= context.Delta) > 0) return;
        if (!_holed && Strokes < MaxStrokes) return;
        var taken = _holed ? Strokes : MaxStrokes;
        Score += taken - Current.Par;
        Cue("hole", taken);
        if (_holed && taken == 1) Cue("ace");
        (Strokes, _clock, Lie, _holed) = (0, 0, new Spot(0, 0), false);
        if (++Lane >= _lanes.Length) Finish(Score);
    }
}
