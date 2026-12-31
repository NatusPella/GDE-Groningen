using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Economy;

public sealed class OwnedVehicle
{
    public int Health { get; internal set; } = 100;
    public int Dents { get; internal set; }
    public FlatWheel Flat { get; internal set; }
    public bool FlatTyre => Flat != FlatWheel.None;
    public bool Lost { get; internal set; }
    /// <summary>The colour of the paint shop (a number of TrafficLooks), 0 for the factory colour.</summary>
    public int Paint { get; set; }
    /// <summary>Last place it was left, or null when it stands in the garage at home.</summary>
    public WorldPos? Parked { get; internal set; }
    public IReadOnlySet<string> Upgrades => Installed;
    internal HashSet<string> Installed { get; } = new(StringComparer.Ordinal);
}

/// <summary>The vehicles each player owns: buying, upgrades, repair, delivery, selling, and the pawn shop.</summary>
/// <summary>A player sat in a kind of vehicle they had never seen from the inside.</summary>
public sealed record VehicleDiscovered(PlayerId Player, string Vehicle) : IEvent;

public sealed class GarageSystem(EconomyCatalog catalog, WalletSystem wallet, CareerSystem career) : ISystem
{
    private sealed class Garage
    {
        public readonly Dictionary<string, OwnedVehicle> Vehicles = new(StringComparer.Ordinal);
        public readonly HashSet<string> Unlocks = new(StringComparer.Ordinal);
        /// <summary>Discovered: sat in or owned once (game/js/garageknown.js). Owned ones count without being listed.</summary>
        public readonly HashSet<string> Known = new(StringComparer.Ordinal);
        public long PawnDay;
        public int PawnCount;
    }

    private readonly Dictionary<PlayerId, Garage> _garages = [];

    public string Key => "economy.garage";

    /// <summary>A vehicle earned by what the save already says (a story step, a job level).</summary>
    public Func<PlayerId, string, bool>? Earned { get; set; }
    /// <summary>Why the paint shop will not take this player now, or null.</summary>
    public Func<PlayerId, string, TextKey?>? PaintRefused { get; set; }
    /// <summary>A respray a story mission asks for is on the house (missions.js, stage "garage").</summary>
    public Func<PlayerId, bool>? PaintFree { get; set; }

    private Garage Get(PlayerId player)
    {
        if (!_garages.TryGetValue(player, out var g)) _garages[player] = g = new Garage();
        return g;
    }

    public OwnedVehicle? Find(PlayerId player, string vehicle) =>
        _garages.TryGetValue(player, out var g) ? g.Vehicles.GetValueOrDefault(vehicle) : null;

    /// <summary>Whether a spot is in the garage at home: a vehicle left there is at home, not parked outside.</summary>
    public Func<WorldPos, bool>? AtHome { get; set; }

    public IReadOnlyDictionary<string, OwnedVehicle>? Of(PlayerId player) => _garages.GetValueOrDefault(player)?.Vehicles;

    /// <summary>Which catalogue vehicle a vehicle in the world is; set by the game.</summary>
    public Func<EntityId, string?>? SpecOf { get; set; }

    public bool IsKnown(PlayerId player, string vehicle) =>
        _garages.TryGetValue(player, out var g) && (g.Known.Contains(vehicle) || g.Vehicles.ContainsKey(vehicle));

    /// <summary>"x van y ontdekt": how many kinds of the catalogue this player knows.</summary>
    public (int Known, int Total) Discovered(PlayerId player)
    {
        var known = 0;
        foreach (var id in catalog.Vehicles.Keys)
            if (IsKnown(player, id)) known++;
        return (known, catalog.Vehicles.Count);
    }

    /// <summary>A vehicle of an old game's discovered list, or one seen from the inside.</summary>
    public bool Discover(PlayerId player, string vehicle)
    {
        if (!catalog.Vehicles.ContainsKey(vehicle) || IsKnown(player, vehicle)) return false;
        Get(player).Known.Add(vehicle);
        return true;
    }

    public bool Unlocked(PlayerId player, string unlock) => Announced(player, unlock) || Earned?.Invoke(player, unlock) == true;

    /// <summary>The player has been told about it (<see cref="UnlockEarned"/>).</summary>
    public bool Announced(PlayerId player, string unlock) => _garages.TryGetValue(player, out var g) && g.Unlocks.Contains(unlock);

    public bool CanPawn(PlayerId player, SimContext context) =>
        !_garages.TryGetValue(player, out var g) || g.PawnDay != Day(context) || g.PawnCount < catalog.Rules.Pawn.PerDay;

    private static long Day(SimContext context) => EconomyMath.PlayedDay(context.Tick);

    /// <summary>A vehicle from a shop, or one that is unlocked (then it costs nothing). One of each per player.</summary>
    public void Buy(PlayerId player, VehicleDef v, SimContext context)
    {
        if (Find(player, v.Id) is not null) context.Publish(new Refused(player, Texts.Owned));
        else if (v.Unlock is { } unlock && !Unlocked(player, unlock)) context.Publish(new Refused(player, Texts.Locked));
        else if (!wallet.TrySpend(player, v.Price, Texts.Purchase, context)) context.Publish(new Refused(player, Texts.NoMoney));
        else
        {
            Get(player).Vehicles[v.Id] = new OwnedVehicle();
            Get(player).Known.Add(v.Id);
            context.Publish(new ItemBought(player, v.Id, v.Price));
            context.Publish(new VehicleAcquired(player, v.Id));
        }
    }

    private readonly string[] _starters = [.. catalog.Vehicles.Values.Where(v => v.Starter).Select(v => v.Id)];

    /// <summary>
    /// The vehicles every player owns from the start (game/js/ownedvehicles.js "hero"). Only what is missing is added:
    /// a written off one keeps its record, and they are never sold. True when something was added.
    /// </summary>
    public bool GiveStarters(PlayerId player)
    {
        var added = false;
        foreach (var id in _starters)
        {
            if (Find(player, id) is not null) continue;
            Get(player).Vehicles[id] = new OwnedVehicle();
            added = true;
        }
        return added;
    }

    /// <summary>The colour and parts an old game gave a vehicle that is owned already.</summary>
    public void Restyle(PlayerId player, string id, int paint, IEnumerable<string> upgrades)
    {
        if (Find(player, id) is not { } vehicle || !catalog.Vehicles.TryGetValue(id, out var def)) return;
        if (paint > 0 && vehicle.Paint == 0) vehicle.Paint = paint;
        vehicle.Installed.UnionWith(upgrades.Where(u => catalog.Upgrades.Any(x => x.Class == def.Upgrades && x.Id == u)));
    }

    /// <summary>A vehicle of an old game. False when it is already owned or this build does not know it.</summary>
    public bool Import(PlayerId player, string id, IEnumerable<string> upgrades, bool lost, WorldPos? parked, int health, int dents, bool flat)
    {
        if (!catalog.Vehicles.TryGetValue(id, out var def) || Find(player, id) is not null) return false;
        var vehicle = new OwnedVehicle
        {
            Health = Math.Clamp(health, 0, 100), Dents = Math.Clamp(dents, 0, 3), Flat = flat ? FlatWheel.FrontRight : FlatWheel.None, Lost = lost, Parked = lost ? null : parked,
        };
        vehicle.Installed.UnionWith(upgrades.Where(u => catalog.Upgrades.Any(x => x.Class == def.Upgrades && x.Id == u)));
        Get(player).Vehicles[id] = vehicle;
        Get(player).Known.Add(id);
        return true;
    }

    /// <summary>What a price comes down to once the discount of a good name has been paid back.</summary>
    public Func<PlayerId, long, long>? NetPrice { get; set; }

    /// <summary>A minute to take back the last upgrade or colour, for what was really paid (game/js/purchaseundo.js).</summary>
    private const int UndoTicks = 30 * 60;
    private readonly Dictionary<PlayerId, (long Deadline, string? Vehicle, string? Upgrade, long Paid)> _undo = [];

    public bool CanUndo(PlayerId player, long tick) => _undo.TryGetValue(player, out var u) && tick < u.Deadline;

    private void Undo(PlayerId player, SimContext context)
    {
        if (!CanUndo(player, context.Tick) || !_undo.Remove(player, out var last)) return;
        if (last.Upgrade is { } upgrade && (Find(player, last.Vehicle!) is not { } owned || !owned.Installed.Remove(upgrade))) return;
        wallet.Earn(player, last.Paid, Texts.Undo, context);
        context.Publish(new WorkUndone(player, last.Upgrade is null, last.Paid));
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case UndoWorkCommand c: Undo(c.Player, context); break;
            case UpgradeVehicleCommand c: Upgrade(c, context); break;
            case SellVehicleCommand c: Sell(c, context); break;
            case DeliverVehicleCommand c: Deliver(c, context); break;
            case RepairVehicleCommand c: Repair(c, context); break;
            case ResprayCommand c:
                if (PaintFree?.Invoke(c.Player) == true) context.Publish(new VehicleResprayed(c.Player, c.Paint));
                else if (PaintRefused?.Invoke(c.Player, c.Paint) is { } why) context.Publish(new Refused(c.Player, why));
                else
                {
                    // a colour that shook off the police is not taken back
                    var (stars, price) = (wallet.Stars(c.Player), EconomyMath.PaintCost(catalog.Rules.Fines, wallet.Stars(c.Player)));
                    if (!wallet.TrySpend(c.Player, price, Texts.Paint, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
                    else
                    {
                        if (stars == 0) _undo[c.Player] = (context.Tick + UndoTicks, null, null, price);
                        else _undo.Remove(c.Player);
                        context.Publish(new VehicleResprayed(c.Player, c.Paint));
                    }
                }
                break;
        }
    }

    private bool Owned(PlayerId player, string id, SimContext context, out OwnedVehicle vehicle, out VehicleDef def)
    {
        vehicle = Find(player, id)!;
        def = catalog.Vehicles.GetValueOrDefault(id)!;
        if (vehicle is not null && def is not null) return true;
        context.Publish(new Refused(player, Texts.NotOwned));
        return false;
    }

    private void Upgrade(UpgradeVehicleCommand c, SimContext context)
    {
        if (!Owned(c.Player, c.Vehicle, context, out var vehicle, out var def)) return;
        UpgradeDef? upgrade = null;
        foreach (var u in catalog.Upgrades)
            if (u.Class == def.Upgrades && u.Id == c.Upgrade) upgrade = u;
        if (upgrade is null) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (vehicle.Installed.Contains(upgrade.Id) || vehicle.Lost) context.Publish(new Refused(c.Player, Texts.Owned));
        else if (!wallet.TrySpend(c.Player, upgrade.Price, Texts.Purchase, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            vehicle.Installed.Add(upgrade.Id);
            _undo[c.Player] = (context.Tick + UndoTicks, def.Id, upgrade.Id, NetPrice?.Invoke(c.Player, upgrade.Price) ?? upgrade.Price);
            context.Publish(new ItemBought(c.Player, upgrade.Id, upgrade.Price));
        }
    }

    private void Sell(SellVehicleCommand c, SimContext context)
    {
        if (!Owned(c.Player, c.Vehicle, context, out var vehicle, out var def)) return;
        if (def.Price <= 0 || def.Unlock is not null)
        {
            context.Publish(new Refused(c.Player, Texts.Locked));
            return;
        }
        wallet.Earn(c.Player, EconomyMath.SellValue(catalog.Rules.Garage, def.Price, vehicle.Health, vehicle.Lost), Texts.Sale, context);
        Get(c.Player).Vehicles.Remove(c.Vehicle);
        context.Publish(new VehicleRemoved(c.Player, c.Vehicle));
    }

    /// <summary>What having the vehicle brought to the player costs now.</summary>
    public long DeliveryFee(Player player, string id)
    {
        if (Find(player.Id, id) is not { } vehicle || !catalog.Vehicles.TryGetValue(id, out var def)) return 0;
        var rules = catalog.Rules.Garage;
        if (vehicle.Lost) return def.Replace > 0 ? def.Replace : EconomyMath.ReplacementFee(rules, def.Price);
        if (vehicle.Parked is null && def.Kind is "heli" or "boat") return 0;
        if (def.Kind == "heli") return rules.HeliFerry;
        var fee = EconomyMath.DeliveryFee(rules, vehicle.Parked is { } at ? player.Position.DistanceTo(at) : 0);
        // a boat comes behind a tug (game/js/phonediensten.js SOORT_FACTOR)
        return def.Kind == "boat" ? (long)Math.Round(fee * 1.5) : fee;
    }

    /// <summary>Why the vehicle cannot be put down at a spot; asked before anything is paid.</summary>
    public Func<WorldPos, string, TextKey?>? DeliverRefused { get; set; }

    private void Deliver(DeliverVehicleCommand c, SimContext context)
    {
        if (!Owned(c.Player, c.Vehicle, context, out var vehicle, out _)) return;
        if (DeliverRefused?.Invoke(context.Find(c.Player)!.Position, c.Vehicle) is { } why)
        {
            context.Publish(new Refused(c.Player, why));
            return;
        }
        if (!wallet.TrySpend(c.Player, DeliveryFee(context.Find(c.Player)!, c.Vehicle), Texts.Delivery, context))
        {
            context.Publish(new Refused(c.Player, Texts.NoMoney));
            return;
        }
        if (vehicle.Lost) (vehicle.Lost, vehicle.Health, vehicle.Dents, vehicle.Flat) = (false, 100, 0, FlatWheel.None);
        vehicle.Parked = context.Find(c.Player)!.Position;
        context.Publish(new VehicleDeliveryPaid(c.Player, c.Vehicle));
    }

    /// <summary>A player who is handy pays less for a repair.</summary>
    public Func<PlayerId, double>? RepairScale { get; set; }

    public long RepairCost(PlayerId player, string id)
    {
        if (Find(player, id) is not { Lost: false } v || !catalog.Vehicles.TryGetValue(id, out var def)) return 0;
        var cost = EconomyMath.RepairCost(catalog.Rules.Garage, v.Health, v.Dents, v.FlatTyre, def.Kind is "bike" or "scooter", career.Mastered(player, "vervoer"));
        return EconomyMath.Round(cost * (RepairScale?.Invoke(player) ?? 1));
    }

    private void Repair(RepairVehicleCommand c, SimContext context)
    {
        if (!Owned(c.Player, c.Vehicle, context, out var vehicle, out _)) return;
        var cost = RepairCost(c.Player, c.Vehicle);
        if (cost == 0) context.Publish(new Refused(c.Player, Texts.NoTask));
        else if (!wallet.TrySpend(c.Player, cost, Texts.Repair, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            (vehicle.Health, vehicle.Dents, vehicle.Flat) = (100, 0, FlatWheel.None);
            context.Publish(new VehicleRepaired(c.Player, c.Vehicle));
        }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case VehicleEntered e when SpecOf?.Invoke(e.Vehicle) is { } spec:
                if (Discover(e.Player, spec)) context.Publish(new VehicleDiscovered(e.Player, spec));
                break;
            case UnlockEarned u:
                Get(u.Player).Unlocks.Add(u.Unlock);
                break;
            case VehicleParked p when Find(p.Player, p.Vehicle) is { } v:
                v.Parked = AtHome?.Invoke(p.Where) == true ? null : p.Where;
                break;
            case VehicleDamaged d when Find(d.Player, d.Vehicle) is { } v:
                (v.Health, v.Dents, v.Flat, v.Lost) = (Math.Clamp(d.Health, 0, 100), Math.Clamp(d.Dents, 0, 3), d.Flat, d.Lost);
                break;
            case StolenVehiclePawned s:
                Pawn(s, context);
                break;
        }
    }

    private void Pawn(StolenVehiclePawned s, SimContext context)
    {
        if (!catalog.Rules.Pawn.Resale.TryGetValue(s.VehicleClass, out var price) || price <= 0) return;
        var g = Get(s.Player);
        var day = Day(context);
        if (g.PawnDay != day) (g.PawnDay, g.PawnCount) = (day, 0);
        if (g.PawnCount >= catalog.Rules.Pawn.PerDay)
        {
            context.Publish(new Refused(s.Player, Texts.PawnLimit));
            return;
        }
        g.PawnCount++;
        wallet.Earn(s.Player, price, Texts.Pawn, context);
    }

    public JsonNode Save() => SaveJson.Players(_garages, g =>
    {
        var vehicles = new JsonObject();
        foreach (var (id, v) in g.Vehicles.OrderBy(x => x.Key, StringComparer.Ordinal))
        {
            var o = new JsonObject { ["health"] = v.Health, ["dents"] = v.Dents, ["flat"] = v.FlatTyre, ["lost"] = v.Lost, ["upgrades"] = SaveJson.Strings(v.Installed) };
            if (v.FlatTyre) o["flatWheel"] = (int)v.Flat;
            if (v.Paint > 0) o["paint"] = v.Paint;
            if (v.Parked is { } p) o["parked"] = new JsonArray(p.X, p.Y, p.Height);
            vehicles[id] = o;
        }
        return new JsonObject { ["vehicles"] = vehicles, ["unlocks"] = SaveJson.Strings(g.Unlocks), ["known"] = SaveJson.Strings(g.Known), ["pawnDay"] = g.PawnDay, ["pawnCount"] = g.PawnCount };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _garages, o =>
    {
        var g = new Garage { PawnDay = SaveJson.Long(o["pawnDay"]), PawnCount = SaveJson.Int(o["pawnCount"]) };
        g.Unlocks.UnionWith(SaveJson.Strings(o["unlocks"]));
        g.Known.UnionWith(SaveJson.Strings(o["known"]));
        foreach (var (id, node) in o["vehicles"] as JsonObject ?? [])
        {
            // a vehicle no longer in the catalogue stays in the save: a later build can bring it back
            if (node is null) continue;
            var v = new OwnedVehicle
            {
                Health = Math.Clamp(SaveJson.Int(node["health"], 100), 0, 100), Dents = Math.Clamp(SaveJson.Int(node["dents"]), 0, 3),
                Flat = !SaveJson.Bool(node["flat"]) ? FlatWheel.None : SaveJson.Int(node["flatWheel"]) is >= 1 and <= 4 and var wheel ? (FlatWheel)wheel : FlatWheel.FrontRight,
                Lost = SaveJson.Bool(node["lost"]), Paint = Math.Max(0, SaveJson.Int(node["paint"])),
                Parked = node["parked"] is JsonArray { Count: 3 } p ? new WorldPos(SaveJson.Double(p[0]), SaveJson.Double(p[1]), SaveJson.Double(p[2])) : null,
            };
            v.Installed.UnionWith(SaveJson.Strings(node["upgrades"]));
            g.Vehicles[id] = v;
        }
        return g;
    });
}
