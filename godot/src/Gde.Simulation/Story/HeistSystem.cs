using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Story;

public enum HeistRole { Loper, Kluis }

/// <summary>
/// The museum at night (M06, game/js/heist.js): guards and cameras that send back whoever they see, the laser grid,
/// the tap on the window and who does which job when there are more players. The stages themselves are the story's.
/// A running mission is not saved, so neither is this.
/// </summary>
public sealed partial class HeistSystem : ISystem
{
    public const double FillSeconds = 0.7, DrainSeconds = 1.6;
    public const int SpotsBeforeHelp = 3, LaserHelp = 2, LaserAllOff = 6;

    private sealed class Member
    {
        public double Meter;
        public double LastC = double.NaN;
        public (double X, double Y) SentTo;
        public double SentAt = double.NegativeInfinity;
    }

    private const double SettleSeconds = 0.5, LostSeconds = 2.5, Arrived = 3;

    private sealed class State
    {
        public int Stage = -1;
        public int Spotted, Zapped;
        public bool Off, Tapped, Seen;
        public double DistractedAt = -1;
        /// <summary>The panel of the stage: fuses or pins done, misses, the dial and since when it asks.</summary>
        public int Done, Misses, Dial;
        public double Since, PressedAt = -1;
        public readonly bool[] DeadRows = new bool[HeistPlan.Rows.Length];
        public readonly int[] RowHits = new int[HeistPlan.Rows.Length];
        public readonly Dictionary<PlayerId, Member> Members = [];
    }

    private readonly StorySystem _story;
    private readonly VehicleSystem? _vehicles;
    private readonly Dictionary<int, State> _states = [];
    private readonly List<int> _ended = [];
    private const string Overalls = "schoonmaakpak";
    // who got the overalls from the heist; saved, so that they come off again after a load
    private readonly SortedSet<int> _dressed = [];
    private readonly HeistWatcher[] _watchers = new HeistWatcher[HeistPlan.MaxWatchers];

    public HeistSystem(StorySystem story, VehicleSystem? vehicles = null)
    {
        (_story, _vehicles) = (story, vehicles);
        story.MayWork = MayWork;
    }

    public string Key => "story.heist";

    public void Reset()
    {
        _states.Clear();
        _dressed.Clear();
    }

    public JsonNode? Save() => new JsonArray([.. _dressed.Select(id => (JsonNode)id!)]);

    public void Load(JsonNode node)
    {
        Reset();
        foreach (var id in node.AsArray()) _dressed.Add((int)id!);
    }

    private State? Of(PlayerId player) =>
        _story.MissionOf(player) is { Ended: false } run && run.Step.Id == HeistPlan.Mission && _states.TryGetValue(run.Id, out var s) && s.Stage == run.Stage ? s : null;

    // ---- what the presentation reads

    /// <summary>Whether this player is in the middle of the raid.</summary>
    public bool Running(PlayerId player) => Of(player) is not null;

    /// <summary>How far the "seen" meter of this player is, 0 to 1.</summary>
    public double Meter(PlayerId player) => Of(player)?.Members.GetValueOrDefault(player)?.Meter ?? 0;

    /// <summary>The moment the companion tapped the window; negative when it did not.</summary>
    public double DistractedAt(PlayerId player) => Of(player)?.DistractedAt ?? -1;

    /// <summary>The watchers of this player's mission look away for good.</summary>
    public bool LookingAway(PlayerId player) => Of(player)?.Off ?? false;

    public bool RowDead(PlayerId player, int row) => Of(player)?.DeadRows[row] ?? false;

    /// <summary>In the Entreehal the act button taps on the window.</summary>
    public bool Describe(PlayerId player, WorldPos at, StoryGuide guide, long tick = 0)
    {
        if (DescribePanel(player, tick, guide)) return true;
        if (Of(player) is not { Stage: HeistPlan.Entrance, Tapped: false, Off: false } || !HeistPlan.InMuseum(at.X, at.Y)) return false;
        guide.PressToAct = true;
        guide.Spots.Add(new TaskSpot(at.X, at.Y, 1));
        return true;
    }

    // ---- over the network

    internal HeistPicture? Picture(PlayerId player)
    {
        if (Of(player) is not { } s) return null;
        var meter = s.Members.GetValueOrDefault(player)?.Meter ?? 0;
        return new HeistPicture(Math.Round(meter, 2), s.Off, s.Tapped, s.DistractedAt, [.. s.DeadRows], s.Done, s.Misses, s.Dial, Math.Round(s.Since, 2));
    }

    internal void Mirror(PlayerId player, StoryRun? run, HeistPicture? from)
    {
        _states.Clear();
        if (run is null || from is null) return;
        var s = new State
        {
            Stage = run.Stage, Off = from.Off, Tapped = from.Tapped, DistractedAt = from.DistractedAt,
            Done = from.Done, Misses = from.Misses, Dial = from.Dial, Since = from.Since,
        };
        Array.Copy(from.DeadRows, s.DeadRows, Math.Min(from.DeadRows.Length, s.DeadRows.Length));
        s.Members[player] = new Member { Meter = from.Meter };
        _states[run.Id] = s;
    }

    // ---- rules

    /// <summary>With more players every job has one holder, in the order of game/js/heistrollen.js.</summary>
    public static HeistRole? JobOf(int stage) => stage switch
    {
        HeistPlan.Fuse => HeistRole.Kluis,
        HeistPlan.Lock or HeistPlan.Pickpocket => HeistRole.Loper,
        HeistPlan.Crack => HeistRole.Kluis,
        _ => null,
    };

    public static PlayerId Holder(StoryRun run, HeistRole role, SimContext context)
    {
        Span<PlayerId> here = stackalloc PlayerId[64];
        var n = 0;
        foreach (var id in run.Members)
        {
            if (context.Find(id) is not { Connected: true } || n == here.Length) continue;
            var at = n++;
            while (at > 0 && here[at - 1].Value > id.Value) here[at] = here[--at];
            here[at] = id;
        }
        // uitkijk, loper, kluis, schipper round the table
        return n == 0 ? default : here[(role == HeistRole.Loper ? 1 : 2) % n];
    }

    private bool MayWork(StoryRun run, PlayerId player, SimContext context) =>
        run.Step.Id != HeistPlan.Mission
        || (Game(run.Stage) is not { } game || Solved(run, game))
        && (JobOf(run.Stage) is not { } job || Holder(run, job, context) == player && (run.Stage != HeistPlan.Pickpocket || Behind(player, context)));

    // a pass is only lifted out of the guard's sight
    private bool Behind(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { } player) return false;
        HeistPlan.Watchers(HeistPlan.Pickpocket, context.Tick * context.Delta, -1, _watchers);
        var g = _watchers[0];
        double dx = player.Position.X - g.X, dy = player.Position.Y - g.Y;
        return Math.Abs(Math.IEEERemainder(Math.Atan2(dy, dx) - g.Angle, Math.PI * 2)) > g.Half + 0.35;
    }

    public void Tick(SimContext context)
    {
        foreach (var s in _states.Values) s.Seen = false;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected || _story.MissionOf(players[i].Id) is not { Ended: false } run || run.Step.Id != HeistPlan.Mission) continue;
            if (!_states.TryGetValue(run.Id, out var state)) _states[run.Id] = state = new State();
            if (state.Seen) continue;
            state.Seen = true;
            Update(run, state, context);
        }
        _ended.Clear();
        foreach (var (id, s) in _states)
            if (!s.Seen) _ended.Add(id);
        foreach (var id in _ended) _states.Remove(id);
        Dress(context);
    }

    // the plan "disguised as cleaners" puts the overalls on every member, seen by the others too; they come off
    // when the mission is over, whichever way
    private void Dress(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            var wanted = _story.MissionOf(id) is { Ended: false } run && run.Step.Id == HeistPlan.Mission && run.HasTag("vermomd");
            if (wanted ? _dressed.Add(id.Value) : _dressed.Remove(id.Value))
                context.Publish(new Gde.Wardrobe.StoryLookForced(id, wanted ? Overalls : null));
        }
    }

    private void Update(StoryRun run, State state, SimContext context)
    {
        if (state.Stage != run.Stage) Enter(run, state, context);
        if (run.Stage == HeistPlan.Lasers) Lasers(run, state, context);
        else if (!state.Off) Watch(run, state, context);
    }

    private static void Enter(StoryRun run, State state, SimContext context)
    {
        state.Stage = run.Stage;
        (state.Spotted, state.Off, state.Tapped, state.DistractedAt) = (0, false, false, -1);
        (state.Done, state.Misses, state.Dial, state.Since, state.PressedAt) = (0, 0, 0, context.Tick * context.Delta, -1);
        foreach (var m in state.Members.Values) (m.Meter, m.LastC) = (0, double.NaN);
        if (run.Stage == HeistPlan.Entrance) Tell(run, "story.heist.entrance", context);
        if (JobOf(run.Stage) is not { } job || run.Members.Count < 2) return;
        var holder = Holder(run, job, context);
        var name = job == HeistRole.Loper ? "loper" : "kluis";
        foreach (var id in run.Members)
            context.Publish(new StoryNotice(id, new TextKey($"story.heist.role.{name}.{(id == holder ? "mine" : "other")}")));
    }

    private static void Tell(StoryRun run, string key, SimContext context)
    {
        foreach (var id in run.Members) context.Publish(new StoryNotice(id, new TextKey(key)));
    }

    private Member MemberOf(State state, PlayerId id)
    {
        if (!state.Members.TryGetValue(id, out var member)) state.Members[id] = member = new Member();
        return member;
    }

    // Somebody sent back still reports the old place for a moment when they play over the network: what was on
    // its way must not catch them again.
    private static bool Settling(Member member, Player player, double seconds, SimContext context)
    {
        var since = seconds - member.SentAt;
        // alone, nothing is ever on its way
        if (since >= LostSeconds || context.Players.Count < 2) return false;
        double dx = player.Position.X - member.SentTo.X, dy = player.Position.Y - member.SentTo.Y;
        return since < SettleSeconds || dx * dx + dy * dy > Arrived * Arrived;
    }

    private void Watch(StoryRun run, State state, SimContext context)
    {
        var count = HeistPlan.Watchers(run.Stage, context.Tick * context.Delta, state.DistractedAt, _watchers);
        if (count == 0) return;
        var disguised = run.HasTag("vermomd");
        foreach (var id in run.Members)
        {
            if (context.Find(id) is not { Connected: true } player) continue;
            var member = MemberOf(state, id);
            if (Settling(member, player, context.Tick * context.Delta, context)) continue;
            var seenBy = -1;
            if (_vehicles?.VehicleOf(id) is null)
                for (var i = 0; i < count && seenBy < 0; i++)
                    if (HeistPlan.Sees(_watchers[i], player.Position.X, player.Position.Y, disguised)) seenBy = i;
            member.Meter = Math.Clamp(member.Meter + context.Delta / (seenBy >= 0 ? FillSeconds : -DrainSeconds), 0, 1);
            if (member.Meter < 1) continue;
            member.Meter = 0;
            state.Spotted++;
            context.Publish(new StoryNotice(id, new TextKey(_watchers[seenBy].Camera ? "story.heist.camera" : "story.heist.seen")));
            Carry(player, member, HeistPlan.Back(run.Stage, disguised), context);
            if (state.Spotted < SpotsBeforeHelp) continue;
            state.Off = true;
            Tell(run, "story.heist.bucket", context);
            return;
        }
    }

    private static void Carry(Player player, Member member, (double X, double Y) to, SimContext context)
    {
        (member.SentTo, member.SentAt) = (to, context.Tick * context.Delta);
        player.Position = new WorldPos(to.X, to.Y);
        context.Publish(new StoryCarried(player.Id, player.Position));
    }

    private void Lasers(StoryRun run, State state, SimContext context)
    {
        var room = HeistPlan.Zaal3;
        var seconds = context.Tick * context.Delta;
        foreach (var id in run.Members)
        {
            if (context.Find(id) is not { Connected: true } player) continue;
            var member = MemberOf(state, id);
            if (Settling(member, player, seconds, context)) continue;
            if (!HeistPlan.Inside(room, player.Position.X, player.Position.Y, 0.5))
            {
                member.LastC = double.NaN;
                continue;
            }
            var (a, c) = HeistPlan.Local(room, player.Position.X, player.Position.Y);
            var before = double.IsNaN(member.LastC) ? c : member.LastC;
            member.LastC = c;
            for (var i = 0; i < HeistPlan.Rows.Length; i++)
            {
                var row = HeistPlan.Rows[i];
                var touches = Math.Abs(c - row.C) <= HeistPlan.LaserBand || (before - row.C) * (c - row.C) < 0;
                if (!touches || state.DeadRows[i] || !HeistPlan.RowActive(row, seconds)) continue;
                if (row.Gap > 0 && Math.Abs(a - HeistPlan.GapAt(row, seconds)) < row.Gap / 2 - 0.2) continue;
                Zap(run, state, i, player, member, context);
                break;
            }
        }
    }

    // forgiving: after two hits the worst row goes out, after six all of them
    private static void Zap(StoryRun run, State state, int row, Player player, Member member, SimContext context)
    {
        state.RowHits[row]++;
        state.Zapped++;
        member.LastC = double.NaN;
        Carry(player, member, HeistPlan.LaserStart, context);
        if (state.Zapped >= LaserAllOff) Array.Fill(state.DeadRows, true);
        else if (state.Zapped == LaserHelp) state.DeadRows[Array.IndexOf(state.RowHits, state.RowHits.Max())] = true;
        else
        {
            context.Publish(new StoryNotice(player.Id, new TextKey("story.heist.zap")));
            return;
        }
        Tell(run, "story.heist.lasers-off", context);
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (Panel(command, context)) return;
        if (command is not (StoryAct or StoryActAt) || context.Find(command.Player) is not { } player) return;
        if (Of(player.Id) is not { Stage: HeistPlan.Entrance, Tapped: false, Off: false } state || !HeistPlan.InMuseum(player.Position.X, player.Position.Y)) return;
        (state.Tapped, state.DistractedAt) = (true, context.Tick * context.Delta);
        Tell(_story.MissionOf(player.Id)!, "story.heist.window", context);
    }
}
