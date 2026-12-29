using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>
/// A game of the JavaScript version handed to the systems that own its parts, once per player. Everything only adds:
/// a save made before this existed takes it over too, without losing what was earned since. The export itself stays
/// in the save, so parts without a system here (rented land, yards, fish book) are not lost either.
/// </summary>
public sealed partial class GameSession
{
    private void TakeOver(PlayerId player, ImportedGame game, int before, SimContext context)
    {
        // what an earlier build already handed over is not handed over again: money, debt and sold things stay as they are
        if (before < 2) TakeOverBase(player, game, context);
        if (before < 3) TakeOverRest(player, game, context);
        TakeOverNeighboursAndRegions(player, game, context);
        if (before < 5) TakeOverSmall(player, game, before, context);
        if (before < 6) TakeOverPostgame(player, game);
        if (before < 7) GiveStarterLook(player, game.Property.HeroColor, game.Property.HeroUpgrades);
    }

    /// <summary>The paint and parts the old game put on the car of the story.</summary>
    public void GiveStarterLook(PlayerId player, string? colour, IReadOnlyList<string> upgrades)
    {
        Economy.Garage.GiveStarters(player);
        var paint = 0;
        foreach (var (id, rgb) in TrafficLooks.ShopPaints)
            if (string.Equals(colour, $"#{rgb:x6}", StringComparison.OrdinalIgnoreCase)) paint = TrafficLooks.ShopPaint(id);
        Economy.Garage.Restyle(player, "escapade", paint, upgrades);
    }

    private void TakeOverBase(PlayerId player, ImportedGame game, SimContext context)
    {
        var economy = Economy;
        economy.Wallet.Import(player, game.Money);
        Map.Import(player, game.Unmodelled["kaart"]);
        Clock.ImportDay(game.Progress.CalendarDay, context);

        var progress = game.Progress;
        var anita = game.Character == HeroCharacter.Tessa;
        // a finished side mission is a keepsake flag in the old story
        const string keepsake = "aandenken:zij:";
        var sides = progress.Flags.Where(f => f.StartsWith(keepsake, StringComparison.Ordinal)).Select(f => f[keepsake.Length..]);
        Story.Import(player, progress.StepsDone.Concat(progress.StepsSkipped).Concat(progress.StepsWaived).Concat(sides), progress.PickedStep, anita);
        if (!progress.Gated) Gate.OpenEverything(player);

        var property = game.Property;
        foreach (var v in property.Vehicles)
        {
            var spec = VehicleCatalog.All.FirstOrDefault(s => s.Id == v.Model);
            var added = economy.Garage.Import(player, v.Model, v.Upgrades, v.Lost, v.Position,
                (int)Math.Round(v.Health ?? 100), (v.Raw["dents"] as JsonArray)?.Count ?? 0, v.Flat);
            // one that stood somewhere stands there again; boats and aircraft are brought on request
            if (added && spec is not null && v is { Lost: false, InGarage: false, Position: { } at }
                && spec.Family is not (VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter))
                Vehicles.Spawn(v.Model, at.X, at.Y, v.Heading);
        }

        var inventory = game.Inventory;
        economy.Shop.Import(player, inventory.Ammo, inventory.Food);
        var spots = At(game.Unmodelled["meubels"], "plekken") as JsonObject;
        foreach (var item in inventory.Furniture.Concat(inventory.FurniturePending))
            economy.Home.Import(player, item, spots?[item] is JsonValue v && v.TryGetValue(out string? spot) ? spot : null);
        Combat.Import(player, game.Vitals.Health, game.Vitals.Armor, inventory.Weapon);

        foreach (var parcel in property.Parcels)
            economy.Property.ImportParcel(player, parcel.Id, parcel.PricePaid,
                parcel.Raw["m"] is JsonValue m && m.TryGetValue(out string? mode) && mode == "leased", parcel.Kind == "w" ? "w" : "a", parcel.Hectares);
        foreach (var house in Strings(At(game.Personal["gebieden"], "huizen")))
            if (house.StartsWith("h:", StringComparison.Ordinal)) economy.Property.ImportHouse(player, house[2..]);
        ImportBuildings(player, game);
        var debt = (long)property.Debt;
        if (game.Personal["boerderij"] is JsonObject farm)
        {
            economy.Farm.Import(player, farm, context.Tick);
            debt += (long)Math.Clamp(Number(At(At(farm["boek"], "lening"), "schuld")) ?? 0, 0, 1e7);
            ImportFarmLand(player, At(farm["bedrijf"], "percelen") as JsonObject);
        }
        Business.Loans.Import(player, debt);
        ImportCareers(player, At(game.Personal["loopbaan"], "vakken") as JsonObject);

        var shops = game.Unmodelled["shops"] as JsonObject;
        Wardrobe.ImportOldGame(player, shops?["kleding"], shops?["uiterlijk"], property.Outfits, anita);

        // the achievements follow by themselves: progress hears GameImported
    }

    // bought land of the farm; rented land has no rent here yet and stays in the kept export
    private void ImportFarmLand(PlayerId player, JsonObject? parcels)
    {
        foreach (var (id, node) in parcels ?? [])
        {
            if (At(node, "status") is not JsonValue status || !status.TryGetValue(out string? s) || s != "gekocht") continue;
            if (PlaceCatalog.Parcels.FirstOrDefault(p => p.Id == id) is not { Offer: not Gde.Places.LandOffer.Start } p) continue;
            Economy.Property.ImportParcel(player, id, p.Price, false, p.Kind, p.Ha);
        }
    }

    private void ImportCareers(PlayerId player, JsonObject? trades)
    {
        foreach (var (trade, node) in trades ?? [])
            Economy.Career.Import(player, trade, (long)(Number(At(node, "xp")) ?? 0), Number(At(node, "n")) ?? 0, Strings(At(node, "uniek")));
    }

    private void ImportBuildings(PlayerId player, ImportedGame game)
    {
        if (game.Property.Buildings is not JsonValue packed || !packed.TryGetValue(out string? text)) return;
        var state = At(game.Personal["bezit"], "bstate") as JsonObject;
        foreach (var id in IdSet(text))
        {
            var own = state?[id.ToString(System.Globalization.CultureInfo.InvariantCulture)] as JsonObject;
            Business.Premises.Import(player, id, (long)(Number(own?["p"]) ?? 0), Number(own?["q"]) ?? 100);
        }
    }

    // bezit.js encodeIdSet: ascending ids as base64 of the differences, seven bits a byte
    public static List<long> IdSet(string packed)
    {
        var ids = new List<long>();
        var bytes = new byte[packed.Length];
        if (!Convert.TryFromBase64String(packed, bytes, out var length)) return ids;
        long value = 0, previous = 0;
        var shift = 0;
        for (var i = 0; i < length && ids.Count < 5000; i++)
        {
            value += (long)(bytes[i] & 127) << shift;
            if ((bytes[i] & 128) != 0)
            {
                if ((shift += 7) > 49) break;
                continue;
            }
            ids.Add(previous += value);
            (value, shift) = (0, 0);
        }
        return ids;
    }

    private static IEnumerable<string> Strings(JsonNode? node) =>
        node is JsonArray array ? array.OfType<JsonValue>().Select(v => v.TryGetValue(out string? s) ? s : null).OfType<string>() : [];

    // a field of a value that is not an object is simply not there
    private static JsonNode? At(JsonNode? node, string key) => (node as JsonObject)?[key];

    private static double? Number(JsonNode? node) =>
        node is JsonValue v && v.TryGetValue(out double x) && double.IsFinite(x) ? x : null;
}
