using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Interiors;

public sealed partial class InteriorSystem
{
    /// <summary>
    /// The memory of the neighbourhoods in an old game (inbraakburen.js): [cell "x,y", count, seconds ago, homes].
    /// Only fills an empty memory.
    /// </summary>
    public void ImportNeighbours(PlayerId player, JsonArray old, double now)
    {
        var rules = _rules.Data.Neighbours;
        if (!_visitors.TryGetValue(player.Value, out var v)) _visitors[player.Value] = v = new Visitor { Id = player.Value };
        if (v.Neighbours.Count > 0) return;
        foreach (var row in old.OfType<JsonArray>())
        {
            if (v.Neighbours.Count >= rules.Max || row.Count < 4 || row[0] is not JsonValue k || !k.TryGetValue(out string? key)
                || key.Split(',') is not [var sx, var sy] || !int.TryParse(sx, out var x) || !int.TryParse(sy, out var y)) continue;
            var (count, age) = (row[1].Int(), row[2].Num());
            if (count <= 0 || age < 0 || age > rules.Memory) continue;
            var homes = (row[3] as JsonArray ?? []).Select(h => (long)h.Num()).ToList();
            v.Neighbours.Add((x, y, count, now - age, homes));
        }
    }

    public JsonNode Save()
    {
        var homes = new JsonArray();
        foreach (var h in _homes.Values.OrderBy(h => h.Building).ThenBy(h => h.Flat))
        {
            var r = h.Resident;
            homes.Add(new JsonObject
            {
                ["id"] = h.Building, ["flat"] = h.Flat, ["open"] = h.Open, ["loud"] = h.Loud, ["seen"] = h.Seen, ["kicks"] = h.Kicks, ["tossed"] = h.Tossed, ["taken"] = h.Taken,
                ["state"] = (int)r.State, ["sleep"] = r.Sleep, ["seeing"] = r.Seeing, ["call"] = r.CallLeft, ["alert"] = r.Alert,
                ["distracted"] = r.Distracted, ["reportIn"] = h.ReportIn, ["reportAbout"] = h.ReportAbout, ["appeased"] = new JsonArray(h.Appeased.Select(a => (JsonNode)a).ToArray()),
            });
        }
        var players = new JsonArray();
        foreach (var v in _visitors.Values.OrderBy(v => v.Id))
        {
            var wary = new JsonArray(v.Wary.Select(w => (JsonNode)new JsonArray(w.Key, w.Value)).ToArray());
            var neighbours = new JsonArray(v.Neighbours.Select(n => (JsonNode)new JsonArray(n.X, n.Y, n.Count, n.At,
                new JsonArray(n.Homes.Select(x => (JsonNode)x).ToArray()))).ToArray());
            players.Add(new JsonObject
            {
                ["id"] = v.Id, ["inside"] = v.Inside, ["flat"] = v.Flat, ["level"] = v.Level, ["burgledFlat"] = v.BurgledFlat, ["sneaking"] = v.Sneaking, ["brokenPick"] = v.BrokenPick,
                ["bag"] = new JsonArray(v.Bag.Select(b => (JsonNode)b).ToArray()),
                ["partners"] = new JsonArray(v.Partners.Order().Select(x => (JsonNode)x).ToArray()),
                ["lookouts"] = new JsonArray(v.Lookouts.Order().Select(x => (JsonNode)x).ToArray()), ["doorX"] = v.BagDoor.X, ["doorY"] = v.BagDoor.Y,
                ["day"] = v.QuotaDay, ["count"] = v.QuotaCount, ["takenValue"] = v.TakenValue, ["wished"] = v.Wished, ["wishDay"] = v.WishDay,
                ["burgled"] = v.Burgled, ["burgledAt"] = v.BurgledAt, ["wary"] = wary, ["neighbours"] = neighbours,
            });
        }
        return new JsonObject { ["homes"] = homes, ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        _homes.Clear();
        _visitors.Clear();
        foreach (var h in data["homes"].Items())
        {
            var id = h["id"].Long();
            var flat = h["flat"] is null ? 0 : h["flat"].Int();
            // a building that no longer plans (other world build) is forgotten
            if (_surroundings.Plan(id) is not { } plan) continue;
            if (flat != 0)
            {
                if (FlatPlans.Of(plan, flat) is not { } apartment) continue;
                plan = apartment;
            }
            var home = NewHome(plan, new Resident
            {
                State = (ResidentState)h["state"].Int(), Sleep = h["sleep"].Num(),
                Seeing = h["seeing"].Num(), CallLeft = h["call"].Num(),
                Alert = h["alert"].Num(), Distracted = h["distracted"].Num(),
            }, flat);
            home.Open = h["open"].Flag();
            home.Loud = h["loud"].Flag();
            home.Seen = h["seen"].Flag();
            home.Kicks = h["kicks"].Int();
            home.Tossed = h["tossed"] is not null && h["tossed"].Flag();
            home.Taken = h["taken"].Int();
            (home.ReportIn, home.ReportAbout) = (h["reportIn"]?.Num() ?? 0, h["reportAbout"]?.Int() ?? 0);
            home.Appeased = h["appeased"].Items().Select(a => a.Int()).ToList();
            _homes[(id, flat)] = home;
        }
        foreach (var p in data["players"].Items())
        {
            var v = new Visitor
            {
                Id = p["id"].Int(), Inside = p["inside"].Long(), Sneaking = p["sneaking"].Flag(),
                BrokenPick = p["brokenPick"].Long(), BagDoor = new WorldPos(p["doorX"].Num(), p["doorY"].Num()),
                QuotaDay = p["day"].Int(), QuotaCount = p["count"].Int(), TakenValue = p["takenValue"].Long(),
                Burgled = p["burgled"].Long(), BurgledAt = p["burgledAt"].Num(),
                Bag = p["bag"].Items().Select(b => b.Int()).ToList(),
                Partners = p["partners"].Items().Select(x => x.Int()).ToHashSet(),
                Lookouts = p["lookouts"].Items().Select(x => x.Int()).ToHashSet(),
                Flat = p["flat"] is null ? 0 : p["flat"].Int(), Level = p["level"] is null ? 0 : p["level"].Int(), BurgledFlat = p["burgledFlat"] is null ? 0 : p["burgledFlat"].Int(),
            };
            v.Wished = p["wished"] is not null && p["wished"].Flag();
            v.WishDay = p["wishDay"] is null ? 0 : p["wishDay"].Int();
            foreach (var w in p["wary"].Items()) v.Wary[w[0].Long()] = w[1].Num();
            foreach (var n in p["neighbours"].Items())
                v.Neighbours.Add((n[0].Int(), n[1].Int(), n[2].Int(), n[3].Num(),
                    n[4].Items().Select(x => x.Long()).ToList()));
            _visitors[v.Id] = v;
        }
    }
}
