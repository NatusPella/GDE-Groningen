using Gde.Core;

namespace Gde.SideJobs;

/// <summary>The paper round: throw into the letterbox (close and slow is a hit); sometimes the whole stack may go into a paper bin.</summary>
public sealed class PaperRun(SideJobDef def) : JobRun(def)
{
    public const double ThrowRange = 18, BoxRadius = 1, MatRadius = 3, ContainerRadius = 9, StartRadius = 45;

    public enum Status { Open, Box, Mat, Missed, Container }

    private readonly List<WorldPos> _houses = [];
    private readonly List<Status> _status = [];
    private NamedPoint _ward = null!;
    private WorldPos? _container;
    private int _stack, _retries;
    private bool _delivering;
    private double _cooldown;

    public IReadOnlyList<WorldPos> Houses => _houses;
    public IReadOnlyList<Status> State => _status;
    public WorldPos? Container => _container;
    public int Stack => _stack;

    public static double Spread(double distance, double speed) => 0.5 + 0.10 * Math.Clamp(distance, 0, ThrowRange) + 0.12 * Math.Max(0, speed);
    public static Status Landing(double error) => error <= BoxRadius ? Status.Box : error <= MatRadius ? Status.Mat : Status.Missed;
    public static int HouseCount(int level, int streak) => Math.Min(8, 4 + (level - 1) / 2 + (streak >= 3 ? 1 : 0));

    protected override void Start(RunContext c)
    {
        var wards = c.Data.Routes.Wards;
        var next = c.Random.Below(wards.Length);
        if (wards[next] == _ward) next = (next + 1) % wards.Length;
        _ward = wards[next];
        _houses.Clear();
        _status.Clear();
        var at = c.World.StreetPoint(new WorldPos(_ward.X, _ward.Y), 0, 130, c.Random);
        var angle = c.Random.NextDouble() * Math.PI * 2;
        var count = HouseCount(c.Level, c.Streak);
        for (var i = 0; i < count; i++)
        {
            // a letterbox every 12 m, on alternating sides of the street
            var side = i % 2 == 0 ? 7 : -7;
            _houses.Add(new WorldPos(at.X + Math.Cos(angle) * 12 * i - Math.Sin(angle) * side, at.Y + Math.Sin(angle) * 12 * i + Math.Cos(angle) * side));
            _status.Add(Status.Open);
        }
        _container = c.Random.Below(2) == 0 ? c.World.StreetPoint(_houses[count / 2], 30, 120, c.Random) : null;
        (_stack, _retries, _delivering, _cooldown) = (count + 3, 0, false, 0);
        TimeLeft = Math.Max(90, c.LeaderPosition.DistanceTo(_houses[0]) * 1.6 / 6 + 36 * count);
    }

    protected override void Tick(RunContext c)
    {
        _cooldown -= c.Delta;
        if (!_delivering && c.Near(_houses[0], StartRadius))
        {
            _delivering = true;
            c.Say(_container is null ? Texts.PaperWard : Texts.PaperBin);
        }
    }

    private int NearestOpen(WorldPos from)
    {
        var best = -1;
        var distance = ThrowRange;
        for (var i = 0; i < _houses.Count; i++)
            if (_status[i] == Status.Open && _houses[i].DistanceTo(from) is var d && d < distance) (best, distance) = (i, d);
        return best;
    }

    // every member throws from their own spot; the stack and the letterboxes are shared
    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (!_delivering || _cooldown > 0 || _stack <= 0 || Outcome is not null) return;
        var from = c.Position(player);
        if (_container is { } bin && from.DistanceTo(bin) <= ContainerRadius)
        {
            var box = Count(Status.Box);
            var mat = Count(Status.Mat);
            var rest = Count(Status.Open);
            // the lazy way pays less, without a tip and never counts as flawless
            var lazy = (8 + (rest + 1) / 2 * 4.5 + rest / 2 * 2.7) * 0.55;
            for (var i = 0; i < _status.Count; i++)
                if (_status[i] == Status.Open) _status[i] = Status.Container;
            _stack = 0;
            Complete(lazy + box * 4.5 + mat * 2.7, 0, false, Texts.PaperDumped, keepsStreak: false);
            return;
        }
        var house = NearestOpen(from);
        if (house < 0) { c.Say(Texts.TooFar); return; }
        _cooldown = 0.4;
        var speed = player == c.Leader ? c.Speed : 0;
        var noise = Math.Abs((c.Random.NextDouble() + c.Random.NextDouble() + c.Random.NextDouble() - 1.5) * 2);
        var result = Landing(noise * Spread(_houses[house].DistanceTo(from), speed));
        _stack--;
        if (result == Status.Missed && _stack > 0) { _retries++; c.Say(Texts.PaperMissed); return; }
        _status[house] = result;
        c.Say(result == Status.Box ? Texts.PaperHit : result == Status.Mat ? Texts.PaperMat : Texts.PaperMissed);
        if (_stack <= 0)
            for (var i = 0; i < _status.Count; i++)
                if (_status[i] == Status.Open) _status[i] = Status.Missed;
        if (Count(Status.Open) == 0) Finish();
    }

    private int Count(Status s)
    {
        var n = 0;
        for (var i = 0; i < _status.Count; i++)
            if (_status[i] == s) n++;
        return n;
    }

    private void Finish()
    {
        var box = Count(Status.Box);
        var mat = Count(Status.Mat);
        var perfect = box == _houses.Count && _retries == 0;
        Complete(8 + box * 4.5 + mat * 2.7, perfect && box >= 3 ? 8 + box : 0, Count(Status.Missed) == 0, perfect ? Texts.PaperPerfect : Texts.Done);
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Prompt = new TextKey($"sidejobs.ward.{_ward.Id}");
        view.Goal = _delivering ? Texts.PaperDeliver : Texts.PaperGo;
        (view.Total, view.Value) = (_houses.Count, _stack);
        for (var i = 0; i < _houses.Count; i++)
        {
            if (_status[i] != Status.Open) view.Done++;
            else if (view.Marker is null) view.Marker = _houses[i];
            else view.Dots.Add(new SideJobMarker(_houses[i], Texts.PaperDeliver));
        }
        for (var i = 0; i < _houses.Count; i++) view.Props.Add(new SideJobProp(SideJobPropKind.Letterbox, _houses[i]));
        if (_container is { } paper) view.Props.Add(new SideJobProp(SideJobPropKind.PaperBin, paper));
        if (_container is { } bin) view.Dots.Add(new SideJobMarker(bin, Texts.PaperBinMarker));
    }
}
