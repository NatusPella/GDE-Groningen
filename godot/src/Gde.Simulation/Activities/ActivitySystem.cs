using Gde.Progress;
using Gde.Saving;
using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Challenge;
using Gde.Core;
using Gde.Police;
using Gde.Football;

namespace Gde.Activities;

public sealed record ActivityRecord(double Best, int Medal, int Runs, bool HasBest);

/// <summary>Start the own race over: no record, no fee, no result (game/js/herkansing.js).</summary>
public sealed record RestartActivity(PlayerId Player) : ICommand;

/// <summary>The race started over; the racer goes back to where it began.</summary>
public sealed record ActivityRestarted(PlayerId Player, string Activity, WorldPos At, double Heading) : IEvent;

/// <summary>
/// All activities: start, J/N invitations, one run per participant, records, medals and rewards per player,
/// collections and petting. No host rights: whoever starts is only the first participant.
/// Runs in progress are not saved.
/// </summary>
public sealed partial class ActivitySystem(ActivityData data, IWallet wallet, IActivityWorld? world = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const double InviteSeconds = 10;
    public const double InviteRadius = 60;
    private static readonly TextKey Reward = new("activities.money.reward");
    private static readonly TextKey Fee = new("activities.money.fee");
    private static readonly TextKey CatchSold = new("activities.money.catch");

    private enum State { Invited, Playing, Done }

    private sealed class Participant(PlayerId id, Difficulty difficulty)
    {
        public readonly PlayerId Id = id;
        public Difficulty Difficulty = difficulty;
        public State State = State.Invited;
        public ActivityRun? Run;
        public GhostTrack? Track;
        public double Seconds;
        public WorldPos From;
        public double Facing;
        public RunSetup? Setup;
    }

    private sealed class Session(ActivityDefinition definition, int option, ulong seed)
    {
        public readonly ActivityDefinition Definition = definition;
        public readonly int Option = option;
        public readonly ulong Seed = seed;
        public readonly List<Participant> Players = new(8);
        public bool Running;
        /// <summary>Who started it, and so who paid the fee: they may have left before it begins.</summary>
        public PlayerId Starter;
        public ActivityArena? Arena;
        public double Lobby = InviteSeconds;
    }

    private readonly IActivityWorld _world = world ?? new CalmWorld();

    /// <summary>A player's saved level and own options.</summary>
    public Func<PlayerId, (Difficulty Level, DifficultyOptions Options)>? Tuning
    {
        get; set;
    }

    // difficulty.js difficultyFactors: the own changes count for the saved level, another level is as it comes
    public double TargetFor(PlayerId player, Difficulty level) =>
        Tuning?.Invoke(player) is { } own && own.Level == level ? own.Options.TargetFactor : Difficulties.Target(level);

    private RunSetup Own(RunSetup setup, PlayerId player)
    {
        if (Tuning?.Invoke(player) is not { } own) return setup;
        var same = own.Level == setup.Difficulty;
        return setup with
        {
            TargetFactor = same ? own.Options.TargetFactor : setup.TargetFactor,
            TimeFactor = same ? own.Options.TimeFactor : DifficultyOptions.Resolve((int)setup.Difficulty).TimeFactor,
            RaceAi = own.Options.RaceAi,
            FootballAi = own.Options.FootballAi,
            FootballDuration = own.Options.FootballDuration,
            FootballOffside = own.Options.FootballOffside,
        };
    }

    /// <summary>Who decides which fixture a career player plays; null plays friendlies only.</summary>
    public IFootballFixtures? Fixtures { get; set; }
    private readonly List<Session> _sessions = [];
    private readonly Dictionary<(int Player, string Key), ActivityRecord> _records = [];
    private readonly Dictionary<(int Player, string Key), int> _quota = [];
    // medal tiers of a challenge that were paid in the JavaScript game, whatever the difficulty
    private readonly Dictionary<(int Player, string Key), int> _paid = [];

    public string Key => "activities";
    public ActivityData Data => data;

    public ActivityRecord? Record(PlayerId player, string activity, Difficulty difficulty = Difficulty.Normal, int option = 0) =>
        _records.GetValueOrDefault((player.Value, RecordKey(activity, difficulty, option)));

    /// <summary>The run a player is in, for presentation.</summary>
    public ActivityRun? RunOf(PlayerId player) => Seat(player, out _)?.Run;

    /// <summary>The activity a player is in or invited to.</summary>
    public string? ActivityOf(PlayerId player) => Seat(player, out var session) is null ? null : session!.Definition.Id;

    public bool IsBusy(PlayerId player) => Seat(player, out _) is not null;

    /// <summary>The countdown of a race holds the vehicles of those taking part, and nobody else's (startlock.js).</summary>
    public bool StartHeld(PlayerId player) => RunOf(player) is { HoldsStart: true };

    /// <summary>What a guest needs to set up the same turn as the host's.</summary>
    public (string Activity, Difficulty Difficulty, int Option, ulong Seed)? Setup(PlayerId player) =>
        Seat(player, out var session) is { } seat ? (session!.Definition.Id, seat.Difficulty, session.Option, session.Seed) : null;

    /// <summary>On a guest, whose own simulation never steps: show the host's turn as if it ran here.</summary>
    public void Mirror(PlayerId player, ActivityRun run, string activity, Difficulty difficulty, int option, ulong seed)
    {
        if (data.Find(activity) is not { } def) return;
        _sessions.RemoveAll(s => s.Players.Exists(p => p.Id == player));
        var session = new Session(def, option, seed) { Running = true };
        session.Players.Add(new Participant(player, difficulty) { State = State.Playing, Run = run });
        _sessions.Add(session);
    }

    public void Unmirror(PlayerId player) => _sessions.RemoveAll(s => s.Players.Exists(p => p.Id == player));

    /// <summary>A fresh turn like the host's, to fill with <see cref="RunState"/>.</summary>
    public ActivityRun? Fresh(PlayerId player, string activity, Difficulty difficulty, int option, ulong seed, WorldPos position)
    {
        if (data.Find(activity) is not { } def || !RuleBook.Knows(def.Rules)) return null;
        var run = RuleBook.Create(new RunSetup(def, data, difficulty, option, seed, _world)
        {
            Starter = player, Position = position, Fixtures = Fixtures, Football = data.Football,
        });
        if (run is FishingRun fishing) (fishing.Book, fishing.Box) = (Book(player.Value), Box(player));
        return run;
    }

    private static string RecordKey(string activity, Difficulty difficulty, int option)
    {
        var id = option == 0 ? activity : $"{activity}#{option.ToString(CultureInfo.InvariantCulture)}";
        return difficulty == Difficulty.Normal ? id : $"difficulty:{difficulty}:{id}";
    }

    /// <summary>A record of the JavaScript game, shown on the activity; one set here already stays.</summary>
    public void ImportRecord(PlayerId player, string activity, Difficulty difficulty, double best, int medal, int runs)
    {
        if (data.Find(activity) is null || !double.IsFinite(best)) return;
        _records.TryAdd((player.Value, RecordKey(activity, difficulty, 0)), new ActivityRecord(best, Math.Clamp(medal, 0, 3), Math.Max(0, runs), true));
    }

    /// <summary>The highest medal tier a challenge already paid in the JavaScript game; those tiers are not paid again.</summary>
    public void ImportPaid(PlayerId player, string activity, int medal)
    {
        if (data.Find(activity) is not { Payout: Payout.NewSteps } || medal <= 0) return;
        var key = (player.Value, activity);
        _paid[key] = Math.Max(_paid.GetValueOrDefault(key), Math.Min(medal, 3));
    }

    private Participant? Seat(PlayerId player, out Session? session)
    {
        for (var i = 0; i < _sessions.Count; i++)
        {
            var players = _sessions[i].Players;
            for (var j = 0; j < players.Count; j++)
                if (players[j].Id == player)
                {
                    session = _sessions[i];
                    return players[j];
                }
        }
        session = null;
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartActivity start: Start(start, context); break;
            case AnswerInvite answer: Answer(answer, context); break;
            case QuitActivity quit: Remove(quit.Player, context, aborted: true); break;
            case RestartActivity again: Restart(again.Player, context); break;
            case ActivityControls c when Seat(c.Player, out _)?.Run is { } run:
                (run.AxisX, run.AxisY, run.Held) = (Math.Clamp(Finite(c.X), -1, 1), Math.Clamp(Finite(c.Y), -1, 1), c.Held);
                break;
            case ActivityPress p when Seat(p.Player, out var session) is { Run: { Done: false } run } && context.Find(p.Player) is { } player:
                var clean = p with { A = Finite(p.A), B = Finite(p.B), C = Finite(p.C) };
                run.Press(clean, new RunContext(context.Delta, player.Position, player.Heading, _world));
                Flush(session!, p.Player, run, context);
                break;
            case PetAnimal pet: Pet(pet, context); break;
            case PhotoTaken photo: Photograph(photo, context); break;
            case BuyTackle buy when context.Find(buy.Player) is not null: Buy(buy, context); break;
        }
    }

    private static double Finite(double v) => double.IsFinite(v) ? v : 0;

    /// <summary>The story gate: why the activity is not open to this player yet, or null.</summary>
    public Func<PlayerId, string, TextKey?>? Locked { get; set; }

    private void Refuse(PlayerId player, string activity, string reason, SimContext context) =>
        context.Publish(new ActivityRefused(player, activity, new TextKey("activities.refused." + reason)));

    private bool CanEnter(ActivityDefinition def, Player player, Difficulty difficulty, SimContext context)
    {
        if (!double.IsNaN(def.X) && player.Position.DistanceTo(new WorldPos(def.X, def.Y)) > def.Reach)
            Refuse(player.Id, def.Id, "too_far", context);
        else if (def.RequiresGold is { } gold && (Record(player.Id, gold, difficulty)?.Medal ?? 0) < 3)
            Refuse(player.Id, def.Id, "needs_gold", context);
        else if (def.AfterStory && !_world.StoryCompleted(player.Id))
            Refuse(player.Id, def.Id, "after_story", context);
        else if (def.Fee > 0 && !wallet.TrySpend(player.Id, def.Fee, Fee, context))
            Refuse(player.Id, def.Id, "no_money", context);
        else return true;
        return false;
    }

    private void Start(StartActivity start, SimContext context)
    {
        if (context.Find(start.Player) is not { } player) return;
        if (data.Find(start.Activity) is not { } def || !RuleBook.Knows(def.Rules)) { Refuse(player.Id, start.Activity, "unknown", context); return; }
        if (IsBusy(player.Id)) { Refuse(player.Id, def.Id, "busy", context); return; }
        if (!RuleBook.ValidOption(def, data, start.Option)) { Refuse(player.Id, def.Id, "unknown", context); return; }
        // a career fixture far from home is a journey first; letting it be calculated stays possible
        if (def.Rules == "football" && start.Option >= 2 && Fixtures?.VenueFor(player.Id) is { Travel: true } venue
            && player.Position.DistanceTo(new WorldPos(venue.Park.X, venue.Park.Y)) > MatchVenue.Arrived)
        {
            Refuse(player.Id, def.Id, "away", context);
            return;
        }
        if (Locked?.Invoke(player.Id, def.Id) is { } later) { context.Publish(new ActivityRefused(player.Id, def.Id, later)); return; }
        if (!CanEnter(def, player, start.Difficulty, context)) return;

        var session = new Session(def, start.Option, context.Random.Next()) { Starter = player.Id };
        session.Players.Add(new Participant(player.Id, start.Difficulty) { State = State.Playing });
        _sessions.Add(session);
        if (def.Together != Together.Solo && !(def.Rules == "climb" && start.Option == 1))
            foreach (var other in context.Players)
                if (other.Id != player.Id && other.Connected && !IsBusy(other.Id) && session.Players.Count < def.MaxPlayers
                    && other.Position.DistanceTo(player.Position) <= InviteRadius)
                {
                    session.Players.Add(new Participant(other.Id, start.Difficulty));
                    context.Publish(new ActivityInvited(other.Id, player.Id, def.Id, InviteSeconds));
                }
        if (session.Players.Count == 1) Begin(session, context);
    }

    private void Answer(AnswerInvite answer, SimContext context)
    {
        if (Seat(answer.Player, out var session) is not { State: State.Invited } seat || context.Find(answer.Player) is not { } player) return;
        if (!answer.Join) session!.Players.Remove(seat);
        else if (Locked?.Invoke(answer.Player, session!.Definition.Id) is { } later)
        {
            context.Publish(new ActivityRefused(answer.Player, session.Definition.Id, later));
            session.Players.Remove(seat);
        }
        else if (CanEnterInvited(session!.Definition, player, answer.Difficulty, context))
        {
            seat.State = State.Playing;
            seat.Difficulty = answer.Difficulty;
        }
        else session.Players.Remove(seat);
        if (!session!.Players.Exists(p => p.State == State.Invited)) Begin(session, context);
    }

    // an invited player already stands near the starter, so only the fee and the lock count
    private bool CanEnterInvited(ActivityDefinition def, Player player, Difficulty difficulty, SimContext context)
    {
        if (def.RequiresGold is { } gold && (Record(player.Id, gold, difficulty)?.Medal ?? 0) < 3) Refuse(player.Id, def.Id, "needs_gold", context);
        else if (def.Fee > 0 && !GroupRidesFree(def) && !wallet.TrySpend(player.Id, def.Fee, Fee, context)) Refuse(player.Id, def.Id, "no_money", context);
        else return true;
        return false;
    }

    private static bool GroupRidesFree(ActivityDefinition def) => def.Rules == "bumper";

    private void Begin(Session session, SimContext context)
    {
        session.Players.RemoveAll(p => p.State == State.Invited);
        if (session.Players.Count == 0) { _sessions.Remove(session); return; }
        var shared = session.Players.Count > 1;
        if (GroupRidesFree(session.Definition))
        {
            // a group rides free; an invited player who is left alone pays after all
            if (shared) wallet.Earn(session.Starter, session.Definition.Fee, Fee, context);
            else if (session.Players[0].Id != session.Starter && !wallet.TrySpend(session.Players[0].Id, session.Definition.Fee, Fee, context))
            {
                Refuse(session.Players[0].Id, session.Definition.Id, "no_money", context);
                _sessions.Remove(session);
                return;
            }
        }
        session.Running = true;
        var setup = new RunSetup(session.Definition, data, Difficulty.Normal, session.Option, session.Seed, _world)
        {
            Starter = session.Players[0].Id,
            Fixtures = Fixtures,
            Football = data.Football,
        };
        if (session.Definition.Rules == "padel" && session.Option == 1) setup = setup with { Rival = Evening(session.Starter).Next };
        if (context.Find(setup.Starter) is { } starter) setup = setup with { Position = starter.Position };
        if (shared == false) setup = setup with { Difficulty = session.Players[0].Difficulty };
        if (!shared) setup = Own(setup, setup.Starter);
        session.Arena = RuleBook.CreateArena(setup);
        var turns = shared ? new GolfTurns() : null;
        foreach (var p in session.Players)
        {
            // a contest runs on one clock and one course for everyone
            if (shared) p.Difficulty = Difficulty.Normal;
            if (session.Arena is { } arena)
            {
                var seat = arena.Join(p.Id);
                seat.Arena = arena;
                p.Run = seat;
            }
            else
            {
                var own = setup with { Difficulty = p.Difficulty, TargetFactor = Difficulties.Target(p.Difficulty), Starter = p.Id };
                own = shared ? own with { RaceAi = Tuning?.Invoke(p.Id).Options.RaceAi ?? 1 } : Own(own, p.Id);
                p.Run = RuleBook.Create(own);
                if (context.Find(p.Id) is { } racer) (p.Setup, p.From, p.Facing) = (own, racer.Position, racer.Heading);
            if (p.Run is GolfRun golf && turns is not null)
            {
                (golf.Turns, golf.Player) = (turns, p.Id);
                turns.Join(p.Id);
            }
            }
            if (p.Run is FishingRun fishing) (fishing.Book, fishing.Box) = (Book(p.Id.Value), Box(p.Id));
            context.Publish(new ActivityStarted(p.Id, session.Definition.Id));
        }
    }

    // only a ride of one's own: a contest has one clock and course for everyone
    private void Restart(PlayerId player, SimContext context)
    {
        if (Seat(player, out var session) is not { Run: CheckpointRun { Done: false }, Setup: { } setup } seat || session!.Players.Count != 1) return;
        seat.Run = RuleBook.Create(setup);
        (seat.Track, seat.Seconds) = (null, 0);
        context.Publish(new ActivityRestarted(player, session.Definition.Id, seat.From, seat.Facing));
        context.Publish(new ActivityStarted(player, session.Definition.Id));
    }

    private void Remove(PlayerId player, SimContext context, bool aborted)
    {
        if (Seat(player, out var session) is not { } seat) return;
        session!.Players.Remove(seat);
        if (seat.Run is ArenaRun gone) session.Arena?.Leave(gone);
        if (seat.Run is GolfRun golf) golf.Turns?.Leave(player);
        if (aborted) context.Publish(new ActivityAborted(player, session.Definition.Id));
        if (!session.Running && !session.Players.Exists(p => p.State == State.Invited)) Begin(session, context);
        if (session.Players.Count == 0) _sessions.Remove(session);
    }

    public void Tick(SimContext context)
    {
        for (var i = _sessions.Count - 1; i >= 0; i--)
        {
            var session = _sessions[i];
            if (!session.Running)
            {
                session.Lobby -= context.Delta;
                if (session.Lobby <= 0) Begin(session, context);
                continue;
            }
            session.Arena?.Tick(context.Delta);
            var done = true;
            for (var j = 0; j < session.Players.Count; j++)
            {
                var p = session.Players[j];
                var run = p.Run!;
                if (!run.Done && context.Find(p.Id) is { } player)
                    run.Tick(new RunContext(context.Delta, player.Position, player.Heading, _world) { Player = p.Id });
                if (!run.Done && Ghosted(run) && context.Find(p.Id) is { } driver)
                {
                    (p.Track ??= new GhostTrack()).Record(p.Seconds, driver.Position.X, driver.Position.Y, driver.Heading);
                    p.Seconds += context.Delta;
                }
                Flush(session, p.Id, run, context);
                done &= run.Done;
            }
            if (!done) continue;
            _sessions.RemoveAt(i);
            Conclude(session, context);
        }
        Discover(context);
    }

    private void Flush(Session session, PlayerId player, ActivityRun run, SimContext context)
    {
        var def = session.Definition;
        for (var i = 0; i < run.Cues.Count; i++) context.Publish(new ActivityCue(player, def.Id, run.Cues[i].Cue, run.Cues[i].Value));
        run.Cues.Clear();
        for (var i = 0; i < run.Events.Count; i++) context.Publish(run.Events[i]);
        run.Events.Clear();
        if (run.PendingMoney > 0) wallet.Earn(player, run.PendingMoney, CatchSold, context);
        if (run.PendingXp > 0 && def.Trade is { } trade) context.Publish(new ActivityXp(player, trade, run.PendingXp));
        run.PendingMoney = 0;
        run.PendingXp = 0;
    }

    public const string Combo = "skate-combo";
    private static readonly double[] ComboMedals = [1200, 2000, 3200];

    // after gold on the skate park the longest single chain has a record of its own (game/js/activiteitvariant.js)
    private void KeepCombo(PlayerId player, double chain, int parkMedal, SimContext context)
    {
        var key = (player.Value, RecordKey(Combo, Difficulty.Normal, 0));
        var old = _records.GetValueOrDefault(key);
        if (parkMedal < 3 && old is null) return;
        var better = old is null || chain > old.Best;
        var medal = ComboMedals.Count(m => chain >= m);
        _records[key] = new ActivityRecord(better ? chain : old!.Best, Math.Max(medal, old?.Medal ?? 0), (old?.Runs ?? 0) + 1, true);
        if (better && chain > 0) context.Publish(new Gde.Story.StoryNotice(player, new TextKey("activity.variant.combo")));
    }

    private void Conclude(Session session, SimContext context)
    {
        var def = session.Definition;
        var contest = def.Together == Together.Compete && session.Players.Count > 1;
        foreach (var p in session.Players)
        {
            var run = p.Run!;
            if (run.Failed || run.Unranked)
            {
                context.Publish(new ActivityFinished(p.Id, def.Id, run.Score, 0, 0, 0, false));
                continue;
            }
            var place = 0;
            if (contest)
            {
                place = 1;
                foreach (var o in session.Players)
                    if (o != p && !o.Run!.Failed && (def.LowerIsBetter ? o.Run.Score < run.Score : o.Run.Score > run.Score)) place++;
            }
            // the computer drivers of a race count as competitors too
            var raced = run is CheckpointRun { Rivals.Count: > 0 };
            if (raced) place = Math.Max(1, place) + ((CheckpointRun)run).Place - 1;
            var medal = run.Medal ?? def.MedalFor(run.Score, contest ? Difficulties.Target(p.Difficulty) : TargetFor(p.Id, p.Difficulty));
            var key = (p.Id.Value, RecordKey(def.Id, p.Difficulty, session.Option));
            var old = _records.GetValueOrDefault(key);
            var better = old is null || !old.HasBest || (def.LowerIsBetter ? run.Score < old.Best : run.Score > old.Best);
            if (better && p.Track is { Count: > 1 } track) _ghosts[key] = track;
            _records[key] = new ActivityRecord(better ? run.Score : old!.Best, Math.Max(medal, old?.Medal ?? 0), (old?.Runs ?? 0) + 1, true);
            if (run is SkateRun skate && def.Id == "skatepark") KeepCombo(p.Id, skate.BestChain, Math.Max(medal, old?.Medal ?? 0), context);

            var table = !contest && raced && def.RivalPrizes.Length > 0 ? def.RivalPrizes : def.PlacePrizes;
            var money = run.Money ?? ((contest || raced) && table.Length > 0 ? At(table, place) : Prize(def, p.Id, session.Option, medal, old?.Medal ?? 0, Gde.Economy.EconomyMath.PlayedDay(context.Tick)));
            // work that belongs to today's event pays more
            if (money > 0 && def.Trade is { } job) money = (long)Math.Round(money * EventTasks.PayFactor(job, _world.Day));
            if (money > 0) wallet.Earn(p.Id, money, Reward, context);
            var xp = def.XpByMedal.Length > 0 ? (int)At(def.XpByMedal, medal) : def.Xp;
            if (def.Trade is { } trade && xp > 0) context.Publish(new ActivityXp(p.Id, trade, xp));
            context.Publish(new ActivityFinished(p.Id, def.Id, run.Score, medal, place, money, better));
            if (def.Rules == "padel" && session.Option == 1 && p.Id == session.Starter) BookEvening(p.Id, (int)run.Score, medal >= 2, context);
            // the lifetime record of this player, apart from the ghost records of this world
            if (run.Score > 0 || medal > 0)
                context.Publish(new ResultRecorded(p.Id, RecordKey(def.Id, Difficulty.Normal, session.Option), run.Score, medal, def.LowerIsBetter,
                    p.Difficulty == Difficulty.Hard ? "uitdagend" : p.Difficulty == Difficulty.Relaxed ? "ontspannen" : "standaard"));
        }
    }

    private static long At(long[] table, int index) => index >= 0 && index < table.Length ? table[index] : 0;
    private static long At(int[] table, int index) => index >= 0 && index < table.Length ? table[index] : 0;

    private long Prize(ActivityDefinition def, PlayerId player, int option, int medal, int before, int playedDay)
    {
        var money = PrizeAt(def, player, option, medal, before, playedDay);
        // the day's prize is paid once
        if (def.Payout == Payout.DailyMedal && medal > 0 && money > 0 || def.Payout == Payout.DailyGold && medal == 3)
            _quota[(player.Value, def.Id)] = playedDay;
        // a challenge remembers what it has paid
        if (def.Payout == Payout.NewSteps)
        {
            var challenge = (player.Value, RecordKey(def.Id, Difficulty.Normal, option));
            if (medal > Math.Max(before, _paid.GetValueOrDefault(challenge))) _paid[challenge] = medal;
        }
        return money;
    }

    /// <summary>What reaching this medal pays the player now, before any event factor. For the card before a run.</summary>
    public long PrizeFor(ActivityDefinition def, PlayerId player, int medal, Difficulty difficulty = Difficulty.Normal, int option = 0, long tick = 0) =>
        PrizeAt(def, player, option, medal, Record(player, def.Id, difficulty, option)?.Medal ?? 0, Gde.Economy.EconomyMath.PlayedDay(tick));

    private long PrizeAt(ActivityDefinition def, PlayerId player, int option, int medal, int before, int playedDay)
    {
        var paidToday = _quota.GetValueOrDefault((player.Value, def.Id), int.MinValue) == playedDay;
        switch (def.Payout)
        {
            case Payout.PerMedal: return At(def.Prizes, medal);
            case Payout.PerRun: return def.Premium;
            case Payout.FromBronze: return medal > 0 ? def.Premium : 0;
            case Payout.FirstMedal: return before == 0 ? At(def.Prizes, medal) : 0;
            case Payout.NewSteps:
                // paid once per challenge (and lesson or route), whatever the difficulty it was won on
                var challenge = (player.Value, RecordKey(def.Id, Difficulty.Normal, option));
                var had = Math.Max(before, _paid.GetValueOrDefault(challenge));
                long sum = 0;
                for (var m = had + 1; m <= medal; m++) sum += At(def.Prizes, m);
                return sum;
            case Payout.DailyMedal: return medal == 0 || paidToday ? 0 : At(def.Prizes, medal);
            case Payout.DailyGold: return medal == 3 && !paidToday ? At(def.Prizes, 3) : Math.Min(At(def.Prizes, medal), def.Premium);
            default: return 0;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PlayerLeft left: Remove(left.Player, context, aborted: true); break;
            case ActivityOutcome o when Seat(o.Player, out var session) is { Run: { Done: false } run } && session!.Definition.Id == o.Activity:
                run.Outcome(o);
                Flush(session, o.Player, run, context);
                break;
            case CrimeCommitted { Kind: CrimeKind.Collision } crash when Seat(crash.Player, out _)?.Run is DriftRun drift:
                drift.Crash();
                break;
            case PoliceOffence { Kind: Offence.PedHit or Offence.PedKill } hit when Seat(hit.Player, out _)?.Run is DriftRun skid:
                skid.Crash();
                break;
        }
    }

    public JsonNode Save()
    {
        var records = new JsonArray();
        foreach (var ((player, key), r) in _records)
            records.Add(new JsonObject { ["player"] = player, ["key"] = key, ["best"] = r.Best, ["medal"] = r.Medal, ["runs"] = r.Runs });
        var quota = new JsonArray();
        foreach (var ((player, key), day) in _quota) quota.Add(new JsonObject { ["player"] = player, ["key"] = key, ["day"] = day });
        var paid = new JsonArray();
        foreach (var ((player, key), medal) in _paid) paid.Add(new JsonObject { ["player"] = player, ["key"] = key, ["medal"] = medal });
        return new JsonObject { ["records"] = records, ["quota"] = quota, ["paid"] = paid, ["found"] = SaveFound(), ["high"] = SaveSets(_high), ["catches"] = SaveCatches(), ["ghosts"] = SaveGhosts(), ["tackle"] = SaveTackle() };
    }

    /// <summary>A guest's own records and finds: what was paid at home is not new here. Games under way go on.</summary>
    public void Adopt(PlayerId player, JsonObject share)
    {
        var id = player.Value;
        foreach (var r in share["records"].Items())
            _records[(id, r["key"].Text())] = new ActivityRecord(r["best"].Num(), r["medal"].Int(), r["runs"].Int(), true);
        foreach (var q in share["quota"].Items()) _quota[(id, q["key"].Text())] = q["day"].Int();
        foreach (var p in share["paid"].Items()) _paid[(id, p["key"].Text())] = p["medal"].Int();
        AdoptSets(_found, id, share["found"]);
        AdoptSets(_catches, id, share["catches"]);
        AdoptSets(_high, id, share["high"]);
        foreach (var box in share["tackle"].Items()) LoadBox(id, box);
    }

    public void Load(JsonNode node)
    {
        _sessions.Clear();
        _records.Clear();
        _quota.Clear();
        _paid.Clear();
        foreach (var r in node["records"].Items())
            _records[(r["player"].Int(), r["key"].Text())] =
                new ActivityRecord(r["best"].Num(), r["medal"].Int(), r["runs"].Int(), true);
        foreach (var q in node["quota"].Items())
            _quota[(q["player"].Int(), q["key"].Text())] = q["day"].Int();
        foreach (var p in node["paid"].Items())
            _paid[(p["player"].Int(), p["key"].Text())] = p["medal"].Int();
        // older saves kept what was paid per difficulty only: the best medal of any of them counts as paid
        foreach (var ((player, key), record) in _records)
        {
            var id = key.StartsWith("difficulty:", StringComparison.Ordinal) ? key[(key.IndexOf(':', "difficulty:".Length) + 1)..] : key;
            if (record.Medal > 0 && data.Find(id.Split('#')[0]) is { Payout: Payout.NewSteps })
                _paid[(player, id)] = Math.Max(_paid.GetValueOrDefault((player, id)), record.Medal);
        }
        LoadFound(node["found"].Items());
        _highCell.Clear();
        LoadSets(_high, node["high"].Items());
        LoadCatches(node["catches"].Items());
        LoadGhosts(node["ghosts"].Items());
        LoadTackle(node["tackle"].Items());
    }
}
