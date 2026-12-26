using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Sim = Gde.Core.Simulation;

namespace Gde.Tests;

internal sealed class SavingFolder : IDisposable
{
    public string Path { get; } = System.IO.Directory.CreateTempSubdirectory("gde-saving-").FullName;
    public void Dispose() => System.IO.Directory.Delete(Path, recursive: true);
}

internal sealed class SavingClock : TimeProvider
{
    private DateTimeOffset _now = new(2027, 6, 1, 12, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => _now = _now.AddSeconds(1);
}

internal sealed class SavingCounter : ISystem
{
    public int Value { get; set; }
    public string Key => "counter";
    public void Tick(SimContext context) { }
    public JsonNode? Save() => new JsonObject { ["value"] = Value };
    public void Load(JsonNode data) => Value = data["value"]!.GetValue<int>();
}

internal static class SavingSupport
{
    public static (Sim, SavingCounter) Game(int value)
    {
        var simulation = new Sim(seed: 7);
        var counter = new SavingCounter { Value = value };
        simulation.Add(counter);
        simulation.Join(new PlayerId(1), "een");
        simulation.Join(new PlayerId(2), "twee");
        simulation.Step();
        return (simulation, counter);
    }

    public static int Value(LoadResult result) => result.Document!.State["systems"]!["counter"]!["value"]!.GetValue<int>();

    /// <summary>An invented export in the shape of saveslots.js exportSlot.</summary>
    public static string Export(string saveExtra = "", string version = "11") => """
        {"kind":"GDE-save","v":2,"name":"Proefspel","exportedAt":"2027-06-01T10:00:00.000Z",
         "save":{"v":__VERSION__,"arc":"nieuw","savedAt":1800000000000,"speeltijd":3725,"money":4321,"moneyBackup":4000,
           "health":80,"armor":10,"weapon":"bat","ammo":{"fists":"inf","pistol":12},"eten":{"kroket":2},"character":"anita",
           "pos":{"x":1204.5,"y":-88},"stats":{"kills":1,"spent":250},
           "story":{"v":2,"done":["M00","M01"],"skipped":[],"flags":["met:henk"],"pick":"M02"},
           "missions":{"index":2,"completed":[0,1],"seen":[0,1,2]},"kalender":{"v":1,"dag":4},
           "shops":{"vehicles":[{"key":"trekker","color":"#00ff00","upgrades":["motor"],"x":10,"y":20,"angle":1.5,"health":60,"nieuwVeld":true},
                                {"key":"sloep","color":"#112233","upgrades":[],"garage":true}],
                    "ownedOutfits":["tammo:stadjer"],"stamps":3},
           "meubels":{"owned":["bank"]},"prestaties":{"eierballen":["e1"],"unlocked":["eerste"]},
           "duif":{"best":5}__EXTRA__},
         "scope":{"achievements":"{\"v\":1,\"unlocked\":{\"eerste\":1700000000000,\"tweede\":1},\"stats\":{\"km\":12.5},\"sets\":{\"eierballen\":[\"e2\"]},\"missions\":{\"0\":{\"best\":61.5,\"medal\":2,\"runs\":3}}}",
                  "bezit":"{\"v\":1,\"parcels\":{\"p1\":{\"k\":\"w\",\"ha\":2.5,\"t\":3,\"p\":9000}},\"buildings\":\"abc\",\"debt\":100}",
                  "visboek":"geen json","toekomst":"{\"a\":1}"}}
        """.Replace("__VERSION__", version).Replace("__EXTRA__", saveExtra);
}
