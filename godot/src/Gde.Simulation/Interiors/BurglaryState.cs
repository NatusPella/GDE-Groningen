using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Interiors;

/// <summary>Shared world state of a home that was touched: the same for every player.</summary>
internal sealed class HomeState
{
    public Home Home;
    public bool Open, Down;
    public int Taken; // bit per loot spot
}

/// <summary>What one player did at one home.</summary>
internal sealed class Visit
{
    public HomeState State = null!;
    public Resident Resident;
    public Lockpick Pick;
    public int Kicks, TakenValue, Rang;
    public double KickAt = -9, OpenedAt = -1e9, Noise;
    public WorldPos OpenedFrom;
    public bool Loud, Seen, PickBroken, ToldDown, Looked, AskedIn;
}

internal sealed class Neighbourhood
{
    public int X, Y, Times;
    public double At;
    public List<uint> Homes = [];
}

internal sealed class BagItem
{
    public int Value;
    public bool Clean;
}

/// <summary>Everything about one player: nothing here is shared.</summary>
internal sealed class Burglar(PlayerId player)
{
    public readonly PlayerId Player = player;
    public readonly List<Visit> Visits = [];
    public readonly List<BagItem> Bag = [];
    public readonly Dictionary<uint, double> WaryUntil = [];
    public readonly List<Neighbourhood> Neighbourhoods = [];
    public Visit? Inside;
    public WorldPos BagDoor, Previous;
    public bool Sneaking, Observed;
    public int LootDay, LootToday;
    public double LookoutAt = -99;

    public Visit? At(uint seed)
    {
        for (var i = 0; i < Visits.Count; i++)
            if (Visits[i].State.Home.Seed == seed) return Visits[i];
        return null;
    }

    public JsonObject Save()
    {
        var visits = new JsonArray();
        foreach (var v in Visits)
        {
            var r = v.Resident;
            visits.Add(new JsonObject
            {
                ["seed"] = v.State.Home.Seed, ["phase"] = (int)r.Phase, ["sleeper"] = r.Sleeper, ["sleep"] = r.Sleep,
                ["noticed"] = r.Noticed, ["callLeft"] = r.CallLeft, ["alert"] = r.Alert, ["distracted"] = r.Distracted,
                ["kicks"] = v.Kicks, ["taken"] = v.TakenValue, ["rang"] = v.Rang, ["kickAt"] = v.KickAt, ["openedAt"] = v.OpenedAt,
                ["fromX"] = v.OpenedFrom.X, ["fromY"] = v.OpenedFrom.Y, ["loud"] = v.Loud, ["seen"] = v.Seen,
                ["pickBroken"] = v.PickBroken, ["toldDown"] = v.ToldDown, ["looked"] = v.Looked, ["askedIn"] = v.AskedIn,
            });
        }
        var bag = new JsonArray();
        foreach (var item in Bag) bag.Add(new JsonObject { ["value"] = item.Value, ["clean"] = item.Clean });
        var wary = new JsonArray();
        foreach (var (seed, until) in WaryUntil) wary.Add(new JsonObject { ["seed"] = seed, ["until"] = until });
        var hoods = new JsonArray();
        foreach (var n in Neighbourhoods)
        {
            var homes = new JsonArray();
            foreach (var seed in n.Homes) homes.Add(seed);
            hoods.Add(new JsonObject { ["x"] = n.X, ["y"] = n.Y, ["n"] = n.Times, ["at"] = n.At, ["homes"] = homes });
        }
        var data = new JsonObject
        {
            ["player"] = Player.Value, ["visits"] = visits, ["bag"] = bag, ["wary"] = wary, ["neighbourhoods"] = hoods,
            ["bagX"] = BagDoor.X, ["bagY"] = BagDoor.Y, ["sneaking"] = Sneaking, ["lootDay"] = LootDay, ["lootToday"] = LootToday,
            ["lookoutAt"] = LookoutAt,
        };
        if (Inside is not null) data["inside"] = Inside.State.Home.Seed;
        return data;
    }

    public static Burglar Load(JsonNode data, Func<uint, HomeState?> homes)
    {
        var b = new Burglar(new PlayerId(data["player"]!.GetValue<int>()));
        foreach (var node in data["visits"]!.AsArray())
        {
            var v = node!;
            if (homes(v["seed"]!.GetValue<uint>()) is not { } state) continue;
            double Number(string name) => v[name]!.GetValue<double>();
            bool Flag(string name) => v[name]!.GetValue<bool>();
            b.Visits.Add(new Visit
            {
                State = state,
                Resident = new Resident
                {
                    Phase = (ResidentPhase)v["phase"]!.GetValue<int>(), Sleeper = Flag("sleeper"), Sleep = Number("sleep"),
                    Noticed = Number("noticed"), CallLeft = Number("callLeft"), Alert = Number("alert"), Distracted = Number("distracted"),
                },
                Kicks = v["kicks"]!.GetValue<int>(), TakenValue = v["taken"]!.GetValue<int>(), Rang = v["rang"]!.GetValue<int>(),
                KickAt = Number("kickAt"), OpenedAt = Number("openedAt"), OpenedFrom = new WorldPos(Number("fromX"), Number("fromY")),
                Loud = Flag("loud"), Seen = Flag("seen"), PickBroken = Flag("pickBroken"), ToldDown = Flag("toldDown"),
                Looked = Flag("looked"), AskedIn = Flag("askedIn"),
            });
        }
        foreach (var i in data["bag"]!.AsArray()) b.Bag.Add(new BagItem { Value = i!["value"]!.GetValue<int>(), Clean = i["clean"]!.GetValue<bool>() });
        foreach (var w in data["wary"]!.AsArray()) b.WaryUntil[w!["seed"]!.GetValue<uint>()] = w["until"]!.GetValue<double>();
        foreach (var n in data["neighbourhoods"]!.AsArray())
        {
            var hood = new Neighbourhood { X = n!["x"]!.GetValue<int>(), Y = n["y"]!.GetValue<int>(), Times = n["n"]!.GetValue<int>(), At = n["at"]!.GetValue<double>() };
            foreach (var seed in n["homes"]!.AsArray()) hood.Homes.Add(seed!.GetValue<uint>());
            b.Neighbourhoods.Add(hood);
        }
        b.BagDoor = new WorldPos(data["bagX"]!.GetValue<double>(), data["bagY"]!.GetValue<double>());
        b.Sneaking = data["sneaking"]!.GetValue<bool>();
        (b.LootDay, b.LootToday) = (data["lootDay"]!.GetValue<int>(), data["lootToday"]!.GetValue<int>());
        b.LookoutAt = data["lookoutAt"]!.GetValue<double>();
        if (data["inside"] is { } inside) b.Inside = b.At(inside.GetValue<uint>());
        return b;
    }
}
