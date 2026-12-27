using Gde.Core;

namespace Gde.SideJobs;

/// <summary>
/// The student move (game/js/sidejob_verhuizing.js): carry the things one by one into the van, drive carefully, carry
/// them to the new door. Every thing breaks in its own measure; every member carries their own.
/// </summary>
public sealed class MovingRun(SideJobDef def) : JobRun(def)
{
    public const double Reach = 1.9, DoorReach = Reach + 0.6, VanRear = 2.8, ArriveRadius = 16, HitBrake = 4;
    public const int Most = 6, Things = 12;

    public enum Phase { Load, Drive, Unload }
    public enum Place : byte { Old, Carried, Van, Done }

    private static readonly double[] Frag = [0.6, 1.0, 1.4, 1.2, 1.1, 0.9, 0.7, 0.3, 1.3, 0.5, 0.8, 1.2];
    private static readonly TextKey[] Names = [.. Enumerable.Range(0, Things).Select(i => new TextKey($"sidejobs.move.thing{i}"))];
    private static readonly TextKey[] Hellos = [.. Enumerable.Range(0, 4).Select(i => new TextKey($"sidejobs.move.hello{i}"))];

    private readonly int[] _thing = new int[Most];
    private readonly Place[] _place = new Place[Most];
    private readonly PlayerId[] _by = new PlayerId[Most];
    private readonly double[] _health = new double[Most];
    private int _count;
    private Phase _phase;
    private WorldPos _old, _new, _van;
    private double _heading, _distance, _hitWait;

    public Phase Stage => _phase;
    public int Count => _count;
    public WorldPos Old => _old;
    public WorldPos New => _new;
    public WorldPos Rear => new(_van.X - Math.Cos(_heading) * VanRear, _van.Y - Math.Sin(_heading) * VanRear);
    public Place Where(int item) => _place[item];
    public double Health(int item) => _health[item];
    public int ThingOf(int item) => _thing[item];

    public int CarriedBy(PlayerId player)
    {
        for (var i = 0; i < _count; i++)
            if (_place[i] == Place.Carried && _by[i] == player) return i;
        return -1;
    }

    protected override void Start(RunContext c)
    {
        var from = c.Round == 0 ? Def.Start : c.LeaderPosition;
        _old = c.World.StreetPoint(from, 20, 55, c.Random);
        _new = c.World.StreetPoint(_old, 500, 1100, c.Random);
        (_van, _heading, _phase, _hitWait) = (from, 0, Phase.Load, 0);
        _count = 3 + Math.Min(c.Streak, 3);
        Span<int> pool = stackalloc int[Things];
        for (var i = 0; i < Things; i++) pool[i] = i;
        for (var i = 0; i < _count; i++)
        {
            var j = i + c.Random.Below(Things - i);
            (pool[i], pool[j]) = (pool[j], pool[i]);
            (_thing[i], _place[i], _health[i]) = (pool[i], Place.Old, 100);
        }
        _distance = _old.DistanceTo(_new);
        var tight = (1 - 0.03 * Math.Min(c.Streak, 8)) * (1 - 0.03 * (c.Level - 1));
        TimeLeft = (_count * 26 + _distance * 1.45 / 10 + 45) * tight;
        c.Say(Hellos[c.Random.Below(Hellos.Length)]);
    }

    protected override void Tick(RunContext c)
    {
        _hitWait -= c.Delta;
        // whoever is gone puts the thing back where it came from
        for (var i = 0; i < _count; i++)
            if (_place[i] == Place.Carried && !c.Members.Contains(_by[i])) _place[i] = _phase == Phase.Load ? Place.Old : Place.Van;
        // without vehicle data the leader is the van while it is on the road
        var driving = c.World.HasRigs ? c.World.TryRig(c.Leader, out _, out _) : _phase == Phase.Drive;
        if (driving)
        {
            _van = c.LeaderPosition;
            if (c.World.TryRig(c.Leader, out var h, out _)) _heading = h;
            if (_hitWait <= 0 && (c.Bump > 0 || c.Brake > HitBrake)) Jolt(c);
        }
        if (_phase == Phase.Drive && _van.DistanceTo(_new) < ArriveRadius && c.Speed < 1)
        {
            _phase = Phase.Unload;
            c.Say(Texts.MoveArrived);
        }
    }

    private void Jolt(RunContext c)
    {
        var inside = 0;
        for (var i = 0; i < _count; i++)
            if (_place[i] == Place.Van) inside++;
        if (inside == 0) return;
        _hitWait = 1;
        var pick = c.Random.Below(inside);
        for (var i = 0; i < _count; i++)
        {
            if (_place[i] != Place.Van || pick-- > 0) continue;
            var loss = Math.Round((12 + c.Random.NextDouble() * 14) * Frag[_thing[i]]);
            _health[i] = Math.Max(0, _health[i] - loss);
            c.Say(_health[i] <= 0 ? Texts.MoveBroken : Texts.MoveSlid, loss, Names[_thing[i]]);
            return;
        }
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (Outcome is not null || _phase == Phase.Drive) return;
        var at = c.Position(player);
        var carried = CarriedBy(player);
        var door = _phase == Phase.Load ? _old : _new;
        var atDoor = at.DistanceTo(door) < DoorReach;
        var atVan = at.DistanceTo(Rear) < Reach + 0.8;
        if (carried < 0)
        {
            if (_phase == Phase.Load ? !atDoor : !atVan) return;
            var from = _phase == Phase.Load ? Place.Old : Place.Van;
            for (var i = _count - 1; i >= 0; i--)
                if (_place[i] == from) { (_place[i], _by[i]) = (Place.Carried, player); c.Say(Texts.MoveTaken, 0, Names[_thing[i]]); return; }
        }
        else if (_phase == Phase.Load && atVan)
        {
            _place[carried] = Place.Van;
            if (All(Place.Van)) { _phase = Phase.Drive; c.Say(Texts.MoveLoaded); }
        }
        else if (_phase == Phase.Unload && atDoor)
        {
            _place[carried] = Place.Done;
            if (All(Place.Done)) Deliver(c);
        }
    }

    private bool All(Place place)
    {
        for (var i = 0; i < _count; i++)
            if (_place[i] != place) return false;
        return true;
    }

    private void Deliver(RunContext c)
    {
        var sum = 0.0;
        var whole = true;
        for (var i = 0; i < _count; i++) { sum += _health[i]; whole &= _health[i] >= 100; }
        var average = sum / _count;
        var pay = (45 + _count * 16 + _distance / 30) * (0.4 + 0.6 * average / 100);
        Complete(pay, (whole ? 15 + c.Random.NextDouble() * 15 : 0) + HelpTip, whole, whole ? Texts.MoveWhole : Texts.Done);
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        var carried = CarriedBy(player);
        var done = 0;
        var sum = 0.0;
        for (var i = 0; i < _count; i++)
        {
            sum += _health[i];
            if (_place[i] == (_phase == Phase.Load ? Place.Van : Place.Done)) done++;
        }
        (view.Done, view.Total, view.Quality) = (done, _count, sum / _count / 100);
        for (var i = 0; i < _count; i++)
            if (_place[i] is Place.Old or Place.Done)
            {
                var door = _place[i] == Place.Old ? _old : _new;
                view.Props.Add(new SideJobProp(SideJobPropKind.Thing, new WorldPos(door.X + (i - 1.5) * 0.7, door.Y + 1.4)));
            }
        view.Goal = _phase switch { Phase.Load => carried < 0 ? Texts.MovePick : Texts.MoveToVan, Phase.Drive => Texts.MoveDrive, _ => carried < 0 ? Texts.MoveUnload : Texts.MoveToDoor };
        view.Marker = _phase switch { Phase.Load => carried < 0 ? _old : Rear, Phase.Drive => _new, _ => carried < 0 ? Rear : _new };
        if (carried >= 0) view.Prompt = Names[_thing[carried]];
        (view.AtMarker, view.Aboard) = (_phase == Phase.Drive ? SideJobLoad.None : SideJobLoad.Crates, carried >= 0 ? SideJobLoad.Crates : SideJobLoad.None);
    }
}
