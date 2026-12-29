using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>
/// The rest of an old game (import level 3). Also runs for a slot that was imported before, so every part only fills
/// what is empty or keeps the higher number. What has no place here stays in the export kept in the save.
/// </summary>
public sealed partial class GameSession
{
    private void TakeOverRest(PlayerId player, ImportedGame game, SimContext context)
    {
        var save = game.Unmodelled;
        var mine = game.Personal;

        Progress.ImportStats(player, game.Stats);
        foreach (var (key, record) in game.Achievements.Challenges)
        {
            var (id, mode) = OldRecords.Split(key);
            var level = mode switch
            {
                "ontspannen" => Gde.Activities.Difficulty.Relaxed, "uitdagend" => Gde.Activities.Difficulty.Hard, _ => Gde.Activities.Difficulty.Normal,
            };
            if (record.Best is { } best) Activities.ImportRecord(player, id, level, best, record.Medal, record.Runs);
        }

        ImportPaint(player, game);
        var looks = At(mine["tuningLook"], "voertuigen") as JsonObject;
        foreach (var (vehicle, node) in looks ?? [])
            Looks.Import(player, vehicle, Word(At(node, "code")),
                (At(node, "builds") as JsonArray ?? []).Select(b => Word(At(b, "code"))));

        var goal = save["doel"];
        Map.Import(player, Word(save["kaart"]),
            Number(At(goal, "x")) is { } gx && Number(At(goal, "y")) is { } gy ? new WorldPos(gx, gy) : null);
        Exploration.ImportConquered(player, Strings(At(mine["gebieden"], "beloond")));

        ImportHomes(player, save, context);
        ImportDifficulty(player, save, context);
        if (save["stad"] is JsonObject city) CityState.Import(player, city);
        if (save["buren"] is JsonArray neighbours) Interiors.ImportNeighbours(player, neighbours, context.Tick * Simulation.TickSeconds);
        Services.Scenes.ImportEchoes(player, (save["straatVervolg"] as JsonArray ?? []).Select(v => Word(At(v, "kind"))));
        Cheating.Import(player, Strings(At(save["streken"], "on")));
        if (save["honger"] is JsonObject hunger) Combat.ImportHunger(player, Number(hunger["h"]) ?? 0, Number(hunger["b"]) ?? 0);

        foreach (var (job, node) in At(save["bijbaan"], "jobs") as JsonObject ?? [])
            SideJobs.Import(player, job, Whole(At(node, "rounds")), Whole(At(node, "shifts")));
        if (save["vracht"] is JsonObject freight) Freight.Import(player, freight);
        if (save["financien"] is JsonObject books) Ledger.Import(player, books, context.Clock?.Nights ?? 0);

        if (At(mine["visboek"], "soorten") is JsonObject species) Activities.ImportCatches(player, species.Select(s => s.Key));
        if (mine["hengeltuig"] is JsonObject gear)
            Activities.ImportTackle(player, Word(gear["hengel"]), Whole(gear["upgrades"]), Word(At(gear["aas"], "id")), Whole(At(gear["aas"], "n")));
        foreach (var animal in (At(mine["dieren"], "dieren") as JsonArray ?? []).OfType<JsonObject>())
            if (Word(animal["id"]) is "kat" or "hond")
                Countryside.ImportPet(player, Word(animal["id"]) == "kat" ? AnimalKind.Cat : AnimalKind.Dog, Whole(animal["verzorgd"]));
        if (mine["voetbalCarriere"] is JsonObject career) Football.Import(player, career, context.Random.Next());

        Economy.Policy.Import(player, Strings(At(mine["beleid"], "gekocht")));
        if (Number(At(At(At(mine["reputatie"], "perSpeler"), "lokaal"), "score")) is { } score) Business.Reputation.Import(player, score);
        foreach (var (bar, node) in At(mine["snackChain"], "outlets") as JsonObject ?? [])
            Business.Chain.Import(player, bar, Whole(At(node, "level")), Number(At(node, "till")) ?? 0);
    }

    /// <summary>Import level 4: what the neighbours remember (save.buren) and the neighbourhoods and sights already seen.</summary>
    private void TakeOverNeighboursAndRegions(PlayerId player, ImportedGame game, SimContext context)
    {
        // [cell "x,y", times, seconds ago, homes]; the homes are seeds of the old world and have no building here
        var memories = new List<(int X, int Y, int Count, double Age)>();
        foreach (var row in (game.Unmodelled["buren"] as JsonArray ?? []).OfType<JsonArray>())
        {
            if (row.Count < 3 || Word(row[0])?.Split(',') is not [var x, var y]
                || !int.TryParse(x, CultureInfo.InvariantCulture, out var cx) || !int.TryParse(y, CultureInfo.InvariantCulture, out var cy)
                || Number(row[1]) is not { } times || times < 1 || Number(row[2]) is not { } age || age < 0) continue;
            memories.Add((cx, cy, (int)Math.Min(times, 1000), age));
        }
        Interiors.ImportNeighbours(player, memories, context);
        Progress.ImportPlaces(player, game.Progress.Districts, game.Progress.Landmarks, context);
    }

    // the colour of the paint shop; a colour the shop never sold is the factory colour of that vehicle
    private void ImportPaint(PlayerId player, ImportedGame game)
    {
        foreach (var v in game.Property.Vehicles)
        {
            if (Economy.Garage.Find(player, v.Model) is not { Paint: 0 } own || v.Color.Length != 7
                || !int.TryParse(v.Color.AsSpan(1), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var colour)) continue;
            var shop = Array.FindIndex(TrafficLooks.ShopPaints, p => p.Colour == colour);
            if (shop < 0) continue;
            own.Paint = TrafficLooks.ShopPaint(TrafficLooks.ShopPaints[shop].Id);
            if (v.Position is not { } at) continue;
            foreach (var standing in Vehicles.Vehicles)
                if (standing.Spec.Id == v.Model && standing.Paint == 0 && Math.Abs(standing.X - at.X) < 1 && Math.Abs(standing.Y - at.Y) < 1)
                    standing.Paint = own.Paint;
        }
    }

    private void ImportHomes(PlayerId player, JsonObject save, SimContext context)
    {
        var market = save["woningmarkt"];
        var today = context.Clock?.Nights ?? context.Tick / EconomyMath.DayTicks;
        var main = Word(At(market, "woon"));
        foreach (var (field, rented, price) in new[] { ("koop", false, "prijs"), ("huur", true, "perDag") })
            foreach (var (key, node) in At(market, field) as JsonObject ?? [])
                // rent counts from today: nothing is charged for the days of the old calendar
                Housing.Import(player, key,
                    new HomeContract(rented, (long)Math.Clamp(Number(At(node, price)) ?? 0, 0, 1e9), today, Number(At(node, "x")) ?? 0, Number(At(node, "y")) ?? 0),
                    key == main);
        if (Word(At(save["thuisstand"], "active")) is { } home) Economy.Home.ImportActive(player, home);
    }

    private void ImportDifficulty(PlayerId player, JsonObject save, SimContext context)
    {
        Difficulty? level = Word(At(save["moeilijkheid"], "level")) switch
        {
            "ontspannen" => Difficulty.Ontspannen, "standaard" => Difficulty.Standaard, "uitdagend" => Difficulty.Uitdagend, _ => null,
        };
        var custom = (At(save["moeilijkheid"], "custom") as JsonObject ?? [])
            .Select(p => (p.Key, Word(p.Value) ?? Number(p.Value)?.ToString(CultureInfo.InvariantCulture) ?? ""))
            .ToList();
        var flat = save["startwoning"];
        var picked = At(flat, "gekozen") is JsonValue chosen && chosen.TryGetValue(out bool yes) && yes ? Word(At(flat, "id")) : null;
        Profile.Import(player, level, custom, picked, context);
    }

    private static string? Word(JsonNode? node) => node is JsonValue v && v.TryGetValue(out string? s) ? s : null;

    private static int Whole(JsonNode? node) => (int)Math.Clamp(Number(node) ?? 0, 0, 1_000_000);
}
