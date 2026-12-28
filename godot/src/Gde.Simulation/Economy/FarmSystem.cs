using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

public enum FieldPhase { Fallow, Ploughed, Growing, Ripe }

/// <summary>
/// Each player's own farm: the start field plus owned arable land and meadows. A task is paid when it starts and
/// finished by the work itself (FarmWorkDone), so dropping out half way loses nothing. Ripe crops never rot.
/// </summary>
public sealed partial class FarmSystem(EconomyCatalog catalog, WalletSystem wallet, CareerSystem career, PropertySystem property) : ISystem
{
    private sealed class Field
    {
        public bool Ploughed;
        public string? Crop;
        public long SownTick;
        public double Ground, Sowing, Manure, Exhaustion, Cultivated, Sprayed;
        public FarmTask? Pending;
        public string? PendingCrop;
        public readonly List<string> History = [];   // the last two harvested crops
    }

    private sealed class Farm
    {
        public readonly Dictionary<string, Field> Fields = new(StringComparer.Ordinal);
        public readonly HashSet<string> Machines = new(StringComparer.Ordinal);
        public string? ShedCrop;
        public long ShedKg;
        public readonly List<FarmContract> Contracts = [];
        /// <summary>Contracts that are done or ran out: not to be taken a second time.</summary>
        public readonly List<string> Closed = [];
    }

    private readonly Dictionary<PlayerId, Farm> _farms = [];
    private readonly FarmDef _def = catalog.Farm;

    public string Key => "economy.farm";

    private Farm Get(PlayerId player)
    {
        if (!_farms.TryGetValue(player, out var f)) _farms[player] = f = new Farm();
        return f;
    }

    private Field? Find(PlayerId player, string field) => _farms.TryGetValue(player, out var f) ? f.Fields.GetValueOrDefault(field) : null;

    private FieldDef? Land(PlayerId player, string field) => field == _def.StartField.Id ? _def.StartField : property.Field(player, field);

    private CropDef? Crop(string? id)
    {
        foreach (var c in _def.Crops)
            if (c.Id == id) return c;
        return null;
    }

    private double Growth(Field f, long tick) => Crop(f.Crop) is { } c ? Math.Clamp((tick - f.SownTick) / (double)(c.GrowHours * EconomyMath.HourTicks), 0, 1) : 0;

    public FieldPhase Phase(PlayerId player, string field, long tick)
    {
        if (Find(player, field) is not { } f) return FieldPhase.Fallow;
        if (f.Crop is not null) return Growth(f, tick) >= 1 ? FieldPhase.Ripe : FieldPhase.Growing;
        return f.Ploughed ? FieldPhase.Ploughed : FieldPhase.Fallow;
    }

    public long ShedKg(PlayerId player) => _farms.TryGetValue(player, out var f) ? f.ShedKg : 0;

    /// <summary>One field with paid work waiting, without allocating.</summary>
    public string? PendingField(PlayerId player)
    {
        if (_farms.TryGetValue(player, out var f))
            foreach (var (id, field) in f.Fields)
                if (field.Pending is not null) return id;
        return null;
    }

    public string? ShedCrop(PlayerId player) => _farms.TryGetValue(player, out var f) ? f.ShedCrop : null;

    /// <summary>A shed holds one crop at a time.</summary>
    public bool CanStore(PlayerId player, string crop) => ShedKg(player) <= 0 || ShedCrop(player) == crop;

    internal void MoveCrop(PlayerId from, PlayerId to, long kg)
    {
        var source = Get(from);
        var target = Get(to);
        (target.ShedCrop, target.ShedKg) = (source.ShedCrop, target.ShedKg + kg);
        source.ShedKg -= kg;
        if (source.ShedKg <= 0) (source.ShedCrop, source.ShedKg) = (null, 0);
    }

    /// <summary>The task that is paid for and waits for the work on the field.</summary>
    public FarmTask? PendingTask(PlayerId player, string field) => Find(player, field)?.Pending;

    /// <summary>The crop standing or being sown on the field.</summary>
    public string? CropOn(PlayerId player, string field) => Find(player, field) is { } f ? f.Crop ?? f.PendingCrop : null;

    public double Grown(PlayerId player, string field, long tick) => Find(player, field) is { } f ? Growth(f, tick) : 0;

    public FieldDef? FieldOf(PlayerId player, string field) => Land(player, field);

    private const int SprayCost = 15, ContractsKept = 12;
    private const double CultivateBonus = 0.08, SprayBonus = 0.08;

    private MachineDef Machine(FarmTask task)
    {
        var name = task.ToString().ToLowerInvariant();
        return _def.Machines.First(m => m.Tasks.Contains(name));
    }

    private static bool OwnMachineOnly(FarmTask task) => task is FarmTask.Cultivate or FarmTask.Spray;

    public bool OwnsMachine(PlayerId player, string machine) => _farms.TryGetValue(player, out var f) && f.Machines.Contains(machine);

    /// <summary>Whether the optional work can be done on this field now.</summary>
    public bool CanCare(PlayerId player, string field, FarmTask task, long tick) =>
        OwnsMachine(player, Machine(task).Id) && task switch
        {
            FarmTask.Cultivate => Phase(player, field, tick) == FieldPhase.Ploughed && !(Find(player, field)?.Cultivated > 0),
            FarmTask.Spray => Phase(player, field, tick) == FieldPhase.Growing && Find(player, field) is { Sprayed: <= 0 } f && Growth(f, tick) < 0.9,
            _ => false,
        };

    /// <summary>Machine hire (nothing for an own machine) plus seed or manure. Hire grows with the size of the field.</summary>
    public long TaskCost(PlayerId player, string field, FarmTask task, string? crop)
    {
        if (Land(player, field) is not { } land) return 0;
        var machine = Machine(task);
        var factor = Math.Pow(Math.Clamp(land.Ha / _def.ReferenceHa, 0.5, 4), _def.RentExponent);
        var hire = _farms.TryGetValue(player, out var f) && f.Machines.Contains(machine.Id) ? 0 : EconomyMath.Round(machine.Hire * factor);
        var material = task switch { FarmTask.Sow => Crop(crop)?.Seed ?? 0, FarmTask.Fertilise => _def.ManureCost, FarmTask.Spray => SprayCost, _ => 0 };
        return hire + material;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartFarmTaskCommand c: Start(c, context); break;
            case BuyMachineCommand c: BuyMachine(c, context); break;
            case AcceptContractCommand c: Accept(c, context); break;
        }
    }

    private void Start(StartFarmTaskCommand c, SimContext context)
    {
        if (Land(c.Player, c.Field) is not { } land)
        {
            context.Publish(new Refused(c.Player, Texts.NotOwned));
            return;
        }
        var farm = Get(c.Player);
        if (!farm.Fields.TryGetValue(c.Field, out var field)) farm.Fields[c.Field] = field = new Field();
        if (field.Pending is not null)
        {
            // already paid: the work can be taken up again, but not swapped for another task
            if (field.Pending != c.Task) context.Publish(new Refused(c.Player, Texts.NoTask));
            return;
        }
        var phase = Phase(c.Player, c.Field, context.Tick);
        var allowed = c.Task switch
        {
            FarmTask.Plough => phase == FieldPhase.Fallow,
            FarmTask.Sow => phase == FieldPhase.Ploughed && Crop(c.Crop) is { } crop && crop.Field == land.Kind,
            FarmTask.Fertilise => phase == FieldPhase.Growing && field.Manure <= 0 && Growth(field, context.Tick) < 0.85,
            FarmTask.Harvest => phase == FieldPhase.Ripe,
            _ => CanCare(c.Player, c.Field, c.Task, context.Tick),
        };
        if (OwnMachineOnly(c.Task) && !OwnsMachine(c.Player, Machine(c.Task).Id)) context.Publish(new Refused(c.Player, Texts.NoMachine));
        else if (!allowed) context.Publish(new Refused(c.Player, phase == FieldPhase.Growing ? Texts.Growing : Texts.NoTask));
        else if (c.Task == FarmTask.Harvest && farm.ShedKg > 0) context.Publish(new Refused(c.Player, Texts.ShedFull));
        else if (!wallet.TrySpend(c.Player, TaskCost(c.Player, c.Field, c.Task, c.Crop), Texts.Purchase, context))
            context.Publish(new Refused(c.Player, Texts.NoMoney));
        else (field.Pending, field.PendingCrop) = (c.Task, c.Task == FarmTask.Sow ? c.Crop : null);
    }

    private void BuyMachine(BuyMachineCommand c, SimContext context)
    {
        var machine = _def.Machines.FirstOrDefault(m => m.Id == c.Machine);
        if (machine is null) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (Get(c.Player).Machines.Contains(machine.Id)) context.Publish(new Refused(c.Player, Texts.Owned));
        else if (!wallet.TrySpend(c.Player, machine.Buy, Texts.Purchase, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else Get(c.Player).Machines.Add(machine.Id);
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case FarmWorkDone work: Finish(work, context); break;
            case CropDelivered delivery: Deliver(delivery, context); break;
        }
    }

    private void Finish(FarmWorkDone work, SimContext context)
    {
        if (Find(work.Player, work.Field) is not { Pending: { } task } f || Land(work.Player, work.Field) is not { } land) return;
        var quality = double.IsFinite(work.Quality) ? Math.Clamp(work.Quality, 0, 1) : 0;
        var crop = f.PendingCrop;
        (f.Pending, f.PendingCrop) = (null, null);
        switch (task)
        {
            case FarmTask.Plough:
                (f.Ploughed, f.Ground) = (true, quality);
                f.Exhaustion = Math.Max(0, f.Exhaustion - 0.02);
                break;
            case FarmTask.Sow:
                (f.Crop, f.Sowing, f.SownTick, f.Manure, f.Sprayed) = (crop, quality, context.Tick, 0, 0);
                break;
            case FarmTask.Cultivate:
                f.Cultivated = quality;
                break;
            case FarmTask.Spray:
                f.Sprayed = quality;
                break;
            case FarmTask.Fertilise:
                f.Manure = quality;
                f.Exhaustion = Math.Max(0, f.Exhaustion - 0.03);
                break;
            default:
                Harvest(Get(work.Player), f, land, quality, context.Tick);
                break;
        }
    }

    /// <summary>Weather and pests on a parcel today: 1, or less.</summary>
    public Func<FieldDef, double>? YieldScale { get; set; }

    /// <summary>The regional market: what a delivery of this crop and weight by this player fetches, relative to the list price.</summary>
    public Func<PlayerId, string, long, double>? MarketPrice { get; set; }

    private void Harvest(Farm farm, Field f, FieldDef land, double quality, long tick)
    {
        if (Crop(f.Crop) is not { } c) return;
        var rotates = f.History.Count == 2 && f.History[0] != f.History[1] && !f.History.Contains(c.Id);
        var kg = c.Kg * (0.6 + 0.4 * f.Ground) * (0.5 + 0.5 * f.Sowing) * (1 + _def.ManureBonus * f.Manure) * Growth(f, tick)
            * EconomyMath.BodemFactor(land.Soil) * Math.Clamp(land.Ha / _def.ReferenceHa, 0.5, 4) * (1 - f.Exhaustion)
            * (1 + (rotates ? _def.RotationBonus : 0)) * quality
            * (1 + CultivateBonus * f.Cultivated) * (1 + SprayBonus * f.Sprayed) * (YieldScale?.Invoke(land) ?? 1);
        (farm.ShedCrop, farm.ShedKg) = (c.Id, EconomyMath.Round(kg));
        var tired = f.History.Count > 0 && f.History[^1] == c.Id ? 0.08 : rotates ? 0.02 : 0.04;
        f.Exhaustion = Math.Min(_def.ExhaustionMax, f.Exhaustion + tired);
        f.History.Add(c.Id);
        if (f.History.Count > 2) f.History.RemoveAt(0);
        (f.Crop, f.Ploughed, f.Ground, f.Sowing, f.Manure, f.Cultivated, f.Sprayed) = (null, false, 0, 0, 0, 0, 0);
    }

    private void Deliver(CropDelivered d, SimContext context)
    {
        if (!_farms.TryGetValue(d.Player, out var farm) || farm.ShedKg <= 0 || Crop(farm.ShedCrop) is not { } c) return;
        var quality = double.IsFinite(d.Quality) ? Math.Clamp(d.Quality, 0, 1) : 0;
        var basis = EconomyMath.Round(farm.ShedKg * c.PricePerKg * quality * (MarketPrice?.Invoke(d.Player, c.Id, farm.ShedKg) ?? 1));
        var bonus = Fill(farm, c.Id, farm.ShedKg, context.Tick);
        (farm.ShedCrop, farm.ShedKg) = (null, 0);
        career.Earn(d.Player, "landbouw", basis, Texts.Farm, context, xp: catalog.Rules.Jobs.RoundXp, count: 1);
        if (bonus > 0) career.Earn(d.Player, "landbouw", bonus, Texts.Contract, context);
    }

    /// <summary>The contracts on offer today that this player has not taken yet.</summary>
    public List<FarmContract> Offers(PlayerId player, long tick)
    {
        var offers = FarmContracts.Offer(tick / EconomyMath.DayTicks, player.Value, _def.Crops);
        if (_farms.TryGetValue(player, out var f))
            offers.RemoveAll(o => f.Closed.Contains(o.Id) || f.Contracts.Exists(c => c.Id == o.Id));
        return offers;
    }

    /// <summary>The running contracts.</summary>
    public IEnumerable<FarmContract> Contracts(PlayerId player, long tick) =>
        _farms.TryGetValue(player, out var f) ? f.Contracts.Where(c => c.Deadline > tick) : [];

    private static void Close(Farm farm, FarmContract c)
    {
        farm.Contracts.Remove(c);
        farm.Closed.Add(c.Id);
        if (farm.Closed.Count > ContractsKept) farm.Closed.RemoveAt(0);
    }

    private void Accept(AcceptContractCommand c, SimContext context)
    {
        var farm = Get(c.Player);
        foreach (var old in farm.Contracts.Where(x => x.Deadline <= context.Tick).ToArray()) Close(farm, old);
        var offer = Offers(c.Player, context.Tick).Find(o => o.Id == c.Contract);
        if (offer is null) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (farm.Contracts.Count >= FarmContracts.MaxActive) context.Publish(new Refused(c.Player, Texts.Full));
        else farm.Contracts.Add(offer with { Deadline = context.Tick + offer.Deadline });
    }

    // a delivery counts for the contracts of that crop, the most urgent first; a full one pays its bonus once
    private static long Fill(Farm farm, string crop, long kg, long tick)
    {
        long bonus = 0;
        foreach (var c in farm.Contracts.Where(x => x.Crop == crop && x.Deadline > tick).OrderBy(x => x.Deadline).ThenBy(x => x.Id, StringComparer.Ordinal).ToArray())
        {
            if (kg <= 0) break;
            var part = Math.Min(c.Kg - c.Delivered, kg);
            kg -= part;
            farm.Contracts[farm.Contracts.IndexOf(c)] = c with { Delivered = c.Delivered + part };
            if (c.Delivered + part < c.Kg) continue;
            bonus += c.Bonus;
            Close(farm, c with { Delivered = c.Kg });
        }
        return bonus;
    }

    public JsonNode Save() => SaveJson.Players(_farms, farm =>
    {
        var fields = new JsonObject();
        foreach (var (id, f) in farm.Fields.OrderBy(x => x.Key, StringComparer.Ordinal))
            fields[id] = new JsonObject
            {
                ["ploughed"] = f.Ploughed, ["crop"] = f.Crop, ["sown"] = f.SownTick, ["ground"] = f.Ground, ["sowing"] = f.Sowing,
                ["manure"] = f.Manure, ["cultivated"] = f.Cultivated, ["sprayed"] = f.Sprayed, ["exhaustion"] = f.Exhaustion, ["pending"] = f.Pending is { } p ? (int)p : -1,
                ["pendingCrop"] = f.PendingCrop, ["history"] = new JsonArray(f.History.Select(h => (JsonNode)JsonValue.Create(h)!).ToArray()),
            };
        return new JsonObject
        {
            ["fields"] = fields, ["machines"] = SaveJson.Strings(farm.Machines), ["shedCrop"] = farm.ShedCrop, ["shedKg"] = farm.ShedKg,
            ["contracts"] = new JsonArray(farm.Contracts.Select(c => (JsonNode)new JsonObject
            {
                ["id"] = c.Id, ["crop"] = c.Crop, ["kg"] = c.Kg, ["delivered"] = c.Delivered, ["bonus"] = c.Bonus, ["deadline"] = c.Deadline,
            }).ToArray()),
            ["closed"] = new JsonArray(farm.Closed.Select(x => (JsonNode)JsonValue.Create(x)!).ToArray()),
        };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _farms, o =>
    {
        var farm = new Farm { ShedCrop = SaveJson.String(o["shedCrop"]), ShedKg = Math.Max(0, SaveJson.Long(o["shedKg"])) };
        farm.Machines.UnionWith(SaveJson.Strings(o["machines"]));
        foreach (var (id, node) in o["fields"] as JsonObject ?? [])
        {
            if (node is null) continue;
            var pending = SaveJson.Int(node["pending"], -1);
            var f = new Field
            {
                Ploughed = SaveJson.Bool(node["ploughed"]), Crop = SaveJson.String(node["crop"]), SownTick = SaveJson.Long(node["sown"]),
                Ground = SaveJson.Double(node["ground"]), Sowing = SaveJson.Double(node["sowing"]), Manure = SaveJson.Double(node["manure"]),
                Exhaustion = SaveJson.Double(node["exhaustion"]), Cultivated = SaveJson.Double(node["cultivated"]),
                Sprayed = SaveJson.Double(node["sprayed"]), Pending = Enum.IsDefined((FarmTask)pending) ? (FarmTask)pending : null,
                PendingCrop = SaveJson.String(node["pendingCrop"]),
            };
            f.History.AddRange(SaveJson.Strings(node["history"]).Take(2));
            farm.Fields[id] = f;
        }
        foreach (var n in (o["contracts"] as JsonArray ?? []).OfType<JsonObject>().Take(FarmContracts.MaxActive))
            farm.Contracts.Add(new FarmContract(SaveJson.String(n["id"]) ?? "", SaveJson.String(n["crop"]) ?? "",
                Math.Max(0, SaveJson.Long(n["kg"])), Math.Max(0, SaveJson.Long(n["delivered"])),
                Math.Max(0, SaveJson.Long(n["bonus"])), SaveJson.Long(n["deadline"])));
        farm.Closed.AddRange(SaveJson.Strings(o["closed"]).Take(ContractsKept));
        return farm;
    });
}
