using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

public sealed record HireWorkerCommand(PlayerId Player, int Skill) : ICommand;
public sealed record FireWorkerCommand(PlayerId Player, int Worker) : ICommand;
/// <summary>Whether the hands work this parcel.</summary>
public sealed record AssignParcelCommand(PlayerId Player, string Parcel, bool Staff) : ICommand;
/// <summary>Whether the harvest of the hands goes to the own store instead of being sold.</summary>
public sealed record StaffStoreCommand(PlayerId Player, bool Store) : ICommand;

public sealed record FarmWorker(int Id, int Skill)
{
    private static readonly string[] First = ["Jelle", "Marrit", "Sieb", "Hinke", "Tjitse", "Geeske", "Roelf", "Aaltje", "Berend", "Femke", "Harm", "Jildou"];
    private static readonly string[] Bynames = ["van de Wierde", "van de Klei", "aan de Dijk", "van het Zijl", "van de Horn", "uit het Meer"];

    public string Name => $"{First[Id % First.Length]} {Bynames[Id / First.Length % Bynames.Length]}";
}

/// <summary>
/// Hired farm hands (farmstaff.js): each game day they work the parcels given to them after the crop plan, the ripe ones
/// first, for a share of the yield of handwork, against wages, diesel and seed. Per player.
/// </summary>
public sealed class FarmStaffSystem(PropertySystem property, FarmSystem farm, WalletSystem wallet) : ISystem
{
    public const int Most = 60, ForemanBundle = 3, ManagementScale = 40;
    public const double HectaresPerDay = 20, DieselPerLitre = 1.6, HarvestLitres = 7, SowLitres = 10;
    private static readonly TextKey Wages = new("economy.reason.wages"), Costs = new("economy.reason.fieldcosts"), Unpaid = new("economy.staff.unpaid");

    public static long Wage(int skill) => skill switch { 3 => 200, 2 => 95, _ => 70 };
    public static double Share(int skill) => skill switch { 3 => 0.8, 2 => 0.75, _ => 0.7 };
    public static double Capacity(int skill) => HectaresPerDay * (skill == 3 ? ForemanBundle : 1);

    private sealed class Staff
    {
        public readonly List<FarmWorker> Workers = [];
        public int Next;
        public long Ticks;
        public bool Store;
        public readonly HashSet<string> Parcels = new(StringComparer.Ordinal);
        /// <summary>What was done on each parcel today: whether it was a harvest.</summary>
        public readonly Dictionary<string, bool> Worked = new(StringComparer.Ordinal);
    }

    private readonly Dictionary<PlayerId, Staff> _staff = [];

    public string Key => "economy.staff";

    public IReadOnlyList<FarmWorker> Of(PlayerId player) => _staff.TryGetValue(player, out var s) ? s.Workers : [];

    public bool Assigned(PlayerId player, string parcel) => _staff.TryGetValue(player, out var s) && s.Parcels.Contains(parcel);

    public bool Stores(PlayerId player) => _staff.TryGetValue(player, out var s) && s.Store;

    /// <summary>True for a harvest, false for field work, null when the hands were not on this parcel today.</summary>
    public bool? Worked(PlayerId player, string parcel) =>
        _staff.TryGetValue(player, out var s) && s.Worked.TryGetValue(parcel, out var harvest) ? harvest : null;

    private Staff Get(PlayerId player)
    {
        if (!_staff.TryGetValue(player, out var s)) _staff[player] = s = new Staff();
        return s;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case HireWorkerCommand hire when hire.Skill is >= 1 and <= 3:
                var s = Get(hire.Player);
                if (s.Workers.Count >= Most) return;
                // the first day's wage is the signing fee
                if (!wallet.TrySpend(hire.Player, Wage(hire.Skill), Wages, context)) context.Publish(new Refused(hire.Player, Texts.NoMoney));
                else s.Workers.Add(new FarmWorker(s.Next++, hire.Skill));
                break;
            case FireWorkerCommand fire:
                Dismiss(fire);
                break;
            case AssignParcelCommand assign when property.OwnsParcel(assign.Player, assign.Parcel):
                if (assign.Staff) Get(assign.Player).Parcels.Add(assign.Parcel);
                else if (_staff.TryGetValue(assign.Player, out var of))
                {
                    of.Parcels.Remove(assign.Parcel);
                    of.Worked.Remove(assign.Parcel);
                }
                break;
            case StaffStoreCommand store:
                Get(store.Player).Store = store.Store;
                break;
        }
    }

    // apart, so that the lambda allocates only when somebody is dismissed
    private void Dismiss(FireWorkerCommand fire)
    {
        if (_staff.TryGetValue(fire.Player, out var from)) from.Workers.RemoveAll(w => w.Id == fire.Worker);
    }

    public void Tick(SimContext context)
    {
        if (context.Clock is not null) return;
        // by index: a foreach over the list boxes its enumerator every tick
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i] is var player && player.Connected && _staff.TryGetValue(player.Id, out var s) && ++s.Ticks >= EconomyMath.DayTicks)
            {
                s.Ticks = 0;
                Day(player.Id, s, context);
            }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not NightPassed) return;
        foreach (var player in context.Players)
            if (player.Connected && _staff.TryGetValue(player.Id, out var s)) Day(player.Id, s, context);
    }

    private void Day(PlayerId player, Staff staff, SimContext context)
    {
        staff.Worked.Clear();
        staff.Parcels.RemoveWhere(id => !property.OwnsParcel(player, id));
        if (staff.Workers.Count == 0 || staff.Parcels.Count == 0) return;
        var wages = staff.Workers.Sum(w => Wage(w.Skill));
        if (!wallet.TrySpend(player, wages, Wages, context))
        {
            context.Publish(new Refused(player, Unpaid));
            return;
        }
        var parcels = staff.Parcels.Order(StringComparer.Ordinal).ToList();
        // a big holding is harder to run: what is leased out and what the hands work
        var managed = parcels.Union(property.ParcelsOf(player).Where(id => property.Field(player, id) is null)).Count();
        var management = 1 / (1 + (double)managed / ManagementScale);
        var share = staff.Workers.Sum(w => Share(w.Skill) * Capacity(w.Skill)) / staff.Workers.Sum(w => Capacity(w.Skill));
        var room = staff.Workers.Sum(w => Capacity(w.Skill));
        long income = 0, costs = 0;
        foreach (var id in parcels.OrderBy(id => farm.Phase(player, id, context.Tick) == FieldPhase.Ripe ? 0 : 1))
        {
            // leased land has no field
            if (property.Field(player, id) is not { } land || land.Ha > room || farm.Phase(player, id, context.Tick) == FieldPhase.Growing
                || farm.PendingTask(player, id) is not null) continue;
            room -= land.Ha;
            var harvest = farm.Phase(player, id, context.Tick) == FieldPhase.Ripe;
            var (crop, kg, spent) = farm.StaffWork(player, id, share * management, context.Tick);
            staff.Worked[id] = harvest;
            costs += spent;
            if (crop is null) continue;
            // the store holds one crop: what does not fit is sold
            if (staff.Store && farm.CanStore(player, crop)) farm.AddCrop(player, crop, kg);
            else income += EconomyMath.Round(kg * farm.Price(crop, context.Tick));
        }
        if (income > 0) wallet.Earn(player, income, Texts.Farm, context);
        if (costs > 0) wallet.TrySpend(player, Math.Min(costs, wallet.Balance(player)), Costs, context);
    }

    public JsonNode Save() => SaveJson.Players(_staff, s => new JsonObject
    {
        ["next"] = s.Next, ["ticks"] = s.Ticks, ["store"] = s.Store, ["parcels"] = SaveJson.Strings(s.Parcels),
        ["worked"] = new JsonObject(s.Worked.OrderBy(w => w.Key, StringComparer.Ordinal).Select(w => KeyValuePair.Create(w.Key, (JsonNode?)w.Value))),
        ["workers"] = new JsonArray([.. s.Workers.Select(w => (JsonNode)new JsonArray(w.Id, w.Skill))]),
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _staff, o =>
    {
        var s = new Staff { Next = (int)SaveJson.Long(o["next"]), Ticks = SaveJson.Long(o["ticks"]) };
        s.Store = SaveJson.Bool(o["store"]);
        s.Parcels.UnionWith(SaveJson.Strings(o["parcels"]));
        foreach (var (parcel, harvest) in o["worked"] as JsonObject ?? []) s.Worked[parcel] = SaveJson.Bool(harvest);
        foreach (var row in (o["workers"] as JsonArray ?? []).Take(Most))
            if (row is JsonArray w)
                s.Workers.Add(new FarmWorker((int)SaveJson.Long(w[0]), Math.Clamp((int)SaveJson.Long(w[1]), 1, 3)));
        return s;
    });
}
