using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Meals on the fatbike: collect at a shop, deliver before it is cold. Every extra courier gets an address of their own.</summary>
public sealed class DeliveryRun(SideJobDef def) : JobRun(def)
{
    public const double PickupRadius = 4.5, HandoverRadius = 3.2, CrashBrake = 12, CrashCool = 12;

    private readonly List<(WorldPos Door, bool Done)> _addresses = [];
    private NamedPoint _shop = null!;
    private WorldPos _door;
    private bool _collected, _bumped, _rainSaid;
    private double _warmth, _decay, _crashWait;
    private int _portions;

    public double Warmth => _warmth;
    public bool Collected => _collected;
    public WorldPos Shop => new(_shop.X, _shop.Y);
    public IReadOnlyList<(WorldPos Door, bool Done)> Addresses => _addresses;

    protected override void Start(RunContext c)
    {
        var shops = c.Data.Routes.Shops;
        var next = c.Random.Below(shops.Length);
        if (shops[next] == _shop) next = (next + 1) % shops.Length;
        _shop = shops[next];
        var minimum = 220 + 40 * Math.Min(c.Streak, 10);
        _door = c.World.StreetPoint(Shop, minimum, Math.Max(minimum + 80, Math.Min(1100, 520 + 70 * c.Streak)), c.Random);
        _portions = 1 + c.Random.Below(3);
        (_collected, _bumped, _rainSaid, _warmth, _crashWait) = (false, false, false, 100, 0);
        _addresses.Clear();
        TimeLeft = Math.Max(35, c.LeaderPosition.DistanceTo(Shop) * 1.5 / 7.5 + 25);
    }

    protected override void Tick(RunContext c)
    {
        _crashWait -= c.Delta;
        if (!_collected)
        {
            if (c.Near(Shop, PickupRadius)) Collect(c);
            return;
        }
        if (c.Bump > 0 || c.Brake > CrashBrake)
        {
            if (_crashWait <= 0)
            {
                _crashWait = 1;
                _warmth = Math.Max(0, _warmth - CrashCool);
                _bumped = true;
                c.Say(Texts.FoodCrash);
            }
        }
        var rate = _decay;
        if (c.World.Rain)
        {
            rate *= 1.25;
            if (!_rainSaid) { _rainSaid = true; c.Say(Texts.FoodRain); }
        }
        _warmth -= rate * c.Delta;
        if (_warmth <= 0) { _warmth = 0; Fail(Texts.FoodCold); return; }
        TimeLeft = _warmth / rate + c.Delta;   // the clock is the warmth of the food
        var open = 0;
        for (var i = 0; i < _addresses.Count; i++)
        {
            var (door, done) = _addresses[i];
            if (!done && c.Near(door, HandoverRadius))
            {
                _addresses[i] = (door, done = true);
                c.Say(Texts.Delivered, i + 1);
            }
            if (!done) open++;
        }
        if (open > 0) return;
        var tip = _warmth > 70 ? (6 + c.Random.NextDouble() * 6) * (1 + c.Streak * 0.1) : _warmth > 40 ? 2 + c.Random.NextDouble() * 3 : 0;
        var pay = 16 + _door.DistanceTo(Shop) / 22 + _portions * 3 + 9 * (_addresses.Count - 1);
        Complete(pay, tip, !_bumped, _warmth > 70 ? Texts.FoodWarm : Texts.Done);
    }

    private void Collect(RunContext c)
    {
        _collected = true;
        _addresses.Add((_door, false));
        for (var i = 1; i < Math.Min(c.Members.Count, 4); i++) _addresses.Add((c.World.StreetPoint(Shop, 150, 480, c.Random), false));
        // the farthest door sets the warmth budget, every extra address adds some time
        var distance = 0.0;
        for (var i = 0; i < _addresses.Count; i++) distance = Math.Max(distance, _addresses[i].Door.DistanceTo(Shop));
        var budget = distance * 1.45 / 7 + 22;
        var tight = (1 - 0.035 * Math.Min(c.Streak, 8)) * (1 - 0.03 * (c.Level - 1));
        var floor = distance * 1.45 / 5.5 + 12;   // never tighter than what the bike can do
        _decay = 100 / (Math.Max(budget * tight, floor) + 14 * (_addresses.Count - 1));
        TimeBudget = 0;
        TimeLeft = 100 / _decay;
        c.Say(Texts.Collected, _addresses.Count);
    }

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Prompt = new TextKey($"sidejobs.shop.{_shop.Id}");
        view.Value = _portions;
        if (!_collected)
        {
            (view.Goal, view.Marker, view.Total) = (Texts.DeliveryPickup, Shop, 1);
            view.AtMarker = SideJobLoad.Parcels;
            return;
        }
        (view.Goal, view.Quality, view.Total) = (Texts.DeliveryDrop, _warmth / 100, _addresses.Count);
        // the customer waits at the door, the meals ride along
        (view.AtMarker, view.Aboard) = (SideJobLoad.Person, SideJobLoad.Parcels);
        var here = c.Position(player);
        foreach (var (door, done) in _addresses)
        {
            if (done) view.Done++;
            else if (view.Marker is not { } m) view.Marker = door;
            else if (door.DistanceTo(here) < m.DistanceTo(here)) { view.Dots.Add(new SideJobMarker(m, Texts.DeliveryDrop)); view.Marker = door; }
            else view.Dots.Add(new SideJobMarker(door, Texts.DeliveryDrop));
        }
    }
}
