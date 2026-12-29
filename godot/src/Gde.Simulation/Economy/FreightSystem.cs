using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Trucking;
using Gde.Vehicles;

namespace Gde.Economy;

// The truck career (game/js/truckcareer.js, vrachtbeurs.js, vrachtrijden.js, vrachtbedrijf.js, vrachtkonvooi.js):
// the freight exchange, the run from the depot to the customer with a tachograph, the own firm with trucks and hired
// drivers, and convoys. The rules live in Gde.Trucking.
// Multiplayer: rank, board, run, tachograph, fleet and pay are per player and saved per player; a guest takes them
// along. Any player may start a convoy and anyone, also a guest or a late joiner, may join it until it drives off;
// the first member leads and the next one takes over when they leave. A run can be handed to a player close by. A
// player who leaves loses the run without pay. There are no host rights.

public sealed record RefreshFreightCommand(PlayerId Player) : ICommand;
public sealed record AcceptFreightCommand(PlayerId Player, int Offer) : ICommand;
public sealed record DropFreightCommand(PlayerId Player) : ICommand;
public sealed record BuyFleetTruckCommand(PlayerId Player, string Model) : ICommand;
public sealed record UpgradeFleetTruckCommand(PlayerId Player, int Truck, string Upgrade) : ICommand;
public sealed record ServiceFleetTruckCommand(PlayerId Player, int Truck) : ICommand;
public sealed record HireDriverCommand(PlayerId Player, int Candidate) : ICommand;
public sealed record FireDriverCommand(PlayerId Player, string Driver) : ICommand;
public sealed record DispatchDriverCommand(PlayerId Player, string Driver, int Truck, int Offer) : ICommand;
public sealed record CollectDriverRunsCommand(PlayerId Player) : ICommand;
public sealed record StartConvoyCommand(PlayerId Player) : ICommand;
public sealed record JoinConvoyCommand(PlayerId Player, PlayerId Member) : ICommand;
public sealed record LeaveConvoyCommand(PlayerId Player) : ICommand;
public sealed record HandOverFreightCommand(PlayerId Player, PlayerId To) : ICommand;
/// <summary>The player's own setting "Echte rijtijden"; told again after joining.</summary>
public sealed record SetTruckRealism(PlayerId Player, bool Realistic) : ICommand;

public sealed record FreightDelivered(PlayerId Player, long Pay, long Costs, long Bonus) : IEvent;
/// <summary>What the dispatcher, the tachograph or the police tell one player; <paramref name="Value"/> fills {0}.</summary>
public sealed record TruckNotice(PlayerId Player, TextKey Text, long Value = 0) : IEvent;

public sealed record FreightPlace(TextKey Name, double X, double Y);

public sealed record FreightOffer(string Id, string Type, string Cargo, FreightPlace To, double Km, long Pay, long Costs, int MinRank,
    int LoadSeconds, int UnloadSeconds, double Tons, int Deadline, int Urgency)
{
    public TextKey TypeName => new($"trucking.kind.{Type}");
    public TextKey CargoName => new($"trucking.cargo.{Cargo}");
}

public enum FreightPhase { Loading, Driving, Unloading }

public sealed class FreightRunState
{
    public required FreightOffer Offer { get; init; }
    public FreightPhase Phase { get; internal set; }
    public double Left { get; internal set; }
    public double Driven { get; internal set; }
    public double Together { get; internal set; }
    public double Elapsed { get; internal set; }
    /// <summary>Damage to the load, 0 to 100.</summary>
    public double Damage { get; internal set; }
    /// <summary>What is left of the price: less than the offer's when somebody else drove the first part.</summary>
    public long PriceLeft { get; internal set; }
    public int Leg { get; internal set; }
    internal EntityId? Loan;
    internal double FineWait;
    internal EntityId? Boosted;
}

/// <summary>What one player keeps of the career, besides the run under way.</summary>
public sealed class Trucker
{
    public int Board, Runs;
    public readonly Tachograph Tacho = new();
    public readonly Fleet Fleet = new();
    internal FreightRunState? Run;
}

public sealed class FreightSystem(CareerSystem career, WalletSystem wallet, VehicleSystem vehicles, IReadOnlyList<FreightPlace> places,
    IReadOnlyList<(FreightPlace Place, bool Bed)>? stops = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const double DepotX = 100, DepotY = 900, Reach = 35, TownReach = 120, StopReach = 260;
    public const string Trade = "vracht", LoanTruck = "sjouwer";

    private const long Toll = 3, Service = 2;

    private readonly Dictionary<PlayerId, Trucker> _drivers = [];
    private readonly List<Convoy> _convoys = [];
    private readonly List<EntityId> _returns = [];
    private readonly List<PlayerId> _aborted = [];
    private double _time;
    private readonly HashSet<PlayerId> _realistic = [];

    public string Key => "economy.freight";

    private Trucker Get(PlayerId player)
    {
        if (!_drivers.TryGetValue(player, out var d)) _drivers[player] = d = new Trucker();
        return d;
    }

    private static readonly Trucker Fresh = new();

    /// <summary>What this player keeps; read only for a player who never drove.</summary>
    public Trucker Career(PlayerId player) => _drivers.GetValueOrDefault(player) ?? Fresh;

    public FreightRunState? Run(PlayerId player) => _drivers.TryGetValue(player, out var d) ? d.Run : null;
    public int Delivered(PlayerId player) => _drivers.TryGetValue(player, out var d) ? d.Runs : 0;
    public int Rank(PlayerId player) => career.Level(player, Trade);
    public Convoy? ConvoyOf(PlayerId player) => _convoys.Find(c => c.Member(player) is not null);
    public IReadOnlyList<Convoy> Convoys => _convoys;

    /// <summary>Where a run is heading: the depot while loading, the town after that.</summary>
    public (double X, double Y) Target(FreightRunState run) =>
        run.Phase == FreightPhase.Loading ? (DepotX, DepotY) : (run.Offer.To.X, run.Offer.To.Y);

    private static uint Hash(int a, int b, int c)
    {
        var h = unchecked((uint)(a * 73856093) ^ (uint)(b * 19349663) ^ (uint)(c * 83492791));
        h = unchecked((h ^ (h >> 13)) * 0x85ebca6bu);
        return h ^ (h >> 16);
    }

    private static double RoadKm(FreightPlace p) =>
        Math.Round(Math.Sqrt((p.X - DepotX) * (p.X - DepotX) + (p.Y - DepotY) * (p.Y - DepotY)) * Exchange.RoadFactor / 100) / 10;

    /// <summary>The board of this player: the same until it is refreshed or a run ends, mixed over the classes of the rank.</summary>
    public IReadOnlyList<FreightOffer> Board(PlayerId player)
    {
        var (board, rank) = (Career(player).Board, Rank(player));
        var open = Exchange.OpenClasses(rank);
        var cargoes = Exchange.Cargoes.Where(c => c.Rank <= rank).ToArray();
        var targets = new List<FreightPlace>[open];
        for (var c = 0; c < open; c++)
        {
            var (from, to) = Exchange.Window(c);
            targets[c] = [.. places.Where(p => RoadKm(p) is var km && km >= from && km < to)];
        }
        var offers = new List<FreightOffer>(Exchange.BoardSize);
        for (var i = 0; offers.Count < Exchange.BoardSize && i < Exchange.BoardSize * 6; i++)
        {
            var cls = i % open;
            if (targets[cls].Count == 0) continue;
            var seed = Hash(player.Value, board, i);
            var to = targets[cls][(int)(seed % (uint)targets[cls].Count)];
            var cargo = cargoes[(int)((seed >> 7) % (uint)cargoes.Length)];
            var tons = Math.Round((cargo.MinTons + (seed >> 13) % 1000 / 1000.0 * (cargo.MaxTons - cargo.MinTons)) * 2) / 2;
            var km = RoadKm(to);
            var id = $"vracht:{seed:x}:{cargo.Id}";
            var urgency = Exchange.Urgency(id);
            var (load, unload) = (Exchange.LoadSeconds(tons), Exchange.UnloadSeconds(tons));
            var price = (long)Math.Round(Exchange.Price(km, tons, cargo.Kind, cls) * Exchange.UrgencyFactors(urgency).Pay);
            offers.Add(new FreightOffer(id, cargo.Kind, cargo.Id, to, km, price, Toll + Service, cargo.Rank, load, unload, tons,
                Exchange.Deadline(km, cls, load, unload, urgency), urgency));
        }
        offers.Sort((a, b) => a.Km.CompareTo(b.Km));
        return offers;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case RefreshFreightCommand c:
                if (Get(c.Player).Run is null) Get(c.Player).Board++;
                else Refuse(c.Player, Texts.Busy, context);
                break;
            case AcceptFreightCommand c: Accept(c, context); break;
            case DropFreightCommand c: End(c.Player); break;
            case BuyFleetTruckCommand c: Buy(c, context); break;
            case UpgradeFleetTruckCommand c: Upgrade(c, context); break;
            case ServiceFleetTruckCommand c: Maintain(c, context); break;
            case HireDriverCommand c: Hire(c, context); break;
            case FireDriverCommand c: Fire(c, context); break;
            case DispatchDriverCommand c: Dispatch(c, context); break;
            case CollectDriverRunsCommand c: Collect(c.Player, context); break;
            case StartConvoyCommand c:
                if (ConvoyOf(c.Player) is not null) Refuse(c.Player, Texts.Busy, context);
                else
                {
                    var convoy = new Convoy();
                    convoy.Members.Add(new ConvoyMember(c.Player));
                    _convoys.Add(convoy);
                }
                break;
            case JoinConvoyCommand c: Join(c, context); break;
            case LeaveConvoyCommand c: Leave(c.Player); break;
            case HandOverFreightCommand c: HandOver(c, context); break;
            case SetTruckRealism c:
                if (c.Realistic) _realistic.Add(c.Player);
                else _realistic.Remove(c.Player);
                if (_drivers.TryGetValue(c.Player, out var own)) own.Tacho.Scale = c.Realistic ? 2 : 1;
                break;
        }
    }

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new Refused(player, why));

    private void Accept(AcceptFreightCommand c, SimContext context)
    {
        var d = Get(c.Player);
        var board = Board(c.Player);
        if (d.Run is not null) Refuse(c.Player, Texts.Busy, context);
        else if (c.Offer < 0 || c.Offer >= board.Count) Refuse(c.Player, Texts.Unknown, context);
        else if (board[c.Offer].MinRank > Rank(c.Player)) Refuse(c.Player, Texts.Locked, context);
        else
        {
            d.Run = new FreightRunState { Offer = board[c.Offer], Left = board[c.Offer].LoadSeconds, PriceLeft = board[c.Offer].Pay };
            // without a truck at the depot the firm lends one
            var there = false;
            foreach (var v in vehicles.Vehicles)
                if (v.Spec.Family == VehicleFamily.Truck && Math.Abs(v.X - DepotX) < 200 && Math.Abs(v.Y - DepotY) < 200 && v.Driver is null) there = true;
            if (!there && vehicles.VehicleOf(c.Player) is not { Spec.Family: VehicleFamily.Truck })
                d.Run.Loan = vehicles.Spawn(LoanTruck, DepotX + 6, DepotY, lent: true).Id;
        }
    }

    private void Buy(BuyFleetTruckCommand c, SimContext context)
    {
        var fleet = Get(c.Player).Fleet;
        if (!Fleet.Models.Contains(c.Model)) Refuse(c.Player, Texts.Unknown, context);
        else if (Rank(c.Player) < Fleet.BuyRank) Refuse(c.Player, Texts.Locked, context);
        else if (fleet.Trucks.Count >= Fleet.MaxTrucks) Refuse(c.Player, new TextKey("trucking.fleet.full"), context);
        else if (!wallet.TrySpend(c.Player, TruckPrice(c.Model), Texts.Purchase, context)) Refuse(c.Player, Texts.NoMoney, context);
        else fleet.Add(c.Model);
    }

    /// <summary>The shop price of a truck (vehicles.json).</summary>
    public static long TruckPrice(string model) => model == "bakwagen" ? 2600 : 2800;

    private void Upgrade(UpgradeFleetTruckCommand c, SimContext context)
    {
        var truck = Get(c.Player).Fleet.Truck(c.Truck);
        if (truck is null || !Fleet.Upgrades.Contains(c.Upgrade)) { Refuse(c.Player, Texts.Unknown, context); return; }
        var tier = truck.Tier(c.Upgrade) + 1;
        if (tier > 3) Refuse(c.Player, Texts.Owned, context);
        else if (Rank(c.Player) < Fleet.UpgradeRank(tier)) Refuse(c.Player, Texts.Locked, context);
        else if (!wallet.TrySpend(c.Player, Fleet.UpgradeCost(c.Upgrade, tier), Texts.Purchase, context)) Refuse(c.Player, Texts.NoMoney, context);
        else if (c.Upgrade == "engine") truck.Engine = tier;
        else if (c.Upgrade == "brakes") truck.Brakes = tier;
        else truck.Cab = tier;
    }

    private void Maintain(ServiceFleetTruckCommand c, SimContext context)
    {
        var truck = Get(c.Player).Fleet.Truck(c.Truck);
        if (truck is null) Refuse(c.Player, Texts.Unknown, context);
        else if (Fleet.ServiceCost(truck) is var cost and > 0 && !wallet.TrySpend(c.Player, cost, Texts.Purchase, context)) Refuse(c.Player, Texts.NoMoney, context);
        else truck.Wear = 0;
    }

    /// <summary>Who can be hired now; new faces after every run of your own.</summary>
    public IReadOnlyList<HiredDriver> Candidates(PlayerId player) => Fleet.Candidates(unchecked(player.Value * 977 + Career(player).Runs / 3));

    private void Hire(HireDriverCommand c, SimContext context)
    {
        var fleet = Get(c.Player).Fleet;
        var candidates = Candidates(c.Player);
        if (Rank(c.Player) < Fleet.HireRank) Refuse(c.Player, Texts.Locked, context);
        else if (c.Candidate < 0 || c.Candidate >= candidates.Count) Refuse(c.Player, Texts.Unknown, context);
        else if (fleet.Drivers.Count >= Fleet.MaxDrivers || fleet.Drivers.Exists(d => d.Id == candidates[c.Candidate].Id)) Refuse(c.Player, Texts.Owned, context);
        else fleet.Drivers.Add(candidates[c.Candidate]);
    }

    // a method of its own: a lambda in the switch of Handle would allocate for every command of the game
    private void Fire(FireDriverCommand c, SimContext context)
    {
        if (Get(c.Player).Fleet.Busy(c.Driver)) Refuse(c.Player, Texts.Busy, context);
        else Get(c.Player).Fleet.Drivers.RemoveAll(d => d.Id == c.Driver);
    }

    private void Dispatch(DispatchDriverCommand c, SimContext context)
    {
        var d = Get(c.Player);
        var board = Board(c.Player);
        var driver = d.Fleet.Drivers.Find(x => x.Id == c.Driver);
        var truck = d.Fleet.Truck(c.Truck);
        if (driver is null || truck is null || c.Offer < 0 || c.Offer >= board.Count) Refuse(c.Player, Texts.Unknown, context);
        else if (d.Fleet.Busy(driver.Id) || d.Fleet.OnTheRoad(truck.Id)) Refuse(c.Player, Texts.Busy, context);
        else
        {
            var o = board[c.Offer];
            d.Fleet.Dispatch(driver, truck, o.Id, o.Pay, o.Deadline, o.Km);
            d.Board++;
        }
    }

    private void Collect(PlayerId player, SimContext context)
    {
        var fleet = Get(player).Fleet;
        long total = 0;
        for (var i = fleet.Runs.Count - 1; i >= 0; i--)
        {
            var run = fleet.Runs[i];
            if (run.Left > 0) continue;
            var pay = Exchange.Settle(run.Price, run.Duration, run.Deadline, run.Damage).Pay;
            var cut = fleet.Drivers.Find(x => x.Id == run.Driver)?.Cut ?? 0.3;
            total += Math.Max(0, pay - (long)Math.Round(pay * cut));
            fleet.Runs.RemoveAt(i);
        }
        if (total <= 0) return;
        wallet.Earn(player, total, Texts.Freight, context);
        context.Publish(new TruckNotice(player, new TextKey("trucking.notice.collected"), total));
    }

    private void Join(JoinConvoyCommand c, SimContext context)
    {
        var convoy = ConvoyOf(c.Member);
        if (ConvoyOf(c.Player) is not null) Refuse(c.Player, Texts.Busy, context);
        else if (convoy is null) Refuse(c.Player, Texts.Unknown, context);
        else if (convoy.Closed) Refuse(c.Player, new TextKey("trucking.convoy.closed"), context);
        else if (convoy.Members.Count >= Convoy.MaxMembers) Refuse(c.Player, new TextKey("trucking.convoy.full"), context);
        else
        {
            convoy.Members.Add(new ConvoyMember(c.Player));
            foreach (var m in convoy.Members)
                if (m.Player != c.Player) context.Publish(new TruckNotice(m.Player, new TextKey("trucking.notice.joined")));
        }
    }

    private void Leave(PlayerId player)
    {
        for (var i = _convoys.Count - 1; i >= 0; i--)
        {
            _convoys[i].Members.RemoveAll(m => m.Player == player);
            if (_convoys[i].Members.Count == 0) _convoys.RemoveAt(i);
        }
    }

    private void HandOver(HandOverFreightCommand c, SimContext context)
    {
        var run = Run(c.Player);
        if (run is null || c.To == c.Player) { Refuse(c.Player, Texts.Unknown, context); return; }
        var mine = vehicles.VehicleOf(c.Player);
        var theirs = vehicles.VehicleOf(c.To);
        if (mine is null || theirs is not { Spec.Family: VehicleFamily.Truck } || context.Find(c.To) is not { Connected: true }
            || Math.Sqrt((mine.X - theirs.X) * (mine.X - theirs.X) + (mine.Y - theirs.Y) * (mine.Y - theirs.Y)) > Convoy.HandOverRange)
            Refuse(c.Player, new TextKey("trucking.handover.far"), context);
        else if (Math.Abs(mine.Speed) > Convoy.HandOverSpeed) Refuse(c.Player, new TextKey("trucking.handover.moving"), context);
        else if (Run(c.To) is not null) Refuse(c.Player, Texts.Busy, context);
        else if (run.Leg >= Convoy.MaxLegs) Refuse(c.Player, new TextKey("trucking.handover.often"), context);
        else
        {
            var done = 0.0;
            if (run.Phase != FreightPhase.Loading && run.Offer.Km > 0)
            {
                var (tx, ty) = Target(run);
                var left = Math.Sqrt((tx - mine.X) * (tx - mine.X) + (ty - mine.Y) * (ty - mine.Y)) * Exchange.RoadFactor / 1000;
                done = 1 - left / run.Offer.Km;
            }
            var share = Convoy.GiverShare(run.PriceLeft, done);
            var next = new FreightRunState
            {
                Offer = run.Offer, Phase = run.Phase, Left = run.Left, Elapsed = run.Elapsed, Damage = run.Damage,
                PriceLeft = run.PriceLeft - share, Leg = run.Leg + 1,
            };
            End(c.Player);
            Get(c.To).Run = next;
            if (share > 0) wallet.Earn(c.Player, share, Texts.Freight, context);
            context.Publish(new TruckNotice(c.To, new TextKey("trucking.notice.tookOver"), next.PriceLeft));
            context.Publish(new TruckNotice(c.Player, new TextKey("trucking.notice.handedOver"), share));
        }
    }

    private void End(PlayerId player)
    {
        if (!_drivers.TryGetValue(player, out var d) || d.Run is not { } run) return;
        if (run.Loan is { } loan) _returns.Add(loan);
        if (run.Boosted is { } boosted && vehicles.Find(boosted) is { } truck) vehicles.SetBoost(truck, DriveBoost.None);
        d.Run = null;
        d.Board++;
    }

    public void Tick(SimContext context)
    {
        _time += context.Delta;
        for (var i = _aborted.Count - 1; i >= 0; i--)
        {
            if (context.Find(_aborted[i]) is not { Connected: true }) continue;
            context.Publish(new JobAborted(_aborted[i]));
            _aborted.RemoveAt(i);
        }
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            if (!players[i].Connected || !_drivers.TryGetValue(id, out var d)) continue;
            var hired = d.Fleet.Runs;
            for (var j = 0; j < hired.Count; j++)
                if (hired[j].Left > 0 && (hired[j].Left -= context.Delta) <= 0) context.Publish(new TruckNotice(id, new TextKey("trucking.notice.driverBack")));
            if (d.Run is { } waiting) waiting.Elapsed += context.Delta;
            if (vehicles.VehicleOf(id) is not { Spec.Family: VehicleFamily.Truck } truck || truck.Driver != id) continue;
            var speed = Math.Abs(truck.Speed);
            Tacho(id, d, truck, speed, context);
            if (d.Run is not { } run) continue;
            var (tx, ty) = Target(run);
            var reach = run.Phase == FreightPhase.Loading ? Reach : TownReach;
            var there = Math.Abs(truck.X - tx) <= reach && Math.Abs(truck.Y - ty) <= reach && speed < 1;
            switch (run.Phase)
            {
                case FreightPhase.Loading when there:
                    if ((run.Left -= context.Delta) > 0) break;
                    run.Phase = FreightPhase.Driving;
                    Load(d, run, truck);
                    break;
                case FreightPhase.Driving:
                    if (speed >= 1) run.Driven += context.Delta;
                    Fine(id, run, speed, context);
                    if (there) (run.Phase, run.Left) = (FreightPhase.Unloading, run.Offer.UnloadSeconds);
                    break;
                case FreightPhase.Unloading when there:
                    if ((run.Left -= context.Delta) <= 0) Pay(id, d, run, context);
                    break;
            }
        }
        Drive(context);
        for (var i = _returns.Count - 1; i >= 0; i--)
        {
            if (vehicles.Find(_returns[i]) is { Driver: not null }) continue;
            vehicles.Remove(_returns[i]);
            _returns.RemoveAt(i);
        }
    }

    // a load makes a truck slower to pull away and to stop; the parts of the own firm's first truck help. Never over a garage upgrade.
    private void Load(Trucker d, FreightRunState run, Vehicle truck)
    {
        if (truck.Boost != DriveBoost.None) return;
        var ratio = Math.Clamp(18 / (14 + run.Offer.Tons), 0.45, 1.1);
        var own = d.Fleet.Trucks.Count > 0 ? d.Fleet.Trucks[0] : null;
        vehicles.SetBoost(truck, new DriveBoost(1, ratio * Fleet.EngineFactor(own?.Engine ?? 0), Math.Sqrt(ratio) * Fleet.BrakeFactor(own?.Brakes ?? 0),
            Math.Clamp(Math.Pow(ratio, 0.25), 0.7, 1.05), false));
        run.Boosted = truck.Id;
    }

    private RestSpot SpotAt(double x, double y)
    {
        if (stops is null) return RestSpot.None;
        for (var i = 0; i < stops.Count; i++)
        {
            var (place, bed) = stops[i];
            if ((place.X - x) * (place.X - x) + (place.Y - y) * (place.Y - y) <= StopReach * StopReach) return bed ? RestSpot.Bed : RestSpot.Bay;
        }
        return RestSpot.None;
    }

    // the tachograph runs for whoever drives a truck with a freight career: a run, or a run delivered before
    private void Tacho(PlayerId id, Trucker d, Vehicle truck, double speed, SimContext context)
    {
        if (d.Run is null && d.Runs == 0) return;
        var spot = speed <= 0.8 ? SpotAt(truck.X, truck.Y) : RestSpot.None;
        var cab = d.Fleet.Trucks.Count > 0 ? d.Fleet.Trucks[0].Cab : 0;
        d.Tacho.Scale = _realistic.Contains(id) ? 2 : 1;
        var events = d.Tacho.Tick(context.Delta, speed, spot, Fleet.RestFactor(cab));
        if (events != TachoEvents.None)
        {
            if ((events & TachoEvents.Warn) != 0) Tell("warn");
            if ((events & TachoEvents.Forced) != 0) Tell("forced");
            if ((events & TachoEvents.DayOver) != 0) Tell("dayOver");
            if ((events & TachoEvents.FullRest) != 0) Tell("fullRest");
            else if ((events & TachoEvents.Break) != 0) Tell("break");
        }
        if (speed > 0.8) truck.Heading += d.Tacho.Sway(_time) * context.Delta * 2;

        void Tell(string what) => context.Publish(new TruckNotice(id, new TextKey("trucking.notice." + what)));
    }

    // dangerous and oversize loads have a speed limit of their own
    private void Fine(PlayerId id, FreightRunState run, double speed, SimContext context)
    {
        run.FineWait -= context.Delta;
        var limit = Exchange.SpeedLimit(run.Offer.Type);
        if (run.FineWait > 0 || limit <= 0 || speed <= limit * 1.1) return;
        run.FineWait = 10;
        Charge(id, 40 + (long)Math.Round((speed - limit * 1.1) * 12), "speeding", context);
    }

    private void Charge(PlayerId id, long fine, string why, SimContext context)
    {
        var paid = Math.Min(fine, wallet.Balance(id));
        if (paid > 0) wallet.TrySpend(id, paid, Texts.Job, context);
        context.Publish(new TruckNotice(id, new TextKey("trucking.notice." + why), fine));
    }

    // members of a convoy who drive near another member at about the same speed count that time as together
    private void Drive(SimContext context)
    {
        for (var i = 0; i < _convoys.Count; i++)
        {
            var members = _convoys[i].Members;
            for (var a = 0; a < members.Count; a++)
            {
                var me = members[a];
                if (Run(me.Player) is not { Phase: FreightPhase.Driving } run || vehicles.VehicleOf(me.Player) is not { } truck
                    || truck.Driver != me.Player || Math.Abs(truck.Speed) < 1) continue;
                me.Driven += context.Delta;
                for (var b = 0; b < members.Count; b++)
                {
                    if (a == b || vehicles.VehicleOf(members[b].Player) is not { } other || Math.Abs(other.Speed) < 1) continue;
                    var (dx, dy) = (other.X - truck.X, other.Y - truck.Y);
                    if (dx * dx + dy * dy > Convoy.Range * Convoy.Range || Math.Abs(Math.Abs(other.Speed) - Math.Abs(truck.Speed)) > Convoy.SpeedTolerance) continue;
                    me.Together += context.Delta;
                    break;
                }
                run.Together = me.Together;
                if (me.Driven >= 5) _convoys[i].Closed = true;
            }
        }
    }

    public static long Bonus(long pay, double together, double driven) => Convoy.Bonus(pay, together, driven);

    private void Pay(PlayerId player, Trucker d, FreightRunState run, SimContext context)
    {
        var statement = Exchange.Settle(run.PriceLeft, run.Elapsed, run.Offer.Deadline, run.Damage);
        var member = ConvoyOf(player)?.Member(player);
        var bonus = member is null ? 0 : Convoy.Bonus(statement.Pay, member.Together, member.Driven);
        if (member is not null) (member.Together, member.Driven) = (0, 0);
        var basis = Math.Max(0, statement.Pay - run.Offer.Costs);
        var paid = career.Earn(player, Trade, basis, Texts.Freight, context, xp: 10, count: 1);
        wallet.Earn(player, bonus, Texts.Freight, context);
        d.Runs++;
        if (statement.LateCut > 0) context.Publish(new TruckNotice(player, new TextKey("trucking.notice.late"), statement.LateCut));
        if (statement.DamageCut > 0) context.Publish(new TruckNotice(player, new TextKey("trucking.notice.damage"), statement.DamageCut));
        if (statement.Bonus > 0) context.Publish(new TruckNotice(player, new TextKey("trucking.notice.early"), statement.Bonus));
        context.Publish(new FreightDelivered(player, paid, run.Offer.Costs, bonus));
        if (d.Tacho.Inspect() is var fine and > 0) Charge(player, fine, "inspection", context);
        End(player);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PlayerLeft left:
                End(left.Player);
                Leave(left.Player);
                break;
            case VehicleImpact hit: Crash(hit, context); break;
        }
    }

    private void Crash(VehicleImpact hit, SimContext context)
    {
        if (vehicles.Find(hit.Vehicle) is not { Spec.Family: VehicleFamily.Truck, Driver: { } driver }) return;
        if (Run(driver) is not { Phase: not FreightPhase.Loading } run) return;
        run.Damage = Math.Min(100, run.Damage + Exchange.CrashDamage(hit.Strength * 14, run.Offer.Type));
        context.Publish(new TruckNotice(driver, new TextKey("trucking.notice.shift"), (long)(100 - run.Damage)));
        if (run.Damage < 100) return;
        context.Publish(new TruckNotice(driver, new TextKey("trucking.notice.lost")));
        End(driver);
    }

    /// <summary>A guest of a session shows the career and the run the host has for this player.</summary>
    public void Mirror(PlayerId player, string? career, FreightOffer? offer, FreightPhase phase = default, double left = 0, double driven = 0,
        double together = 0, double elapsed = 0, double damage = 0, long priceLeft = 0, IReadOnlyList<IReadOnlyList<PlayerId>>? convoys = null)
    {
        if (career is null && offer is null) _drivers.Remove(player);
        else
        {
            if (career is not null) _drivers[player] = Read(JsonNode.Parse(career)!.AsObject());
            Get(player).Run = offer is null ? null : new FreightRunState
            {
                Offer = offer, Phase = phase, Left = left, Driven = driven, Together = together, Elapsed = elapsed, Damage = damage, PriceLeft = priceLeft,
            };
        }
        _convoys.Clear();
        foreach (var members in convoys ?? [])
        {
            if (members.Count == 0) continue;
            var convoy = new Convoy();
            foreach (var m in members) convoy.Members.Add(new ConvoyMember(m));
            _convoys.Add(convoy);
        }
    }

    /// <summary>The kept state of one player as it is saved and shown to a guest; rounded, so it changes seldom.</summary>
    public string? Kept(PlayerId player) => _drivers.TryGetValue(player, out var d) ? Write(d).ToJsonString() : null;

    private static JsonObject Write(Trucker d)
    {
        var t = d.Tacho;
        var o = new JsonObject { ["board"] = d.Board, ["runs"] = d.Runs };
        if (t.Drive > 0 || t.Day > 0)
            o["tacho"] = new JsonObject
            {
                ["drive"] = Math.Floor(t.Drive), ["day"] = Math.Floor(t.Day), ["warned"] = t.Warned, ["forced"] = t.Forced, ["daySeen"] = t.DaySeen,
            };
        if (t.Scale > 1) o["real"] = true;
        var f = d.Fleet;
        if (f.Trucks.Count > 0)
            o["trucks"] = new JsonArray([.. f.Trucks.Select(x => (JsonNode)new JsonObject
            {
                ["id"] = x.Id, ["model"] = x.Model, ["engine"] = x.Engine, ["brakes"] = x.Brakes, ["cab"] = x.Cab, ["wear"] = Math.Round(x.Wear, 1),
            })]);
        if (f.Drivers.Count > 0)
            o["hired"] = new JsonArray([.. f.Drivers.Select(x => (JsonNode)new JsonObject { ["id"] = x.Id, ["name"] = x.Name, ["nick"] = x.Nick, ["skill"] = x.Skill, ["cut"] = x.Cut })]);
        if (f.Runs.Count > 0)
            o["jobs"] = new JsonArray([.. f.Runs.Select(x => (JsonNode)new JsonObject
            {
                ["id"] = x.Driver, ["truck"] = x.Truck, ["price"] = x.Price, ["duration"] = x.Duration, ["deadline"] = x.Deadline,
                ["damage"] = x.Damage, ["left"] = Math.Ceiling(Math.Max(0, x.Left)),
            })]);
        return o;
    }

    private static Trucker Read(JsonObject o)
    {
        var d = new Trucker { Board = Math.Max(0, SaveJson.Int(o["board"])), Runs = Math.Max(0, SaveJson.Int(o["runs"])) };
        if (o["tacho"] is JsonObject t)
        {
            d.Tacho.Drive = Math.Clamp(SaveJson.Double(t["drive"]), 0, 1e5);
            d.Tacho.Day = Math.Clamp(SaveJson.Double(t["day"]), 0, 1e6);
            (d.Tacho.Warned, d.Tacho.Forced, d.Tacho.DaySeen) = (SaveJson.Bool(t["warned"]), SaveJson.Bool(t["forced"]), SaveJson.Bool(t["daySeen"]));
        }
        if (SaveJson.Bool(o["real"])) d.Tacho.Scale = 2;
        var f = d.Fleet;
        foreach (var x in (o["trucks"] as JsonArray ?? []).OfType<JsonObject>().Take(Fleet.MaxTrucks))
        {
            if (SaveJson.String(x["model"]) is not { } model || !Fleet.Models.Contains(model)) continue;
            var id = SaveJson.Int(x["id"]);
            f.Trucks.Add(new FleetTruck
            {
                Id = id, Model = model, Engine = Math.Clamp(SaveJson.Int(x["engine"]), 0, 3), Brakes = Math.Clamp(SaveJson.Int(x["brakes"]), 0, 3),
                Cab = Math.Clamp(SaveJson.Int(x["cab"]), 0, 3), Wear = Math.Clamp(SaveJson.Double(x["wear"]), 0, 100),
            });
            f.Sequence = Math.Max(f.Sequence, id);
        }
        foreach (var x in (o["hired"] as JsonArray ?? []).OfType<JsonObject>().Take(Fleet.MaxDrivers))
            if (SaveJson.String(x["id"]) is { } id && SaveJson.String(x["name"]) is { } name)
                f.Drivers.Add(new HiredDriver(id, name, Math.Clamp(SaveJson.Int(x["nick"]), 0, Fleet.Nicks - 1), Math.Clamp(SaveJson.Double(x["skill"]), 0.3, 1), Math.Clamp(SaveJson.Double(x["cut"]), 0.1, 0.6)));
        foreach (var x in (o["jobs"] as JsonArray ?? []).OfType<JsonObject>().Take(Fleet.MaxTrucks))
            if (SaveJson.String(x["id"]) is { } driver && f.Drivers.Exists(h => h.Id == driver))
                f.Runs.Add(new HiredRun
                {
                    Driver = driver, Truck = SaveJson.Int(x["truck"]), Price = Math.Clamp(SaveJson.Long(x["price"]), 0, 100000),
                    Duration = Math.Clamp(SaveJson.Double(x["duration"]), 1, 1e5), Deadline = Math.Clamp(SaveJson.Double(x["deadline"]), 1, 1e5),
                    Damage = Math.Clamp(SaveJson.Double(x["damage"]), 0, 100), Left = Math.Clamp(SaveJson.Double(x["left"]), 0, 1e5),
                });
        return d;
    }

    // a run under way is not saved, the rest is; a lent truck goes back and the driver is told. A convoy is of the moment.
    public JsonNode Save()
    {
        var drivers = SaveJson.Players(_drivers, Write);
        foreach (var (player, d) in _drivers)
        {
            if (d.Run is null && !_aborted.Contains(player)) continue;
            var saved = drivers[player.Value.ToString(System.Globalization.CultureInfo.InvariantCulture)]!;
            saved["running"] = true;
            if (d.Run?.Loan is { } loan) saved["loan"] = loan.Value;
        }
        if (_returns.Count > 0) drivers["returns"] = new JsonArray([.. _returns.Select(r => (JsonNode)r.Value)]);
        return drivers;
    }

    /// <summary>
    /// The freight firm of the old game (vrachtstaat.js): trucks, hired drivers, hours at the wheel and runs done.
    /// Runs of hired drivers under way are not taken over. Only fills a firm that is still empty here.
    /// </summary>
    public void Import(PlayerId player, JsonObject old)
    {
        var share = new JsonObject { ["board"] = old["boardSeed"]?.DeepClone(), ["runs"] = old["runs"]?.DeepClone() };
        var trucks = new JsonArray();
        foreach (var t in ((old["fleet"] as JsonObject)?["trucks"] as JsonArray ?? []).OfType<JsonObject>())
        {
            var up = t["up"] as JsonObject;
            trucks.Add((JsonNode)new JsonObject
            {
                ["id"] = trucks.Count + 1, ["model"] = t["model"]?.DeepClone(), ["engine"] = up?["engine"]?.DeepClone(),
                ["brakes"] = up?["brakes"]?.DeepClone(), ["cab"] = up?["cab"]?.DeepClone(), ["wear"] = t["wear"]?.DeepClone(),
            });
        }
        share["trucks"] = trucks;
        share["hired"] = (old["fleet"] as JsonObject)?["drivers"]?.DeepClone();
        if (old["driver"] is JsonObject wheel)
            share["tacho"] = new JsonObject
            {
                ["drive"] = wheel["driveS"]?.DeepClone(), ["day"] = wheel["dayS"]?.DeepClone(),
                ["warned"] = wheel["warned"]?.DeepClone(), ["forced"] = wheel["forced"]?.DeepClone(),
            };

        var was = Read((JsonObject)SaveJson.Reparse(share));
        if (!_drivers.TryGetValue(player, out var now)) { _drivers[player] = was; return; }
        now.Board = Math.Max(now.Board, was.Board);
        now.Runs = Math.Max(now.Runs, was.Runs);
        if (now.Fleet.Trucks.Count > 0 || now.Fleet.Drivers.Count > 0) return;
        now.Fleet.Trucks.AddRange(was.Fleet.Trucks);
        now.Fleet.Drivers.AddRange(was.Fleet.Drivers);
        now.Fleet.Sequence = was.Fleet.Sequence;
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        if (_drivers.TryGetValue(player, out var old) && old.Run is not null) return;
        _drivers[player] = Read(share);
    }

    public void Load(JsonNode data)
    {
        _returns.Clear();
        _aborted.Clear();
        var saved = SaveJson.Reparse(data);
        SaveJson.Players(saved, _drivers, Read);
        foreach (var id in saved["returns"] as JsonArray ?? []) _returns.Add(new EntityId(SaveJson.Long(id)));
        foreach (var (player, d) in _drivers)
        {
            var o = saved[player.Value.ToString(System.Globalization.CultureInfo.InvariantCulture)]!;
            if (!SaveJson.Bool(o["running"])) continue;
            _aborted.Add(player);
            // the offer that was taken is off the board, as after any run
            d.Board++;
            if (o["loan"] is { } loan) _returns.Add(new EntityId(SaveJson.Long(loan)));
        }
    }
}
