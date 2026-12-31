using System.Text.Json.Nodes;
using Gde.Story;
using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Linked.Multiplayer;

namespace Gde.Tests;

/// <summary>What a guest takes along arrives in the guest's seat and nowhere else.</summary>
public static class CarriedTests
{
    private static GameSession Open() =>
        new(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());

    [Test]
    public static void Carried_FillsOnlyTheGuestsSeat()
    {
        var own = Open();
        var me = new PlayerId(1);
        own.Simulation.Join(me, "Eigen");
        own.Economy.Wallet.Earn(me, 1234, new TextKey("t"), new SimContext(own.Simulation));
        var host = Open();
        var first = new PlayerId(1);
        var guest = new PlayerId(2);
        host.Simulation.Join(first, "Een");
        host.Simulation.Join(guest, "Twee");
        var before = host.Economy.Wallet.Balance(first);
        Carried.Unpack(Carried.Pack(own.Simulation.Save(), me), guest, host.PersonalSystems);
        Check.That(host.Economy.Wallet.Balance(guest) == own.Economy.Wallet.Balance(me), "the guest did not bring the wallet");
        Check.That(host.Economy.Wallet.Balance(first) == before, "somebody else's wallet changed");
        Carried.Unpack([1, 2, 3], guest, host.PersonalSystems);
        Check.That(host.Economy.Wallet.Balance(guest) == own.Economy.Wallet.Balance(me), "rubbish changed the seat");
    }
}

internal static class CarriedSessionTests
{
    [Test]
    public static void Carried_AGuestBringsTheOwnProgressOnce()
    {
        var own = new GameSession(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());
        var self = new PlayerId(1);
        own.Simulation.Join(self, "Eigen");
        own.Economy.Wallet.Earn(self, 1234, new TextKey("t"), new SimContext(own.Simulation));
        own.Simulation.Step();
        var table = new GuestActionTests.Table();
        var game = table.Game;
        var rules = new HostRules(game) { Hosting = true, Local = new PlayerId(1) };
        game.Simulation.Add(rules);
        // the seat as LanGame sees it: new, and a mission of the host under way
        var guest = new PlayerId(9);
        game.Simulation.Join(guest, "Gast");
        // the own game is past the opening: it does not start again here
        own.Story.MarkDone(self, "M00");
        foreach (var step in game.StoryContent.Steps.TakeWhile(s => s.Id != "M01")) game.Story.MarkDone(new PlayerId(1), step.Id);
        var start = game.StoryContent.Steps.First(s => s.Id == "M01").Start!;
        game.Simulation.Find(new PlayerId(1))!.Position = new WorldPos(start.X, start.Y);
        game.Simulation.Enqueue(new StartMission(new PlayerId(1), "M01"));
        table.Run(1);
        var mission = game.Story.MissionOf(new PlayerId(1));
        Check.That(mission is not null, "no mission to keep running");
        var pack = Carried.Pack(own.Simulation.Save(), self);
        var hosts = game.Economy.Wallet.Balance(new PlayerId(1));
        game.Simulation.Enqueue(new BringOwnCommand(guest, pack));
        table.Run(0.2);
        Check.That(game.Economy.Wallet.Balance(guest) == own.Economy.Wallet.Balance(self), "the guest did not bring the wallet");
        Check.That(game.Economy.Wallet.Balance(new PlayerId(1)) == hosts, "the wallet of the host changed");
        Check.That(ReferenceEquals(game.Story.MissionOf(new PlayerId(1)), mission), "the mission of the host was touched");
        Check.That(game.Story.IsDone(guest, "M00") && game.Story.ActivityOf(guest)?.Step.Id != "M00", "the guest starts the opening again");
        Check.That(rules.Save() is { } saved && saved.ToJsonString().Contains('9'), "the guest cannot tell it arrived");
        game.Economy.Wallet.Earn(guest, 10, new TextKey("t"), new SimContext(game.Simulation));
        var earned = game.Economy.Wallet.Balance(guest);
        game.Simulation.Enqueue(new BringOwnCommand(guest, pack));
        table.Run(0.2);
        Check.That(game.Economy.Wallet.Balance(guest) == earned, "a second pack overwrote what was earned here");
    }
}

internal static class CarriedProgressTests
{
    private static GameSession Open() =>
        new(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());

    // who knows the player, what was found on the streets and the medals of the flight school go both ways
    [Test]
    public static void Carried_PeopleFindsAndMedalsTravelBothWays()
    {
        var self = new PlayerId(1);
        var guest = new PlayerId(2);
        var own = Open();
        own.Simulation.Join(self, "Eigen");
        own.Acquaintances.Note(self, "bakker", 1);
        var save = own.Simulation.Save();
        save["systems"]!["regionlife"] = new JsonObject { ["found"] = new JsonObject { ["1"] = new JsonArray("a") } };
        save["systems"]!["craft.school"] = new JsonObject { ["medals"] = new JsonArray(new JsonObject { ["player"] = 1, ["lesson"] = "les", ["medal"] = 2 }), ["aircraft"] = new JsonArray() };
        var host = Open();
        host.Simulation.Join(self, "Een");
        host.Simulation.Join(guest, "Twee");
        host.Acquaintances.Note(self, "slager", 1);
        Carried.Unpack(Carried.Pack(save, self), guest, host.PersonalSystems);
        Check.Equal(1, host.Acquaintances.Met(guest, "bakker"));
        Check.Equal(1, host.Acquaintances.Met(self, "slager"));
        Check.Equal("a", string.Join(",", host.RegionLife.Found(guest)));
        Check.Equal(2, host.Craft.School.Medal(guest, "les"));

        var joined = host.Simulation.Save();
        host.Acquaintances.Note(guest, "bakker", 2);
        var left = host.Simulation.Save();
        left["systems"]!["regionlife"]!["found"]!["2"]!.AsArray().Add((JsonNode)"b");
        left["systems"]!["craft.school"]!["medals"]!.AsArray().Add((JsonNode)new JsonObject { ["player"] = 2, ["lesson"] = "verder", ["medal"] = 3 });
        var home = Open();
        home.Simulation.Load(GuestEarnings.Merge(save, joined, left, guest, self, 0));
        Check.Equal(2, home.Acquaintances.Met(self, "bakker"));
        Check.Equal("a,b", string.Join(",", home.RegionLife.Found(self).Order()));
        Check.Equal(2, home.Craft.School.Medal(self, "les"));
        Check.Equal(3, home.Craft.School.Medal(self, "verder"));
    }

    // what a resident asked for and the note that is still on its way belong to the player, on a visit too
    [Test]
    public static void Carried_RequestsAndNotesTravelBothWays()
    {
        var (self, guest) = (new PlayerId(1), new PlayerId(2));
        var own = Open();
        own.Simulation.Join(self, "Eigen");
        var save = own.Simulation.Save();
        save["systems"]!["acquaintances"] = JsonNode.Parse("""{"met":[[1,"resident:5",4,90]],"asked":[[1,5,0,90],[1,7,1,90]],"notes":[[1,8,90,2]]}""");
        var host = Open();
        host.Simulation.Join(self, "Een");
        host.Simulation.Join(guest, "Twee");
        Carried.Unpack(Carried.Pack(save, self), guest, host.PersonalSystems);
        Check.Equal(0, host.Acquaintances.Wish(guest, 5), "the request did not come along");
        Check.Equal(-1, host.Acquaintances.Wish(self, 5), "somebody else got it");

        // during the visit: one request fulfilled, a new one asked
        var joined = host.Simulation.Save();
        host.Acquaintances.Fulfil(guest, 5, "resident:5", 3);
        var asked = 0;
        for (var day = 1; asked < 60 && host.Acquaintances.Ask(guest, 9, day) < 0; day++) asked++;
        var wish = host.Acquaintances.Wish(guest, 9);
        var home = Open();
        home.Simulation.Load(GuestEarnings.Merge(save, joined, host.Simulation.Save(), guest, self, 0));
        Check.Equal(-1, home.Acquaintances.Wish(self, 5), "the fulfilled request is still open at home");
        Check.Equal(1, home.Acquaintances.Wish(self, 7));
        Check.Equal(wish, home.Acquaintances.Wish(self, 9), "the new request did not come home");
        var notes = home.Acquaintances.Save()["notes"]!.AsArray().Select(n => n!.ToJsonString()).Order();
        Check.Equal("[1,5,3,0] [1,8,90,2]", string.Join(" ", notes));
    }

    [Test]
    public static void Carried_AVisitBringsHomeNoMoreThanTheCeiling()
    {
        var (self, guest) = (new PlayerId(1), new PlayerId(2));
        static JsonObject State(long money) => new()
        {
            ["systems"] = new JsonObject { ["economy.wallet"] = new JsonObject { ["2"] = new JsonObject { ["money"] = money, ["stars"] = 0 } } },
        };
        var own = new JsonObject { ["systems"] = new JsonObject { ["economy.wallet"] = new JsonObject { ["1"] = new JsonObject { ["money"] = 100, ["stars"] = 0 } } } };
        var home = GuestEarnings.Merge(own, State(0), State(5000), guest, self, 0, maxGain: 1000);
        Check.Equal(1100L, home["systems"]!["economy.wallet"]!["1"]!["money"]!.GetValue<long>());
    }

    // a parked own car is a list of numbers: merging the visit threw on it, and with that the guest lost the way home
    [Test]
    public static void Carried_ACarParkedElsewhereComesHome()
    {
        var (guest, self) = (new PlayerId(2), new PlayerId(1));
        static JsonObject State(string player, double x) => new()
        {
            ["systems"] = new JsonObject { ["economy.garage"] = new JsonObject { [player] = new JsonObject
                { ["vehicles"] = new JsonObject { ["escapade"] = new JsonObject { ["parked"] = new JsonArray(x, 2.0, 0.5) } } } } },
        };
        var home = GuestEarnings.Merge(State("1", 1), State("2", 1), State("2", 40), guest, self, 0);
        Check.Equal("[40,2,0.5]", home["systems"]!["economy.garage"]!["1"]!["vehicles"]!["escapade"]!["parked"]!.ToJsonString());
    }
}

/// <summary>What a guest puts into the shared pot stays the guest's own money (decision of the owner).</summary>
internal static class CarriedShareTests
{
    private static readonly PlayerId Self = new(1), Guest = new(2);

    private static GameSession Open() =>
        new(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());

    private static void Do(GameSession game, ICommand command)
    {
        game.Simulation.Enqueue(command);
        game.Simulation.Step();
    }

    private static GameSession Host()
    {
        var host = Open();
        host.Simulation.Join(Self, "Een");
        host.Simulation.Join(Guest, "Twee");
        Do(host, new FoundPartnershipCommand(Self));
        return host;
    }

    // the guest joins: brings the own progress, joins the partnership and puts money in
    private static (GameSession Host, JsonObject Home) Visit(GameSession host, JsonObject own, long put)
    {
        Carried.Unpack(Carried.Pack(own, Self), Guest, host.PersonalSystems);
        var joined = host.Simulation.Save();
        if (host.Economy.Partnership.Members(Guest).Count == 0)
        {
            Do(host, new InvitePartnerCommand(Self, Guest));
            Do(host, new AnswerPartnershipCommand(Guest, true));
        }
        if (put != 0) Do(host, new PartnershipFundCommand(Guest, put));
        return (host, GuestEarnings.Merge(own, joined, host.Simulation.Save(), Guest, Self, host.Economy.Catalog.Rules.StartMoney));
    }

    private static (long Money, long Share) At(JsonObject save)
    {
        var game = Open();
        game.Simulation.Load(JsonNode.Parse(save.ToJsonString())!.AsObject());
        return (game.Economy.Wallet.Balance(Self), game.Economy.Partnership.Share(Self));
    }

    [Test]
    public static void Carried_TheShareOfThePotGoesHomeAndComesBack()
    {
        var own = Open();
        own.Simulation.Join(Self, "Eigen");
        own.Economy.Wallet.Earn(Self, 1000, new TextKey("t"), new SimContext(own.Simulation));
        var money = own.Economy.Wallet.Balance(Self);
        var save = own.Simulation.Save();

        var (host, home) = Visit(Host(), save, 300);
        Check.Equal(300L, host.Economy.Partnership.Fund(Self));
        Check.Equal((money - 300, 300L), At(home));

        // the same seat again, and another host after a change of host: the share comes along and is counted once
        var (again, second) = Visit(host, home, 0);
        Check.Equal(300L, again.Economy.Partnership.Fund(Self));
        Check.Equal((money - 300, 300L), At(second));
        var successor = Open();
        successor.Simulation.Load(JsonNode.Parse(host.Simulation.Save().ToJsonString())!.AsObject());
        Check.Equal(300L, successor.Economy.Partnership.Share(Guest));
        Check.Equal((money - 300, 300L), At(Visit(Host(), second, 0).Home));

        // taken out during a visit comes home too
        Check.Equal((money - 200, 200L), At(Visit(Host(), second, -100).Home));

        // taken out at home, without a partnership there: a seat of before does not keep it
        var alone = Open();
        alone.Simulation.Load(JsonNode.Parse(second.ToJsonString())!.AsObject());
        alone.Simulation.Join(Self, "Eigen");
        Do(alone, new PartnershipFundCommand(Self, long.MinValue));
        Check.Equal(money, alone.Economy.Wallet.Balance(Self));
        Check.Equal(0L, alone.Economy.Partnership.Share(Self));
        var (back, third) = Visit(again, alone.Simulation.Save(), 0);
        Check.Equal(0L, back.Economy.Partnership.Fund(Self));
        Check.Equal((money, 0L), At(third));
    }

    [Test]
    public static void Carried_ASaveFromBeforeKeepsItsShares()
    {
        var game = Open();
        var save = game.Simulation.Save();
        save["systems"]!["economy.partnership"] = JsonNode.Parse("""{"groups":[[[1,500],[2,70]]]}""");
        game.Simulation.Load(save);
        Check.Equal(500L, game.Economy.Partnership.Share(Self));
        Check.Equal(570L, game.Economy.Partnership.Fund(Guest));
    }
}

internal static class CarriedPaidOnceTests
{
    private static readonly PlayerId Self = new(1), Guest = new(2);

    private static GameSession Open() =>
        new(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());

    // what was paid, found and worked at home must not count as new in somebody else's game: it would be paid again
    [Test]
    public static void Carried_WhatWasPaidAndFoundAtHomeComesAlong()
    {
        var own = Open();
        own.Simulation.Join(Self, "Eigen");
        var save = own.Simulation.Save();
        var rows = new (string Section, string List, string Row)[]
        {
            ("activities", "records", """{"player":1,"key":"skatepark","best":900,"medal":2,"runs":4}"""),
            ("activities", "paid", """{"player":1,"key":"skatepark","medal":2}"""),
            ("activities", "quota", """{"player":1,"key":"skatepark","day":3}"""),
            ("activities", "found", """{"player":1,"items":["eierballen/a"]}"""),
            ("activities", "catches", """{"player":1,"items":["snoek"]}"""),
            ("sidejobs", "rounds", """{"player":1,"job":"taxi","rounds":12}"""),
            ("sidejobs", "shifts", """{"player":1,"job":"taxi","shifts":3}"""),
            ("rewards", "have", """{"player":1,"source":"eierballen","items":["a"]}"""),
            ("rewards", "earned", """{"player":1,"rewards":["een"]}"""),
            ("aviation", "pilots", """{"player":1,"records":{},"challenges":1,"duties":3,"exam":true}"""),
        };
        foreach (var (section, list, row) in rows)
            ((JsonArray)save["systems"]![section]![list]!).Add(JsonNode.Parse(row));

        var host = Open();
        host.Simulation.Join(Self, "Een");
        host.Simulation.Join(Guest, "Twee");
        host.SideJobs.Import(Self, "taxi", 5, 1);
        Carried.Unpack(Carried.Pack(save, Self), Guest, host.PersonalSystems);
        var there = host.Simulation.Save()["systems"]!;
        foreach (var (section, list, row) in rows)
        {
            var expected = JsonNode.Parse(row)!.AsObject();
            expected["player"] = Guest.Value;
            Check.That(((JsonArray)there[section]![list]!).Any(r => JsonNode.DeepEquals(r, expected)), $"{section}.{list} stayed at home");
        }
        Check.Equal(5, host.SideJobs.Rounds(Self, "taxi"), "somebody else's rounds changed");

        // nothing new was done: nothing new comes home
        var joined = host.Simulation.Save();
        var home = GuestEarnings.Merge(save, joined, joined, Guest, Self, 0);
        Check.That(JsonNode.DeepEquals(home["systems"]!["sidejobs"], save["systems"]!["sidejobs"]), "rounds doubled on the way home");
    }
}
