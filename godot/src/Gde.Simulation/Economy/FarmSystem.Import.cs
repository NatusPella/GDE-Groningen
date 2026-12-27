using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

public sealed partial class FarmSystem
{
    /// <summary>
    /// The farm of the JavaScript game (game/js/boerderij.js): machines, shed, fields, tired soil and running contracts.
    /// Only fills what is still empty here, so nothing done since is undone. Times count from now.
    /// </summary>
    public void Import(PlayerId player, JsonObject old, long tick)
    {
        var farm = Get(player);
        var hours = Number(old["uren"]);
        long At(double oldHours) => tick + EconomyMath.Round((oldHours - hours) * EconomyMath.HourTicks);

        foreach (var (id, owned) in old["machines"] as JsonObject ?? [])
            if (Word(owned) == "eigen" && _def.Machines.Any(m => m.Id == id)) farm.Machines.Add(id);

        if (old["schuur"] is JsonObject shed && farm.ShedKg <= 0 && Crop(Word(shed["gewas"])) is { } stored && Number(shed["kg"]) > 0)
            (farm.ShedCrop, farm.ShedKg) = (stored.Id, EconomyMath.Round(Math.Min(Number(shed["kg"]), 1e6)));

        var log = old["bodemlog"] as JsonObject;
        var fields = (old["velden"] as JsonObject ?? []).Select(f => (Id: f.Key, Node: f.Value as JsonObject))
            .Append((Id: Word(old["veldVan"]) ?? _def.StartField.Id, Node: old["veld"] as JsonObject));
        foreach (var id in fields.Select(f => f.Id).Concat((log ?? []).Select(l => l.Key)).Distinct().ToArray())
        {
            if (farm.Fields.ContainsKey(id)) continue;
            var field = new Field();
            if (fields.FirstOrDefault(f => f.Id == id).Node is { } n)
            {
                var phase = Word(n["fase"]);
                var crop = Crop(Word(n["gewas"]))?.Id;
                if (phase == "gezaaid" && crop is not null)
                    (field.Crop, field.SownTick, field.Ploughed) = (crop, At(Number(n["gezaaidOp"])), true);
                else field.Ploughed = phase == "geploegd";
                field.Ground = Share(n["bodem"]);
                field.Sowing = Share(n["zaai"]);
                field.Manure = Share(n["mest"]);
                field.Cultivated = Share(n["cult"]);
                field.Sprayed = Share(n["spuit"]);
            }
            if (log?[id] is JsonObject soil)
            {
                field.Exhaustion = Math.Clamp(Number(soil["u"]), 0, _def.ExhaustionMax);
                var history = (soil["h"] as JsonArray ?? []).Select(Word).OfType<string>().ToList();
                if (history.Count == 0 && Word(soil["g"]) is { } last) history.Add(last);
                field.History.AddRange(history.TakeLast(2));
            }
            farm.Fields[id] = field;
        }

        foreach (var c in (old["contracten"]?["actief"] as JsonArray ?? []).OfType<JsonObject>())
        {
            if (farm.Contracts.Count >= FarmContracts.MaxActive) break;
            if (Word(c["id"]) is not { } id || Crop(Word(c["gewas"])) is not { } crop || farm.Contracts.Exists(x => x.Id == id)) continue;
            farm.Contracts.Add(new FarmContract(id, crop.Id, EconomyMath.Round(Math.Clamp(Number(c["kg"]), 0, 1e6)),
                EconomyMath.Round(Math.Clamp(Number(c["geleverd"]), 0, 1e6)),
                EconomyMath.Round(Math.Clamp(Number(c["bonus"]), 0, 1e6)), At(Number(c["deadline"]))));
        }
    }

    private static double Number(JsonNode? node) => node is JsonValue v && v.TryGetValue(out double x) && double.IsFinite(x) ? x : 0;
    private static double Share(JsonNode? node) => Math.Clamp(Number(node), 0, 1);
    private static string? Word(JsonNode? node) => node is JsonValue v && v.TryGetValue(out string? s) ? s : null;
}
