using System.Text.Json;
using Gde.Core;
using Gde.Linked.Multiplayer;
using Gde.Net;

namespace Gde.Tests;

public static class CrewTests
{
    private static readonly PlayerId Owner = new(1), Mate = new(2), Other = new(3);

    private sealed class Till : IWallet
    {
        public readonly Dictionary<PlayerId, long> Got = [];
        public long Balance(PlayerId player) => Got.GetValueOrDefault(player);
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            Got[player] = Got.GetValueOrDefault(player) + amount;
            context.Publish(new MoneyChanged(player, amount, reason));
        }
    }

    private sealed class Harvest(Till till) : ISystem
    {
        public string Key => "test.harvest";
        public void Tick(SimContext context) { }
        public void Handle(ICommand command, SimContext context)
        {
            if (command is HarvestCommand harvest) till.Earn(harvest.Player, 200, new TextKey("economy.reason.farm"), context);
        }
    }

    private sealed record HarvestCommand(PlayerId Player) : ICommand;

    private static void Steps(Simulation sim, int count)
    {
        for (var i = 0; i < count; i++) sim.Step();
    }

    [Test]
    public static void ACrewSharesATeamBonusOnTopAndNobodyLoses()
    {
        var till = new Till();
        var sim = new Simulation();
        var crew = new CrewSystem(till);
        sim.Add(new VoteSystem());
        sim.Add(crew);
        sim.Add(new Harvest(till));
        sim.Join(Owner, "a");
        sim.Join(Mate, "b");
        sim.Join(Other, "c");
        sim.Enqueue(new StartParticipationCommand(Owner, "crew:erf"));
        Steps(sim, 2);
        // no answer is no: only the one who said yes takes part
        sim.Enqueue(new CastVoteCommand(Mate, 1, true));
        Steps(sim, (int)(VoteSystem.Seconds / Simulation.TickSeconds) + 3);
        Check.Equal("1,2", string.Join(",", crew.Members(Owner).Select(p => p.Value)));
        sim.Enqueue(new HarvestCommand(Owner));
        Steps(sim, 4);
        Check.Equal(215L, till.Balance(Owner));
        Check.Equal(15L, till.Balance(Mate));
        Check.Equal(0L, till.Balance(Other));
        sim.Enqueue(new LeaveCrewCommand(Mate));
        Steps(sim, 2);
        Check.Equal(0, crew.Members(Owner).Count);
    }

    [Test]
    public static void EveryCrewTextExists()
    {
        var path = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../text/multiplayer.nl.json"));
        using var doc = JsonDocument.Parse(File.ReadAllText(path));
        foreach (var kind in CrewSystem.Kinds)
        {
            foreach (var part in (string[])["kind", "ask", "started", "joined", "bonus"])
                Check.That(doc.RootElement.TryGetProperty($"multiplayer.crew.{part}.{kind}", out _), part + " " + kind);
            for (var role = 0; role < CrewSystem.MaxMembers; role++)
                Check.That(doc.RootElement.TryGetProperty($"multiplayer.crew.role.{kind}.{role}", out _), "role " + kind);
        }
    }
}

public static class WaitingRoomTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    [Test]
    public static void EveryStoryFigureBelongsToOnePlayer()
    {
        var sim = new Simulation();
        var lobby = new LobbySystem();
        var tessa = new Dictionary<PlayerId, bool>();
        lobby.Figure = (p, value) => tessa[p] = value;
        sim.Add(lobby);
        sim.Join(One, "a");
        sim.Join(Two, "b");
        lobby.Gather();
        sim.Enqueue(new ChooseFigureCommand(One, true));
        sim.Enqueue(new ChooseFigureCommand(Two, true));
        sim.Step();
        sim.Step();
        Check.That(lobby.FigureOf(One) == true && lobby.FigureOf(Two) is null && tessa.Count == 1, "Tessa is taken");
        var copy = new LobbySystem();
        copy.Load(System.Text.Json.Nodes.JsonNode.Parse(lobby.Save().ToJsonString())!);
        Check.Equal(true, copy.FigureOf(One) == true);
    }

    [Test]
    public static void TheConnectionTestSaysWhatFails()
    {
        var items = Gde.Net.Online.ConnectionCheck.Judge(new(0, 4, 2, 3));
        Check.Equal("good,bad,good", string.Join(",", items.Select(i => i.Text)));
        Check.Equal("bad", Gde.Net.Online.ConnectionCheck.Judge(new(0, 4, 0, 3))[0].Text);
    }
}
