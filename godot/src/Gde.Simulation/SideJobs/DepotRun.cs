using Gde.Core;

namespace Gde.SideJobs;

/// <summary>
/// The bike depot (game/js/sidejob_fietsdepot.js): carry wrongly parked bikes into the van while an owner comes to
/// claim theirs. A sprint gets away; a second enforcer calms the owner down.
/// </summary>
public sealed class DepotRun(SideJobDef def) : JobRun(def)
{
    public const double GrabRadius = 1.7, LoadRadius = 5.6, CalmRadius = 6, ProtestSpeed = 4, CatchRadius = 1.1, ProtestSeconds = 14;
    public const int Most = 9, CalmTip = 6, CalmTimes = 3;

    public enum Bike : byte { Parked, Carried, Loaded }

    private readonly WorldPos[] _spot = new WorldPos[Most];
    private readonly Bike[] _state = new Bike[Most];
    private readonly PlayerId[] _by = new PlayerId[Most];
    private int _count, _loaded, _calmed, _claimed;
    private WorldPos _van, _owner;
    private bool _angry;
    private double _protesting, _next, _clock;

    public int Count => _count;
    public int Loaded => _loaded;
    public WorldPos Van => _van;
    public WorldPos? Owner => _angry ? _owner : null;
    public WorldPos Spot(int bike) => _spot[bike];
    public Bike State(int bike) => _state[bike];

    public int CarriedBy(PlayerId player)
    {
        for (var i = 0; i < _count; i++)
            if (_state[i] == Bike.Carried && _by[i] == player) return i;
        return -1;
    }

    protected override void Start(RunContext c)
    {
        var from = c.Round == 0 ? Def.Start : c.LeaderPosition;
        _van = from;
        _count = Math.Min(Most, 3 + (int)Math.Round(c.LevelPart * 2));
        for (var i = 0; i < _count; i++) (_spot[i], _state[i]) = (c.World.StreetPoint(from, 15, 60, c.Random), Bike.Parked);
        (_loaded, _calmed, _angry, _clock, _next) = (0, 0, false, 0, 9 + c.Random.NextDouble() * 6);
        var tight = (1 - 0.03 * Math.Min(c.Streak, 8)) * (1 - 0.03 * (c.Level - 1));
        TimeLeft = (35 + _count * 18) * tight;
    }

    private bool Walking(RunContext c, PlayerId player) => !c.World.HasRigs || !c.World.TryRig(player, out _, out _);

    protected override void Tick(RunContext c)
    {
        _clock += c.Delta;
        for (var i = 0; i < _count; i++)
            if (_state[i] == Bike.Carried && !c.Members.Contains(_by[i])) _state[i] = Bike.Parked;
        if (c.World.HasRigs && !Walking(c, c.Leader)) _van = c.LeaderPosition;
        if (!_angry) { if (_clock > _next) Protest(c); return; }
        _protesting += c.Delta;
        var target = _by[_claimed];
        if (_protesting > ProtestSeconds || !c.Members.Contains(target) || !Walking(c, target)) { _angry = false; return; }
        var at = c.Position(target);
        var away = _owner.DistanceTo(at);
        if (away > CatchRadius)
        {
            var step = Math.Min(ProtestSpeed * c.Delta, away);
            _owner = new WorldPos(_owner.X + (at.X - _owner.X) / away * step, _owner.Y + (at.Y - _owner.Y) / away * step);
            return;
        }
        _angry = false;
        var held = CarriedBy(target);
        if (held < 0) return;
        _state[held] = Bike.Parked;
        c.Say(Texts.DepotTaken);
    }

    private void Protest(RunContext c)
    {
        var carried = -1;
        for (var i = 0; i < _count && carried < 0; i++)
            if (_state[i] == Bike.Carried) carried = i;
        if (carried < 0) return;
        _next = _clock + (9 + c.Random.NextDouble() * 6) * (1 - 0.04 * Math.Min(c.Streak, 5));
        var angle = c.Random.NextDouble() * Math.PI * 2;
        var distance = 13 + c.Random.NextDouble() * 6;
        var at = c.Position(_by[carried]);
        _owner = new WorldPos(at.X + Math.Cos(angle) * distance, at.Y + Math.Sin(angle) * distance);
        (_angry, _claimed, _protesting) = (true, carried, 0);
        c.Say(Texts.DepotOwner);
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (Outcome is not null || !Walking(c, player)) return;
        var at = c.Position(player);
        var carried = CarriedBy(player);
        if (carried < 0)
        {
            // standing by the owner calms them down; the one carrying cannot
            if (_angry && at.DistanceTo(_owner) <= CalmRadius && _by[_claimed] != player)
            {
                _angry = false;
                _calmed = Math.Min(CalmTimes, _calmed + 1);
                c.Say(Texts.DepotCalmed, _calmed * CalmTip);
                return;
            }
            for (var i = 0; i < _count; i++)
            {
                if (_state[i] != Bike.Parked || _spot[i].DistanceTo(at) >= GrabRadius) continue;
                (_state[i], _by[i]) = (Bike.Carried, player);
                return;
            }
        }
        else if (at.DistanceTo(_van) < LoadRadius)
        {
            _state[carried] = Bike.Loaded;
            if (_angry && _claimed == carried) _angry = false;
            if (++_loaded < _count) { c.Say(Texts.DepotLoaded, _loaded); return; }
            var left = TimeLeft ?? 0;
            Complete(10 + _count * 7, (left > 20 ? Math.Round(left / 4) : 0) + _calmed * CalmTip, _calmed == 0, Texts.DepotClear);
        }
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        var carried = CarriedBy(player);
        (view.Done, view.Total) = (_loaded, _count);
        view.Goal = carried < 0 ? Texts.DepotPick : Texts.DepotToVan;
        if (carried >= 0) view.Marker = _van;
        for (var i = 0; i < _count; i++)
        {
            if (_state[i] != Bike.Parked) continue;
            if (view.Marker is null) view.Marker = _spot[i];
            else view.Dots.Add(new SideJobMarker(_spot[i], Texts.DepotPick));
        }
        for (var i = 0; i < _count; i++)
            if (_state[i] == Bike.Parked) view.Props.Add(new SideJobProp(SideJobPropKind.Bike, _spot[i], i * 1.3));
        if (_angry) view.Dots.Add(new SideJobMarker(_owner, Texts.DepotOwner));
        (view.AtMarker, view.Aboard) = (SideJobLoad.None, carried >= 0 ? SideJobLoad.Crates : SideJobLoad.None);
    }
}
