using Gde.Core;
using Gde.Net;
using Gde.Police;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Game.Multiplayer;

/// <summary>What crosses the network. Both sides build this the same way, in the same order.</summary>
public static class Replication
{
    /// <param name="local">The player on this machine while it hosts: nothing needs to be sent for them.</param>
    public static NetRegistry Create(GameSession session, Func<PlayerId?>? local = null)
    {
        var interest = new Interest(session, local);
        var registry = NetRegistry.CreateDefault(session.Simulation);
        Commands(registry);
        Events(registry);
        // everything else a player can do or must hear about
        JsonCodecs.Register(registry, HandWritten);
        registry.Section(new VehiclesSection(session));
        registry.Section(new TrafficSection(session));
        registry.Section(new WalkersSection(session, interest));
        registry.Section(new PoliceSection(session));
        registry.Section(new StatusSection(session));
        registry.Section(new PlaySection(session));
        registry.Section(new ExtraPeopleSection(session));
        registry.Section(new SpikesSection(session));
        registry.Section(new AirSection(session));
        registry.Section(new WindowsSection(session));
        registry.Section(new WorkSection(session));
        registry.Section(new TownSection(session));
        registry.Section(new StorySection(session));
        registry.Section(new LiveBusSection(session));
        registry.Section(new RealBusSection(session));
        registry.Section(new Activities.ActivitySection(session));
        registry.Section(new Activities.ActivityRunSection(session));
        registry.Section(new AnimalsSection(session, interest));
        registry.Section(new FarmersSection(session, interest));
        registry.Section(new EmergencySection(session, interest));
        registry.Section(new ScenesSection(session, interest));
        registry.Section(new DelaysSection(session, interest));
        registry.Section(new BoomsSection(session));
        registry.Section(new BreakableSection(session, interest));
        registry.Section(new BystanderSection(session, interest));
        registry.Section(new InteriorSection(session));
        registry.Section(new HomesSection(session));
        registry.Section(new HomeRoomSection(session));
        registry.Section(new CabinSection(session));
        return registry;
    }

    // the types with a codec of their own, here or in Gde.Net
    private static readonly HashSet<Type> HandWritten =
    [
        typeof(DriveCommand), typeof(EnterVehicle), typeof(ExitVehicle), typeof(SwapVehicle), typeof(SwitchSeat), typeof(StartMission), typeof(ChooseOption),
        typeof(StoryAct), typeof(PickStoryStep), typeof(SceneFinished), typeof(Gde.Breakables.StrikeBystander), typeof(Gde.Breakables.PlaceSolid), typeof(HurryStoryHold),
        typeof(PoliceNotice), typeof(VehicleRefused), typeof(VehicleNotice), typeof(VehicleAlarm), typeof(VehicleImpact), typeof(SceneCued), typeof(StoryMessage), typeof(StepCompleted),
        typeof(ProposeGroupVoteCommand), typeof(ProposeKickCommand), typeof(StartParticipationCommand), typeof(CastVoteCommand),
        typeof(VoteOpened), typeof(VoteResolved), typeof(PlayerVotedOut), typeof(ParticipationClosed), typeof(VoteRefused),
        typeof(ResumeWorldCommand), typeof(PlayerDropped), typeof(WorldHeld),
        typeof(PlayerJoined), typeof(PlayerLeft), typeof(CrimeCommitted), typeof(MoneyChanged), typeof(BringOwnCommand),
        typeof(LoadGameCommand), typeof(GroupGameLoaded),
    ];

    private static void Commands(NetRegistry registry)
    {
        registry.Command<BringOwnCommand>("game.own",
            static (w, c) => { w.I32(c.Pack.Length); w.Bytes(c.Pack); },
            static (ref PacketReader r, PlayerId p) =>
            {
                var length = r.I32();
                var rest = r.Rest();
                return length == rest.Length && length <= Carried.MaxBytes ? new BringOwnCommand(p, rest.ToArray()) : null;
            });
        registry.Command<LoadGameCommand>("game.load",
            static (w, c) => { w.I32(c.Vote); w.I32(c.Pack.Length); w.Bytes(c.Pack); },
            static (ref PacketReader r, PlayerId p) =>
            {
                var vote = r.I32();
                var length = r.I32();
                var rest = r.Rest();
                return length == rest.Length && length <= GroupLoad.MaxBytes ? new LoadGameCommand(p, vote, rest.ToArray()) : null;
            });
        registry.Command<DriveCommand>("game.drive",
            static (w, c) =>
            {
                w.F32((float)c.Throttle);
                w.F32((float)c.Steer);
                w.F32((float)c.Brake);
                w.F32((float)c.Pitch);
                w.F32((float)c.Yaw);
                w.Byte((byte)((c.Sprint ? 1 : 0) | (c.Assist ? 2 : 0) | (c.Horn ? 4 : 0) | (c.GearDown ? 8 : 0) | (c.Trick ? 16 : 0)));
                w.I32(c.Flaps);
                w.I32(c.Stamp);
            },
            static (ref PacketReader r, PlayerId p) =>
            {
                double throttle = Axis(r.F32()), steer = Axis(r.F32()), brake = Axis(r.F32()), pitch = Axis(r.F32()), yaw = Axis(r.F32());
                var flags = r.Byte();
                return new DriveCommand(p, throttle, steer, brake, pitch, yaw, (flags & 1) != 0, (flags & 2) != 0,
                    (flags & 4) != 0, Math.Clamp(r.I32(), 0, 3), (flags & 8) != 0, (flags & 16) != 0, r.I32());
            },
            Delivery.Latest);
        registry.Command<EnterVehicle>("game.enter",
            static (w, c) => { w.I64(c.Vehicle.Value); w.I32(c.Seat); },
            static (ref PacketReader r, PlayerId p) => new EnterVehicle(p, new EntityId(r.I64()), r.I32()));
        registry.Command<ExitVehicle>("game.exit", static (_, _) => { }, static (ref PacketReader r, PlayerId p) => new ExitVehicle(p));
        registry.Command<Gde.Breakables.StrikeBystander>("game.bystander", static (w, c) => { w.I64(c.Key); w.Position(new WorldPos(c.X, c.Y)); },
            static (ref PacketReader r, PlayerId p) => { var key = r.I64(); var at = r.Position(); return new Gde.Breakables.StrikeBystander(p, key, at.X, at.Y); });
        registry.Command<Gde.Breakables.PlaceSolid>("game.solid", static (w, c) =>
            {
                w.Byte((byte)c.Shape); w.Position(new WorldPos(c.X, c.Y, c.Z)); w.F32((float)c.Heading); w.F32((float)c.Radius); w.F32((float)c.Half); w.F32((float)c.Height);
            },
            static (ref PacketReader r, PlayerId p) =>
            {
                var shape = (Gde.Breakables.SolidShape)r.Byte(); var at = r.Position();
                return new Gde.Breakables.PlaceSolid(p, shape, at.X, at.Y, at.Height, r.F32(), r.F32(), r.F32(), r.F32());
            });
        registry.Command<SwapVehicle>("game.swap", static (_, _) => { }, static (ref PacketReader r, PlayerId p) => new SwapVehicle(p));
        registry.Command<SwitchSeat>("game.seat", static (w, c) => w.I32(c.Seat), static (ref PacketReader r, PlayerId p) => new SwitchSeat(p, r.I32()));
        registry.Command<StartMission>("game.mission", static (w, c) => { w.String(c.Step); w.Byte(c.Help ? (byte)1 : (byte)0); },
            static (ref PacketReader r, PlayerId p) => new StartMission(p, r.String(64), r.Byte() != 0));
        registry.Command<ChooseOption>("game.choose", static (w, c) => w.I32(c.Option), static (ref PacketReader r, PlayerId p) => new ChooseOption(p, r.I32()));
        registry.Command<HurryStoryHold>("game.story.hurry", static (_, _) => { }, static (ref PacketReader r, PlayerId p) => new HurryStoryHold(p));
        registry.Command<StoryAct>("game.story.act", static (_, _) => { }, static (ref PacketReader r, PlayerId p) => new StoryAct(p));
        registry.Command<PickStoryStep>("game.story.pick", static (w, c) => w.String(c.Step ?? ""),
            static (ref PacketReader r, PlayerId p) => r.String(64) is { Length: > 0 } step ? new PickStoryStep(p, step) : new PickStoryStep(p, null));
        registry.Command<SceneFinished>("game.scene", static (w, c) => w.String(c.Scene), static (ref PacketReader r, PlayerId p) => new SceneFinished(p, r.String(128)));
    }

    private static double Axis(float v) => Math.Clamp(v, -1f, 1f);

    private static void Events(NetRegistry registry)
    {
        registry.Event<GroupGameLoaded>("game.loaded",
            static (w, e) => { w.Player(e.Player); w.Player(e.By); w.Position(e.At); w.Bool(e.Seated); },
            static (ref PacketReader r) => new GroupGameLoaded(r.Player(), r.Player(), r.Position(), r.Bool()));
        registry.Event<PoliceNotice>("game.police.notice",
            static (w, e) => { w.Player(e.Player); w.String(e.Text.Id); },
            static (ref PacketReader r) => new PoliceNotice(r.Player(), new TextKey(r.String())));
        registry.Event<VehicleRefused>("game.vehicle.refused",
            static (w, e) => { w.Player(e.Player); w.String(e.Reason.Id); },
            static (ref PacketReader r) => new VehicleRefused(r.Player(), new TextKey(r.String())));
        registry.Event<VehicleNotice>("game.vehicle.notice",
            static (w, e) => { w.Player(e.Player); w.String(e.Text.Id); w.I64(e.Number); },
            static (ref PacketReader r) => new VehicleNotice(r.Player(), new TextKey(r.String()), r.I64()));
        registry.Event<VehicleAlarm>("game.vehicle.alarm",
            static (w, e) => { w.I64(e.Vehicle.Value); w.Position(e.Where); },
            static (ref PacketReader r) => new VehicleAlarm(new EntityId(r.I64()), r.Position()));
        registry.Event<VehicleImpact>("game.vehicle.impact",
            static (w, e) => { w.I64(e.Vehicle.Value); w.Position(e.Where); w.F32((float)e.Strength); },
            static (ref PacketReader r) => new VehicleImpact(new EntityId(r.I64()), r.Position(), r.F32()));
        registry.Event<SceneCued>("game.story.scene",
            static (w, e) => { w.Player(e.Player); w.String(e.Scene); },
            static (ref PacketReader r) => new SceneCued(r.Player(), r.String()));
        registry.Event<StoryMessage>("game.story.message",
            static (w, e) => { w.Player(e.Player); w.String(e.From.Id); w.String(e.Text.Id); },
            static (ref PacketReader r) => new StoryMessage(r.Player(), new TextKey(r.String()), new TextKey(r.String())));
        registry.Event<StepCompleted>("game.story.done",
            static (w, e) => { w.Player(e.Player); w.String(e.Step); w.I64(e.Reward); w.String(e.Done?.Id ?? ""); w.String(e.HandBack?.Id ?? ""); },
            static (ref PacketReader r) => new StepCompleted(r.Player(), r.String(), r.I64(), Optional(r.String()), Optional(r.String())));
    }

    private static TextKey? Optional(string id) => id.Length == 0 ? null : new TextKey(id);
}
