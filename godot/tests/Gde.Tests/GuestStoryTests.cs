using Gde.Core;
using Gde.Wardrobe;
using Gde.Linked.Multiplayer;
using Gde.Net;
using Gde.Story;

namespace Gde.Tests;

/// <summary>
/// A guest plays the story. Everything the guest does here comes out of its own copy of the game, which holds only
/// what came over the session: what it cannot see there, it cannot play.
/// </summary>
public static class GuestStoryTests
{
    private sealed class Game
    {
        public readonly GuestActionTests.Table Table = new();
        public readonly StoryGuide Guide = new();
        public readonly StoryCast Cast = new();

        public PlayerId Guest => Table.Guest;
        public StoryContent Content => Table.Game.StoryContent;
        public StoryRun? Mission => Table.Mine.Story.MissionOf(Guest);
        public StoryRun? Activity => Table.Mine.Story.ActivityOf(Guest);
        public WorldPos At => Table.Game.Simulation.Find(Guest)!.Position;

        /// <summary>Puts the guest's own story at this step, as if everything before it was played.</summary>
        public StepDef Reach(string id)
        {
            foreach (var step in Content.Steps)
            {
                if (step.Id == id)
                {
                    if (id == HeistPlan.Mission) BuyBlack(Guest);
                    if (step.Optional) Table.Game.Story.Handle(new PickStoryStep(Guest, id), new SimContext(Table.Game.Simulation));
                    Table.Run(1.5);
                    return step;
                }
                Table.Game.Story.MarkDone(Guest, step.Id);
            }
            throw new Exception("no step " + id);
        }

        // the museum job asks for the incognito set (#1611)
        public void BuyBlack(PlayerId player)
        {
            var wardrobe = Table.Game.Wardrobe;
            foreach (var piece in wardrobe.Catalog.SetFor(wardrobe.HeroOf(player), "incognito")!.Pieces)
                wardrobe.On(new PieceGranted(player, piece), new SimContext(Table.Game.Simulation));
        }

        public void Send(ICommand command, double seconds = 0.3)
        {
            Table.Client.Submit(command);
            Table.Run(seconds);
        }

        public void Walk(double x, double y, double seconds = 0.3) => Send(new MoveCommand(Guest, new WorldPos(x, y), 0), seconds);

        public void Start(StepDef step)
        {
            Walk(step.Start!.X, step.Start.Y);
            Send(new StartMission(Guest, step.Id), 1);
            Check.That(Mission?.Step.Id == step.Id, $"{step.Id}: the guest sees no mission");
        }

        public bool Describe() =>
            Table.Mine.StoryWorld.Describe(Guest, Table.Mine.StoryWorld.Now(0), Guide, At);

        /// <summary>One move towards finishing the running stage, from the guest's own picture alone.</summary>
        public void Play(StoryRun run)
        {
            var stage = run.Current;
            var described = Describe();
            // wanted where the police may not follow: lie low well away until they give up, as a player would
            if (stage is { Kind: StageKind.Goto, NoFact: "wanted" } && Table.Game.Police.Status(Guest).Stars > 0)
            {
                Walk(stage.At!.X - 500, stage.At.Y, 1);
                return;
            }
            switch (stage.Kind)
            {
                case StageKind.Scene: Send(new SceneFinished(Guest, run.Playing[^1])); break;
                case StageKind.Choice: Send(new ChooseOption(Guest, 0)); break;
                case StageKind.Route: var point = stage.Points[run.Count]; Walk(point.X, point.Y); break;
                case StageKind.Signal when described && Guide.PressToAct && Guide.Spots.Count > 0:
                    Walk(Guide.Spots[0].X, Guide.Spots[0].Y, 0.1);
                    Press();
                    break;
                case StageKind.Signal when described && Guide.Spots.Count > 0: Walk(Guide.Spots[0].X, Guide.Spots[0].Y); break;
                case StageKind.Signal when described && Guide.Vehicle is { } id && Table.Game.Vehicles.Find(id) is { } vehicle:
                    Walk(vehicle.X, vehicle.Y);
                    Send(new Gde.Vehicles.EnterVehicle(Guest, id, 0), 1);
                    break;
                case StageKind.Goto when stage.Mode == StageMode.Boat && described && Guide.Vehicle is { } boat
                    && Table.Game.Vehicles.Find(boat) is { } hull:
                    if (hull.SeatOf(Guest) < 0)
                    {
                        Walk(hull.X, hull.Y);
                        Send(new Gde.Vehicles.EnterVehicle(Guest, boat, 0), 1);
                    }
                    // the test world has no water to steer on: the boat is put at the quay
                    else (hull.X, hull.Y) = (stage.At!.X, stage.At.Y);
                    Table.Run(1);
                    break;
                case StageKind.Hold when Table.Mine.StoryWorld.Heist?.PanelOf(Guest) is { Mine: true } panel:
                    // the night at the museum: the panel the guest sees, worked through the guest's own commands
                    Walk(stage.At!.X, stage.At.Y, 0.3);
                    if (panel.Game == HeistGame.Dial && panel.Dial != HeistSystem.DialTarget(panel.Done)) Send(new ChooseOption(Guest, 1));
                    else if (panel.Game == HeistGame.Dial) Send(Table.Mine.StoryWorld.PressFor(Guest), 0.5);
                    else if (Describe()) Press();
                    break;
                default:
                    Check.That(stage.At is not null, $"{run.Step.Id}:{run.Stage}: the guest is shown nothing to do");
                    Walk(stage.At!.X, stage.At.Y, 1);
                    break;
            }
        }

        /// <summary>Waits for the meter the guest sees to be in the zone, and presses.</summary>
        public void Press()
        {
            for (var i = 0; i < 600; i++)
            {
                if (!Describe() || !Guide.PressToAct) return;
                if (Guide.Meter is not { } meter || meter >= Guide.ZoneFrom && meter <= Guide.ZoneTo)
                {
                    Send(Table.Mine.StoryWorld.PressFor(Guest), 1);
                    return;
                }
                Table.Run(Simulation.TickSeconds);
            }
            throw new Exception("the meter never reached the zone");
        }
    }

    [Test]
    public static void GuestPressesOnTheBeatOfTheirOwnMeter()
    {
        var game = new Game();
        game.Reach("h3x-padel");
        var spot = game.Table.Mine.StoryWorld;
        Check.That(game.Activity?.Step.Id == "h3x-padel", $"the guest sees {game.Activity?.Step.Id}");
        Check.That(game.Describe() && game.Guide.PressToAct && game.Guide.Meter is not null, "no spot or meter for the guest");
        spot.Cast(game.Guest, game.Content, game.Cast);
        Check.That(game.Cast.Props.Count > 0, "the guest sees no net");
        for (var i = 0; i < 40 && !game.Table.Mine.Story.IsDone(game.Guest, "h3x-padel"); i++)
        {
            game.Walk(game.Guide.Spots[0].X, game.Guide.Spots[0].Y, 0.1);
            game.Press();
        }
        game.Table.Run(1.5);
        Check.That(game.Table.Game.Story.IsDone(game.Guest, "h3x-padel"), $"not finished: {game.Activity?.Stage} {game.Activity?.Count}");
        Check.That(!game.Table.Game.Story.IsDone(new PlayerId(1), "h3x-padel"), "the host got the step too");
    }

    [Test]
    public static void ARunningActivityComesAlongWhenTheGuestTakesOver()
    {
        var game = new Game();
        game.Reach("h1-vismarkt");
        for (var i = 0; i < 40 && game.Activity is { Stage: 0 } run; i++) game.Play(run);
        Check.That(game.Activity?.Stage == 1, $"the guest is at {game.Activity?.Step.Id}:{game.Activity?.Stage}");
        var table = game.Table;
        Check.That(table.Host.BeginHandover(game.Guest), "handover refused");
        for (var i = 0; i < 100 && table.Client.Offer is null; i++) table.Run(0.1);
        Check.That(table.Client.Offer is not null, "no offer");
        table.Mirror!.HandOver(table.Client.Offer!, Replication.Create(table.Mine), new HostOptions(new HandshakeInfo("test")), game.Guest);
        var now = table.Mine.Story.ActivityOf(game.Guest);
        Check.That(now is { Step.Id: "h1-vismarkt", Stage: 1 }, $"after the takeover: {now?.Step.Id ?? "nothing"}:{now?.Stage}");
    }

    [Test]
    public static void GuestSeesWhatIsChased()
    {
        var game = new Game();
        var step = game.Reach("M07");
        game.Start(step);
        for (var i = 0; i < 100 && game.Mission is { Stage: < 2 } run; i++) game.Play(run);
        Check.That(game.Mission?.Stage == 2, $"at stage {game.Mission?.Stage}");
        Check.That(game.Describe() && game.Guide.Target is not null, "no target");
        var first = game.Guide.Target!.Value;
        var vehicle = game.Guide.Vehicle;
        // out of the car it came for, to be put near the chase
        game.Send(new Gde.Vehicles.ExitVehicle(game.Guest), 1);
        for (var i = 0; i < 30 && game.Guide.Target is { } at && at.DistanceTo(first) <= 3; i++)
        {
            game.Walk(at.X + 20, at.Y, 0.5);
            game.Describe();
        }
        game.Describe();
        Check.That(game.Guide.Target is { } now && now.DistanceTo(first) > 3, "the target stands still for the guest");
        game.Table.Mine.StoryWorld.Cast(game.Guest, game.Content, game.Cast);
        Check.That(game.Cast.Mounts.Count == 1, "the chased vehicle is not drawn for the guest");
        Check.That(vehicle is null || game.Table.Game.Vehicles.Find(vehicle.Value) is not null, "a mission vehicle the host does not have");
    }

    [Test]
    public static void GuestIsSeenAtTheMuseumAndSentBack()
    {
        var game = new Game();
        var step = game.Reach("M06");
        game.Table.Game.Clock.StageHour(23);
        game.Start(step);
        for (var i = 0; i < 200 && game.Mission is { Stage: < HeistPlan.Outside } run; i++) game.Play(run);
        Check.That(game.Mission?.Stage == HeistPlan.Outside, $"at stage {game.Mission?.Stage}");
        var watchers = new HeistWatcher[HeistPlan.MaxWatchers];
        var heist = game.Table.Mine.StoryWorld.Heist!;
        var meter = 0.0;
        for (var i = 0; i < 90 && !game.Table.Heard<StoryCarried>(e => e.Player == game.Guest); i++)
        {
            var seconds = game.Table.Mine.StoryWorld.Now(0) * Simulation.TickSeconds;
            HeistPlan.Watchers(HeistPlan.Outside, seconds, heist.DistractedAt(game.Guest), watchers);
            var w = watchers[0];
            game.Walk(w.X + Math.Cos(w.Angle) * 3, w.Y + Math.Sin(w.Angle) * 3, 0.1);
            meter = Math.Max(meter, heist.Meter(game.Guest));
        }
        Check.That(meter > 0.3, $"the guest sees no meter fill: {meter:0.00}");
        Check.That(game.Table.Heard<StoryCarried>(e => e.Player == game.Guest), "the guard never caught the guest");
    }

    [Test]
    public static void GuestPlaysTheMuseumJobToTheEnd()
    {
        var game = new Game();
        var step = game.Reach("M06");
        game.Table.Game.Clock.StageHour(23);
        var money = game.Table.Game.Economy.Wallet.Balance(game.Guest);
        game.Start(step);
        var lasers = false;
        var seen = -1;
        for (var i = 0; i < 1500 && game.Mission is { } run; i++)
        {
            seen = run.Stage;
            lasers |= run.Stage == HeistPlan.Lasers && game.Describe() && game.Guide.Spots.Count > 0;
            game.Play(run);
        }
        game.Table.Run(2);
        Check.That(game.Table.Game.Story.IsDone(game.Guest, "M06"), $"stuck at stage {seen}");
        Check.That(lasers, "no spot behind the lasers");
        Check.That(game.Table.Mine.Story.IsDone(game.Guest, "M06") && game.Mission is null, "the guest does not see the end");
        Check.That(game.Table.Game.Economy.Wallet.Balance(game.Guest) > money, "the guest was not paid");
    }

    [Test]
    public static void GuestJoinsTheMissionOfSomebodyElse()
    {
        var game = new Game();
        var host = new PlayerId(1);
        var step = game.Reach("M06");
        game.BuyBlack(host);
        game.Table.Game.Story.MarkDone(host, "h1x-flat");
        foreach (var earlier in game.Content.Steps)
        {
            if (earlier.Id == "M06") break;
            game.Table.Game.Story.MarkDone(host, earlier.Id);
        }
        game.Table.Game.Clock.StageHour(23);
        game.Table.Game.Simulation.Find(host)!.Position = new WorldPos(step.Start!.X, step.Start.Y);
        game.Table.Host.Submit(new StartMission(host, "M06"));
        game.Table.Run(1);
        var invited = game.Table.Last<MissionInvited>(e => e.Player == game.Guest);
        Check.That(invited is not null, "no invitation");
        game.Send(new JoinMission(game.Guest, invited!.Mission, true), 1);
        Check.That(game.Mission?.Members.Count == 2 && game.Mission.Id == invited.Mission, "the guest does not see who plays");
        game.Table.Host.Submit(new LeaveMission(host));
        game.Table.Run(1);
        Check.That(game.Mission?.Members.Count == 1, "the guest still counts somebody who left");
        game.Send(new LeaveMission(game.Guest), 1);
        Check.That(game.Mission is null, "the mission stays on the guest's screen");
    }

    [Test]
    public static void GuestMaySkipOnlyWhenTheHostSaysSo()
    {
        var game = new Game();
        var step = game.Reach("M07");
        Check.That(!game.Table.Mine.Story.CanSkip(game.Guest), "nothing failed yet");
        game.Start(step);
        game.Send(new SceneFinished(game.Guest, game.Mission!.Playing[^1]), 1);
        game.Table.Game.Simulation.Publish(new StorySignal(game.Guest, "vehicle:wrecked"));
        game.Table.Run(1);
        Check.That(game.Mission is null, "failed");
        Check.That(game.Table.Mine.Story.CanSkip(game.Guest), "the guest is not told it may skip");
    }
}
