using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;
using Gde.Linked;
using Gde.Saving;

namespace Gde.Tests;

/// <summary>save.postgame of the JavaScript game, on made-up saves.</summary>
public static class SavingPostgameTests
{
    private static readonly PlayerId One = new(1);

    private static GameSession Import(string postgame, string scope = "{}")
    {
        var session = SavingTakeoverTests.Open(Path.GetTempPath());
        session.Simulation.Join(One, "een");
        var data = new JsonObject { ["v"] = 11, ["arc"] = "nieuw", ["money"] = 5000, ["postgame"] = JsonNode.Parse(postgame) };
        var file = new JsonObject { ["kind"] = "GDE-save", ["v"] = 2, ["name"] = "proef", ["save"] = data, ["scope"] = JsonNode.Parse(scope) };
        session.Simulation.Enqueue(new ImportGameCommand(One, file.ToJsonString()));
        session.Simulation.Step();
        return session;
    }

    private static int Paid(GameSession session, string activity) =>
        session.Activities.Save()["paid"]!.AsArray().Where(p => p!["key"]!.GetValue<string>() == activity)
            .Select(p => p!["medal"]!.GetValue<int>()).SingleOrDefault();

    [Test]
    public static void PaidTiersComeAlong()
    {
        var session = Import("""{"v":1,"cleared":["koe","bruggen"],"betaald":{"koe":2,"bruggen":3,"fierljep":9,"fjord":1}}""");
        Check.Equal(2, Paid(session, "koe"));
        Check.Equal(3, Paid(session, "bruggenrace"));
        Check.Equal(3, Paid(session, "fierljep-duel"));
        Check.Equal(0, Paid(session, "skutsje"));
    }

    [Test]
    public static void WithoutPaidListTheClearedMedalsCount()
    {
        var scope = """{"achievements":"{\"v\":1,\"challenges\":{\"bruggen\":{\"best\":400,\"medal\":2,\"runs\":3},\"koe\":{\"best\":90,\"medal\":3,\"runs\":1}}}"}""";
        var session = Import("""{"v":1,"cleared":["bruggen"]}""", scope);
        Check.Equal(2, Paid(session, "bruggenrace"));
        // never cleared in this save: nothing was paid
        Check.Equal(0, Paid(session, "koe"));
        Check.Equal(400.0, session.Activities.Record(One, "bruggenrace")!.Best);
    }

    [Test]
    public static void OddShapesAreLeftOut()
    {
        foreach (var odd in new[] { "7", "\"x\"", "[1]", """{"v":2,"betaald":{"koe":3}}""", """{"v":1,"betaald":5,"cleared":"koe"}""" })
            Check.Equal(0, Paid(Import(odd), "koe"), odd);
    }

    [Test]
    public static void APaidTierIsNotPaidAgain()
    {
        var bed = new ActivityBed(data: ActivityBed.Data(json => json.Replace("\"Rules\": \"herd\"", "\"Rules\": \"outcome\"")));
        bed.System.ImportPaid(One, "koe", 2);
        // on another difficulty as well: the old game paid once per challenge
        bed.Play(One, "koe");
        bed.Outcome(One, "koe", 1, medal: 3);
        Check.Equal(500L, bed.Money.Balance(One));
        var saved = bed.System.Save();
        bed.System.Load(saved);
        Check.Equal(saved.ToJsonString(), bed.System.Save().ToJsonString());
    }
}
