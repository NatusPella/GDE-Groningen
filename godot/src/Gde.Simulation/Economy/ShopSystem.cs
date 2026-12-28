using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

/// <summary>Shop counters and what each player carries: weapons with ammunition and food to take away.</summary>
public sealed class ShopSystem(EconomyCatalog catalog, WalletSystem wallet, GarageSystem garage) : ISystem
{
    private sealed class Bag
    {
        public readonly Dictionary<string, int> Weapons = new(StringComparer.Ordinal);   // weapon -> rounds (0 for melee)
        public readonly Dictionary<string, int> Food = new(StringComparer.Ordinal);
    }

    private readonly Dictionary<PlayerId, Bag> _bags = [];

    public string Key => "economy.shop";

    public const string VendingItem = "muurkroket";
    public const int VendingPrice = 3, VendingHealth = 8;

    private Bag Get(PlayerId player)
    {
        if (!_bags.TryGetValue(player, out var bag)) _bags[player] = bag = new Bag();
        return bag;
    }

    public bool HasWeapon(PlayerId player, string weapon) => _bags.TryGetValue(player, out var b) && b.Weapons.ContainsKey(weapon);
    public int Ammo(PlayerId player, string weapon) => _bags.TryGetValue(player, out var b) ? b.Weapons.GetValueOrDefault(weapon) : 0;
    public int Food(PlayerId player, string food) => _bags.TryGetValue(player, out var b) ? b.Food.GetValueOrDefault(food) : 0;

    /// <summary>Gives or takes carried snacks, for what is shipped to or from this player.</summary>
    public void AddFood(PlayerId player, string food, int amount)
    {
        var bag = Get(player);
        var left = bag.Food.GetValueOrDefault(food) + amount;
        if (left > 0) bag.Food[food] = left;
        else bag.Food.Remove(food);
    }

    internal void MoveFood(PlayerId from, PlayerId to, string food, int amount)
    {
        var bag = Get(from);
        var left = bag.Food.GetValueOrDefault(food) - amount;
        if (left > 0) bag.Food[food] = left;
        else bag.Food.Remove(food);
        Get(to).Food[food] = Food(to, food) + amount;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BuyCommand buy: Buy(buy, context); break;
            case SellWeaponCommand sell: Sell(sell, context); break;
            case EatCommand eat: Eat(eat, context); break;
            case VendingCommand vend:
                if (Paid(vend.Player, VendingItem, VendingPrice, context)) context.Publish(new FoodEaten(vend.Player, VendingItem, VendingHealth));
                break;
        }
    }

    private void Buy(BuyCommand c, SimContext context)
    {
        if (catalog.Vehicles.TryGetValue(c.Item, out var vehicle) && vehicle.Shop == c.Shop)
        {
            garage.Buy(c.Player, vehicle, context);
            return;
        }
        if (!catalog.Items.TryGetValue(c.Item, out var item) || !item.Shops.Contains(c.Shop))
        {
            context.Publish(new Refused(c.Player, Texts.Unknown));
            return;
        }
        switch (item.Kind)
        {
            case "weapon": BuyWeapon(c.Player, item, context); break;
            case "food":
                if (c.TakeAway && Food(c.Player, item.Id) >= catalog.Rules.FoodStashMax) context.Publish(new Refused(c.Player, Texts.Full));
                else if (Paid(c.Player, item.Id, item.Price, context))
                {
                    if (c.TakeAway) Get(c.Player).Food[item.Id] = Food(c.Player, item.Id) + 1;
                    else context.Publish(new FoodEaten(c.Player, item.Id, item.Health));
                }
                break;
            default:
                if (Paid(c.Player, item.Id, item.Price, context)) context.Publish(new ArmorBought(c.Player, item.Armor));
                break;
        }
    }

    private bool Paid(PlayerId player, string item, long price, SimContext context)
    {
        if (!wallet.TrySpend(player, price, Texts.Purchase, context))
        {
            context.Publish(new Refused(player, Texts.NoMoney));
            return false;
        }
        context.Publish(new ItemBought(player, item, price));
        return true;
    }

    private void BuyWeapon(PlayerId player, ItemDef w, SimContext context)
    {
        if (!HasWeapon(player, w.Id))
        {
            if (Paid(player, w.Id, w.Price, context)) Get(player).Weapons[w.Id] = w.Melee ? 0 : Math.Min(w.Cap, w.Ammo);
            return;
        }
        var have = Ammo(player, w.Id);
        if (w.Melee) context.Publish(new Refused(player, Texts.Owned));
        else if (have >= w.Cap) context.Publish(new Refused(player, Texts.Full));
        else
        {
            var gain = Math.Min(w.Ammo, w.Cap - have);
            if (Paid(player, w.Id, EconomyMath.AmmoPrice(w.AmmoPrice, w.Ammo, gain), context)) Get(player).Weapons[w.Id] = have + gain;
        }
    }

    private void Sell(SellWeaponCommand c, SimContext context)
    {
        if (!HasWeapon(c.Player, c.Weapon) || !catalog.Items.TryGetValue(c.Weapon, out var w))
        {
            context.Publish(new Refused(c.Player, Texts.NotOwned));
            return;
        }
        wallet.Earn(c.Player, EconomyMath.GunResale(w, Ammo(c.Player, c.Weapon)), Texts.Sale, context);
        Get(c.Player).Weapons.Remove(c.Weapon);
    }

    private void Eat(EatCommand c, SimContext context)
    {
        var have = Food(c.Player, c.Food);
        if (have <= 0 || !catalog.Items.TryGetValue(c.Food, out var item))
        {
            context.Publish(new Refused(c.Player, Texts.NotOwned));
            return;
        }
        Get(c.Player).Food[c.Food] = have - 1;
        context.Publish(new FoodEaten(c.Player, c.Food, item.Health));
    }

    public int Cap(string weapon) => catalog.Items[weapon].Cap;

    /// <summary>A weapon bought outside the counter (the back room of the pawn shop): the gun if new, the rounds on top.</summary>
    internal void Grant(PlayerId player, string weapon, int rounds) =>
        Get(player).Weapons[weapon] = Math.Min(catalog.Items[weapon].Cap, Ammo(player, weapon) + rounds);

    /// <summary>The combat system reports the rounds left, so a save keeps the real amount.</summary>
    public void SetAmmo(PlayerId player, string weapon, int rounds)
    {
        if (HasWeapon(player, weapon)) Get(player).Weapons[weapon] = Math.Clamp(rounds, 0, catalog.Items[weapon].Cap);
    }

    /// <summary>Weapons and food of an old game. Ammo null means unlimited: a full weapon here. Never takes anything away.</summary>
    public void Import(PlayerId player, IReadOnlyDictionary<string, long?> ammo, IReadOnlyDictionary<string, long> food)
    {
        var bag = Get(player);
        foreach (var (id, rounds) in ammo)
            if (catalog.Items.TryGetValue(id, out var w) && w.Kind == "weapon")
                bag.Weapons[id] = Math.Max(bag.Weapons.GetValueOrDefault(id), w.Melee ? 0 : (int)Math.Clamp(rounds ?? w.Cap, 0, w.Cap));
        foreach (var (id, n) in food)
            if (n > 0 && catalog.Items.ContainsKey(id))
                bag.Food[id] = Math.Max(bag.Food.GetValueOrDefault(id), (int)Math.Min(n, catalog.Rules.FoodStashMax));
    }

    public void Tick(SimContext context) { }

    public JsonNode Save() => SaveJson.Players(_bags, b => new JsonObject { ["weapons"] = Counts(b.Weapons), ["food"] = Counts(b.Food) });

    private static JsonObject Counts(Dictionary<string, int> map)
    {
        var o = new JsonObject();
        foreach (var (id, n) in map.OrderBy(x => x.Key, StringComparer.Ordinal)) o[id] = n;
        return o;
    }

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _bags, o =>
    {
        var bag = new Bag();
        foreach (var (id, n) in o["weapons"] as JsonObject ?? [])
            if (catalog.Items.TryGetValue(id, out var w)) bag.Weapons[id] = Math.Clamp(SaveJson.Int(n), 0, w.Cap);
        foreach (var (id, n) in o["food"] as JsonObject ?? [])
            if (catalog.Items.ContainsKey(id)) bag.Food[id] = Math.Clamp(SaveJson.Int(n), 0, catalog.Rules.FoodStashMax);
        return bag;
    });
}
