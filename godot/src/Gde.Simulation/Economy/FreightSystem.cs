using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Economy;

// The truck career (game/js/vrachtmarkt.js, vrachtkosten.js, vrachtrit.js, vrachtkonvooi.js): a market of contracts,
// loading at the depot, the ride to a town, unloading, and pay minus the costs of the ride. Driving together pays a
// bonus. Multiplayer: every player takes their own contract and is paid their own; who drives near a colleague gets
// the bonus too. Nobody leads the convoy and there are no host rights; leaving drops the run without pay.

public sealed record RefreshFreightCommand(PlayerId Player) : ICommand;
public sealed record AcceptFreightCommand(PlayerId Player, int Offer) : ICommand;
public sealed record DropFreightCommand(PlayerId Player) : ICommand;

public sealed record FreightDelivered(PlayerId Player, long Pay, long Costs, long Bonus) : IEvent;

public sealed record FreightPlace(TextKey Name, double X, double Y);

public sealed record FreightOffer(string Type, int Cargo, FreightPlace To, double Km, long Pay, long Costs, int MinRank, int LoadSeconds, int UnloadSeconds)
{
    public TextKey TypeName => new($"eco.freight.type.{Type}");
    public TextKey CargoName => new($"eco.freight.cargo.{Type}.{Cargo}");
}

public enum FreightPhase { Loading, Driving, Unloading }

public sealed class FreightRunState
{
    public required FreightOffer Offer { get; init; }
    public FreightPhase Phase { get; internal set; }
    public double Left { get; internal set; }
    public double Driven { get; internal set; }
    public double Together { get; internal set; }
    internal EntityId? Loan;
}

public sealed class FreightSystem(CareerSystem career, WalletSystem wallet, VehicleSystem vehicles, IReadOnlyList<FreightPlace> places) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const double DepotX = 100, DepotY = 900, Reach = 35, ConvoyReach = 70, ConvoySpeed = 5, BonusShare = 0.12, MinTogether = 30;
    public const int Offers = 3;
    public const string Trade = "vracht", LoanTruck = "sjouwer";

    private const double DieselPrice = 1.99, StartLitres = 2, LitresPerKm = 0.38;
    private const long Toll = 3, Service = 2;

    private static readonly (string Id, int Cargoes, int PerKm, int Extra, int Load, int Unload)[] Types =
    [
        ("koel", 3, 72, 50, 14, 10), ("zeil", 2, 70, 48, 12, 8), ("bak", 2, 66, 52, 10, 7), ("stukgoed", 3, 74, 48, 16, 12),
    ];

    private sealed class Driver
    {
        public int Board, Runs;
        public FreightRunState? Run;
    }

    private readonly Dictionary<PlayerId, Driver> _drivers = [];
    private readonly List<EntityId> _returns = [];
    private readonly List<PlayerId> _aborted = [];

    public string Key => "economy.freight";

    private Driver Get(PlayerId player)
    {
        if (!_drivers.TryGetValue(player, out var d)) _drivers[player] = d = new Driver();
        return d;
    }

    public FreightRunState? Run(PlayerId player) => _drivers.TryGetValue(player, out var d) ? d.Run : null;
    /// <summary>A guest of a session shows the run the host has for this player.</summary>
    public void Mirror(PlayerId player, FreightOffer? offer, FreightPhase phase = default, double left = 0, double driven = 0, double together = 0) =>
        Get(player).Run = offer is null ? null : new FreightRunState { Offer = offer, Phase = phase, Left = left, Driven = driven, Together = together };

    public int Delivered(PlayerId player) => _drivers.TryGetValue(player, out var d) ? d.Runs : 0;
    public int Rank(PlayerId player) => career.Level(player, Trade);

    /// <summary>Where a run is heading: the depot while loading, the town after that.</summary>
    public (double X, double Y) Target(FreightRunState run) =>
        run.Phase == FreightPhase.Loading ? (DepotX, DepotY) : (run.Offer.To.X, run.Offer.To.Y);

    private static uint Hash(int a, int b, int c)
    {
        var h = unchecked((uint)(a * 73856093) ^ (uint)(b * 19349663) ^ (uint)(c * 83492791));
        h = unchecked((h ^ (h >> 13)) * 0x85ebca6bu);
        return h ^ (h >> 16);
    }

    /// <summary>The three offers of this player's board: the same until the board is refreshed or a run ends.</summary>
    public IReadOnlyList<FreightOffer> Board(PlayerId player)
    {
        var d = _drivers.GetValueOrDefault(player);
        var (board, rank) = (d?.Board ?? 0, Rank(player));
        // a higher rank gets the longer runs
        var far = 3000 + rank * 6000.0;
        var reachable = places.Where(p => Distance(p.X, p.Y) is > 700 and var m && m <= far).ToList();
        if (reachable.Count == 0) reachable = [.. places.OrderBy(p => Distance(p.X, p.Y)).Take(8)];
        var offers = new List<FreightOffer>(Offers);
        for (var i = 0; i < Offers && reachable.Count > 0; i++)
        {
            var seed = Hash(player.Value, board, i);
            var type = Types[(int)((seed >> 3) + (uint)i) % Types.Length];
            var to = reachable[(int)(seed % (uint)reachable.Count)];
            var km = Math.Round(Distance(to.X, to.Y) / 100) / 10;
            var extra = (long)Math.Round(type.Extra * (1 + 0.06 * (rank - 1)));
            var pay = (long)Math.Round(km * type.PerKm + extra);
            var costs = (long)Math.Round((StartLitres + km * LitresPerKm) * DieselPrice) + Toll + Service;
            offers.Add(new FreightOffer(type.Id, (int)((seed >> 9) % (uint)type.Cargoes), to, km, pay, costs,
                km > 15 ? 3 : km > 6 ? 2 : 1, type.Load, type.Unload));
        }
        return offers;
    }

    private static double Distance(double x, double y) => Math.Sqrt((x - DepotX) * (x - DepotX) + (y - DepotY) * (y - DepotY));

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case RefreshFreightCommand c:
                if (Get(c.Player).Run is null) Get(c.Player).Board++;
                else context.Publish(new Refused(c.Player, Texts.Busy));
                break;
            case AcceptFreightCommand c: Accept(c, context); break;
            case DropFreightCommand c: End(c.Player); break;
        }
    }

    private void Accept(AcceptFreightCommand c, SimContext context)
    {
        var d = Get(c.Player);
        var board = Board(c.Player);
        if (d.Run is not null) context.Publish(new Refused(c.Player, Texts.Busy));
        else if (c.Offer < 0 || c.Offer >= board.Count) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (board[c.Offer].MinRank > Rank(c.Player)) context.Publish(new Refused(c.Player, Texts.Locked));
        else
        {
            d.Run = new FreightRunState { Offer = board[c.Offer], Left = board[c.Offer].LoadSeconds };
            // without a truck at the depot the firm lends one
            var there = false;
            foreach (var v in vehicles.Vehicles)
                if (v.Spec.Family == VehicleFamily.Truck && Math.Abs(v.X - DepotX) < 200 && Math.Abs(v.Y - DepotY) < 200 && v.Driver is null) there = true;
            if (!there && vehicles.VehicleOf(c.Player) is not { Spec.Family: VehicleFamily.Truck })
                d.Run.Loan = vehicles.Spawn(LoanTruck, DepotX + 6, DepotY).Id;
        }
    }

    private void End(PlayerId player)
    {
        if (!_drivers.TryGetValue(player, out var d) || d.Run is not { } run) return;
        if (run.Loan is { } loan) _returns.Add(loan);
        d.Run = null;
        d.Board++;
    }

    public void Tick(SimContext context)
    {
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
            if (!players[i].Connected || !_drivers.TryGetValue(id, out var d) || d.Run is not { } run) continue;
            if (vehicles.VehicleOf(id) is not { Spec.Family: VehicleFamily.Truck } truck || truck.Driver != id) continue;
            var speed = Math.Abs(truck.Speed);
            var (tx, ty) = Target(run);
            var there = Math.Abs(truck.X - tx) <= Reach && Math.Abs(truck.Y - ty) <= Reach && speed < 1;
            switch (run.Phase)
            {
                case FreightPhase.Loading when there:
                    if ((run.Left -= context.Delta) <= 0) run.Phase = FreightPhase.Driving;
                    break;
                case FreightPhase.Driving:
                    if (speed >= 1)
                    {
                        run.Driven += context.Delta;
                        if (MateNear(id, truck, context)) run.Together += context.Delta;
                    }
                    if (there) (run.Phase, run.Left) = (FreightPhase.Unloading, run.Offer.UnloadSeconds);
                    break;
                case FreightPhase.Unloading when there:
                    if ((run.Left -= context.Delta) <= 0) Pay(id, d, run, context);
                    break;
            }
        }
        for (var i = _returns.Count - 1; i >= 0; i--)
        {
            if (vehicles.Find(_returns[i]) is { Driver: not null }) continue;
            vehicles.Remove(_returns[i]);
            _returns.RemoveAt(i);
        }
    }

    private bool MateNear(PlayerId me, Vehicle truck, SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var other = players[i].Id;
            if (other == me || !players[i].Connected || Run(other) is not { Phase: FreightPhase.Driving }) continue;
            if (vehicles.VehicleOf(other) is not { } v || v.Driver != other || Math.Abs(v.Speed) < 1) continue;
            var (dx, dy) = (v.X - truck.X, v.Y - truck.Y);
            if (dx * dx + dy * dy <= ConvoyReach * ConvoyReach && Math.Abs(Math.Abs(v.Speed) - Math.Abs(truck.Speed)) <= ConvoySpeed) return true;
        }
        return false;
    }

    public static long Bonus(long pay, double together, double driven) =>
        together < MinTogether || driven <= 0 ? 0 : (long)Math.Round(pay * BonusShare * Math.Min(1, together / driven));

    private void Pay(PlayerId player, Driver d, FreightRunState run, SimContext context)
    {
        var bonus = Bonus(run.Offer.Pay, run.Together, run.Driven);
        var basis = Math.Max(0, run.Offer.Pay - run.Offer.Costs);
        var paid = career.Earn(player, Trade, basis, Texts.Job, context, xp: 10, count: 1);
        wallet.Earn(player, bonus, Texts.Job, context);
        d.Runs++;
        context.Publish(new FreightDelivered(player, paid, run.Offer.Costs, bonus));
        End(player);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) End(left.Player);
    }

    // a run under way is not saved, the board and the count are; a lent truck goes back and the driver is told
    public JsonNode Save()
    {
        var drivers = SaveJson.Players(_drivers, d => new JsonObject { ["board"] = d.Board, ["runs"] = d.Runs });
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

    public void Adopt(PlayerId player, JsonObject share)
    {
        if (_drivers.TryGetValue(player, out var old) && old.Run is not null) return;
        _drivers[player] = new Driver { Board = Math.Max(0, SaveJson.Int(share["board"])), Runs = Math.Max(0, SaveJson.Int(share["runs"])) };
    }

    public void Load(JsonNode data)
    {
        _returns.Clear();
        _aborted.Clear();
        var saved = SaveJson.Reparse(data);
        SaveJson.Players(saved, _drivers, o => new Driver
        {
            Board = Math.Max(0, SaveJson.Int(o["board"])), Runs = Math.Max(0, SaveJson.Int(o["runs"])),
        });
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
