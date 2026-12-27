using Gde.Core;

namespace Gde.Story;

public enum HeistGame { Fuses, Lock, Dial }

/// <summary>What a player's panel shows. <see cref="ShowCode"/>: the dial gives its code away; <see cref="Mine"/>: this player works it.</summary>
public readonly record struct HeistPanel(HeistGame Game, int Done, int Total, int Misses, int Dial, bool ShowCode, bool Mine);

// The three panels of the night (game/js/heist.js, heistrollen.js): the fuse box, the pins of the back door and the
// dial of the display case. The stage stays a hold; it only counts once the panel is solved. Nobody gets stuck:
// enough misses and the companion does it, and the dial shows its code.
public sealed partial class HeistSystem
{
    public const int Fuses = 3, Pins = 4, FuseMisses = 5, LockMisses = 6, DialSize = 40;
    public const double PanelReach = 3.5, FuseHalfZone = 0.1, PinZone = 0.22, CodeAfter = 12;
    private static readonly int[] Code = [19, 5, 3];
    private static readonly double[] PinPeriods = [1.25, 0.95, 1.4, 1.1];
    private static readonly double[] FuseCentres = [0.5, 0.74, 0.3];

    public static HeistGame? Game(int stage) => stage switch
    {
        HeistPlan.Fuse => HeistGame.Fuses,
        HeistPlan.Lock => HeistGame.Lock,
        HeistPlan.Crack => HeistGame.Dial,
        _ => null,
    };

    private static int Parts(HeistGame game) => game == HeistGame.Lock ? Pins : game == HeistGame.Fuses ? Fuses : Code.Length;

    private bool Solved(StoryRun run, HeistGame game) =>
        _states.TryGetValue(run.Id, out var s) && s.Stage == run.Stage && s.Done >= Parts(game);

    /// <summary>The needle (or the pin) at this moment and the band to press in, both 0 to 1.</summary>
    private static (double Needle, double From, double To) Aim(HeistGame game, int done, int misses, double since, long tick)
    {
        var seconds = tick * Simulation.TickSeconds;
        if (game == HeistGame.Fuses)
        {
            var half = Math.Min(0.17, FuseHalfZone + 0.025 * misses);
            var centre = FuseCentres[done % FuseCentres.Length];
            return (StoryWorld.Meter(0.85 + done * 0.12, tick), centre - half, centre + half);
        }
        var zone = Math.Min(0.42, PinZone + 0.05 * misses);
        var pin = 0.5 + 0.5 * Math.Sin((seconds - since) / PinPeriods[done % Pins] * Math.PI * 2 + done * 1.7);
        return (pin, 1 - zone, 1);
    }

    public HeistPanel? PanelOf(PlayerId player)
    {
        if (Of(player) is not { } state || Game(state.Stage) is not { } game || state.Done >= Parts(game)) return null;
        var run = _story.MissionOf(player)!;
        // the clock of the dial runs on both sides, so a guest sees the code at the same moment
        return new HeistPanel(game, state.Done, Parts(game), state.Misses, state.Dial,
            game == HeistGame.Dial && (state.Misses >= 2 || run.StageAge > CodeAfter), Works(run, player));
    }

    // without a context the holder is judged on the members as the run has them
    private static bool Works(StoryRun run, PlayerId player)
    {
        if (JobOf(run.Stage) is not { } job || run.Members.Count < 2) return true;
        var members = run.Members.Select(m => m.Value).Order().ToArray();
        return members[(job == HeistRole.Loper ? 1 : 2) % members.Length] == player.Value;
    }

    /// <summary>The number the dial should be brought to now.</summary>
    public static int DialTarget(int done) => Code[Math.Min(done, Code.Length - 1)];

    private bool DescribePanel(PlayerId player, long tick, StoryGuide guide)
    {
        if (PanelOf(player) is not { Mine: true } panel || Of(player) is not { } state) return false;
        var run = _story.MissionOf(player)!;
        if (run.Current.At is not { } at) return false;
        guide.PressToAct = true;
        guide.Spots.Add(new TaskSpot(at.X, at.Y, PanelReach));
        if (panel.Game != HeistGame.Dial)
        {
            var (needle, from, to) = Aim(panel.Game, state.Done, state.Misses, state.Since, tick);
            (guide.Meter, guide.ZoneFrom, guide.ZoneTo) = (needle, from, to);
        }
        return true;
    }

    // ChooseOption turns the dial (left, right, five left, five right); the action button presses
    private bool Panel(ICommand command, SimContext context)
    {
        if (command is not (StoryAct or StoryActAt or ChooseOption) || context.Find(command.Player) is not { } player) return false;
        if (Of(player.Id) is not { } state || Game(state.Stage) is not { } game || state.Done >= Parts(game)) return false;
        var run = _story.MissionOf(player.Id)!;
        if (run.Current.At is not { } at) return false;
        double dx = player.Position.X - at.X, dy = player.Position.Y - at.Y;
        if (dx * dx + dy * dy > PanelReach * PanelReach) return false;
        if (JobOf(run.Stage) is { } job && Holder(run, job, context) != player.Id) return true;
        if (command is ChooseOption turn)
        {
            if (game == HeistGame.Dial && (uint)turn.Option < 4)
                state.Dial = (state.Dial + (turn.Option % 2 == 0 ? -1 : 1) * (turn.Option < 2 ? 1 : 5) + DialSize) % DialSize;
            return true;
        }
        var now = context.Tick * context.Delta;
        if (state.PressedAt >= 0 && now - state.PressedAt < 0.3) return true;
        state.PressedAt = now;
        bool hit;
        if (game == HeistGame.Dial) hit = state.Dial == DialTarget(state.Done);
        else
        {
            // the same reach back for a guest as for the timed actions of the story
            var tick = command is StoryActAt at2 ? Math.Clamp(at2.Tick, context.Tick - 45, context.Tick) : context.Tick;
            var (needle, from, to) = Aim(game, state.Done, state.Misses, state.Since, tick);
            hit = needle >= from && needle <= to;
        }
        if (hit) state.Done++;
        else
        {
            state.Misses++;
            if (game == HeistGame.Fuses && state.Misses >= FuseMisses || game == HeistGame.Lock && state.Misses >= LockMisses)
            {
                state.Done = Parts(game);
                Tell(run, $"story.heist.{(game == HeistGame.Fuses ? "fuses" : "lock")}.helped", context);
            }
            else Tell(run, $"story.heist.{game.ToString().ToLowerInvariant()}.miss", context);
        }
        if (state.Done < Parts(game)) return true;
        // solved: what the stage still asks is done with it
        run.Held = run.Current.Seconds;
        return true;
    }
}
