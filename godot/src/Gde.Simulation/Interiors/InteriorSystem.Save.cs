using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Interiors;

public sealed partial class InteriorSystem
{
    public JsonNode Save()
    {
        var homes = new JsonArray();
        foreach (var h in _homes.Values.OrderBy(h => h.Building))
        {
            var r = h.Resident;
            homes.Add(new JsonObject
            {
                ["id"] = h.Building, ["open"] = h.Open, ["loud"] = h.Loud, ["seen"] = h.Seen, ["kicks"] = h.Kicks, ["taken"] = h.Taken,
                ["state"] = (int)r.State, ["sleep"] = r.Sleep, ["seeing"] = r.Seeing, ["call"] = r.CallLeft, ["alert"] = r.Alert,
                ["distracted"] = r.Distracted, ["appeased"] = new JsonArray(h.Appeased.Select(a => (JsonNode)a).ToArray()),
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
                ["id"] = v.Id, ["inside"] = v.Inside, ["sneaking"] = v.Sneaking, ["brokenPick"] = v.BrokenPick,
                ["bag"] = new JsonArray(v.Bag.Select(b => (JsonNode)b).ToArray()), ["doorX"] = v.BagDoor.X, ["doorY"] = v.BagDoor.Y,
                ["day"] = v.QuotaDay, ["count"] = v.QuotaCount, ["takenValue"] = v.TakenValue,
                ["burgled"] = v.Burgled, ["burgledAt"] = v.BurgledAt, ["wary"] = wary, ["neighbours"] = neighbours,
            });
        }
        return new JsonObject { ["homes"] = homes, ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        _homes.Clear();
        _visitors.Clear();
        foreach (var h in data["homes"]!.AsArray())
        {
            var id = h!["id"]!.GetValue<long>();
            // a building that no longer plans (other world build) is forgotten
            if (_surroundings.Plan(id) is not { } plan) continue;
            var home = NewHome(plan, new Resident
            {
                State = (ResidentState)h["state"]!.GetValue<int>(), Sleep = h["sleep"]!.GetValue<double>(),
                Seeing = h["seeing"]!.GetValue<double>(), CallLeft = h["call"]!.GetValue<double>(),
                Alert = h["alert"]!.GetValue<double>(), Distracted = h["distracted"]!.GetValue<double>(),
            });
            home.Open = h["open"]!.GetValue<bool>();
            home.Loud = h["loud"]!.GetValue<bool>();
            home.Seen = h["seen"]!.GetValue<bool>();
            home.Kicks = h["kicks"]!.GetValue<int>();
            home.Taken = h["taken"]!.GetValue<int>();
            home.Appeased = h["appeased"]!.AsArray().Select(a => a!.GetValue<int>()).ToList();
            _homes[id] = home;
        }
        foreach (var p in data["players"]!.AsArray())
        {
            var v = new Visitor
            {
                Id = p!["id"]!.GetValue<int>(), Inside = p["inside"]!.GetValue<long>(), Sneaking = p["sneaking"]!.GetValue<bool>(),
                BrokenPick = p["brokenPick"]!.GetValue<long>(), BagDoor = new WorldPos(p["doorX"]!.GetValue<double>(), p["doorY"]!.GetValue<double>()),
                QuotaDay = p["day"]!.GetValue<int>(), QuotaCount = p["count"]!.GetValue<int>(), TakenValue = p["takenValue"]!.GetValue<long>(),
                Burgled = p["burgled"]!.GetValue<long>(), BurgledAt = p["burgledAt"]!.GetValue<double>(),
                Bag = p["bag"]!.AsArray().Select(b => b!.GetValue<int>()).ToList(),
            };
            foreach (var w in p["wary"]!.AsArray()) v.Wary[w![0]!.GetValue<long>()] = w[1]!.GetValue<double>();
            foreach (var n in p["neighbours"]!.AsArray())
                v.Neighbours.Add((n![0]!.GetValue<int>(), n[1]!.GetValue<int>(), n[2]!.GetValue<int>(), n[3]!.GetValue<double>(),
                    n[4]!.AsArray().Select(x => x!.GetValue<long>()).ToList()));
            _visitors[v.Id] = v;
        }
    }
}
