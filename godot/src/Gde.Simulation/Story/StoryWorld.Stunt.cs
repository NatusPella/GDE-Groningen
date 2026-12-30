using Gde.Core;
using Gde.Vehicles;

namespace Gde.Story;

/// <summary>Points at a stunt evening, for the pop-up of whoever made them; negative when they were lost.</summary>
public sealed record StuntScored(PlayerId Player, int Points, int Combo, StuntKind Kind) : IEvent;

public sealed partial class StoryWorld
{
    private const double Knock = 1.3, TerraceNear = 2.6;

    /// <summary>What the chat of M01 answers to, with the part of M01.4 that says it.</summary>
    private enum Reaction { FirstProp, Terrace, Scratch, Person }

    private static readonly string[] Reactions = ["M01.4:0-1", "M01.4:1-3", "M01.4:3-6", "M01.4:6-9"];

    private static void React(Evening evening, PlayerId player, Reaction reaction, SimContext context)
    {
        if (evening.Reacted.Add((player, reaction))) context.Publish(new SceneCued(player, Reactions[(int)reaction]));
    }

    private sealed class Evening(StuntProp[] props)
    {
        public readonly StuntProp[] Props = props;
        public readonly bool[] Down = new bool[props.Length];
        public readonly StuntScore Score = new();
        // per driver and prop: the closest they came on this pass
        public readonly Dictionary<(PlayerId, int), double> Near = [];
        public readonly Dictionary<PlayerId, double> Health = [];
        public int Standing = props.Length;
        // the reactions each player has had (M01.4), each once an evening
        public readonly HashSet<(PlayerId, Reaction)> Reacted = [];
    }

    /// <summary>The props of this mission's stunt evening that still stand, for tests and the bot.</summary>
    public IEnumerable<StuntProp> StandingProps(StoryRun run)
    {
        if (StateOf(run)?.Arena is not { } evening) yield break;
        for (var i = 0; i < evening.Props.Length; i++)
            if (!evening.Down[i]) yield return evening.Props[i];
    }

    // whoever of the group scores, scores for the evening (#525)
    private void Stunt(State state, StageDef stage, string signal, SimContext context)
    {
        if (stage.At is not { } area) return;
        var evening = state.Arena ??= new Evening(StuntScore.Arena(area.X, area.Y));
        var now = context.Tick * Simulation.TickSeconds;
        foreach (var m in state.Run.Members)
        {
            if (vehicles.VehicleOf(m) is not { } v || v.Driver != m || state.Vehicle is { } own && v.Id != own) continue;
            if (Math.Sqrt((v.X - area.X) * (v.X - area.X) + (v.Y - area.Y) * (v.Y - area.Y)) > area.Radius + 10) continue;
            var speed = Math.Abs(v.Speed);
            if (evening.Health.TryGetValue(m, out var before) && before - v.Health >= 1 && evening.Score.Lose(now, false) is { } scraped)
            {
                Tell(state, m, -scraped, StuntKind.Scratch, context);
                React(evening, m, Reaction.Scratch, context);
            }
            evening.Health[m] = v.Health;
            var drift = evening.Score.Drift(context.Delta, speed > 8 && Math.Abs(v.Input.Steer) > 0.4);
            if (drift > 0) Tell(state, m, drift, StuntKind.Drift, context);
            for (var i = 0; i < evening.Props.Length; i++)
            {
                if (evening.Down[i]) continue;
                var prop = evening.Props[i];
                double dx = prop.X - v.X, dy = prop.Y - v.Y, d = Math.Sqrt(dx * dx + dy * dy);
                if (d < Knock && speed > 0.5)
                {
                    evening.Down[i] = true;
                    evening.Standing--;
                    evening.Near.Remove((m, i));
                    // the first hit starts the clock of the evening
                    state.Run.ClockStarted = true;
                    React(evening, m, Reaction.FirstProp, context);
                    Tell(state, m, evening.Score.Chain(now, StuntScore.BreakPoints(prop.Kind)), prop.Kind, context);
                }
                else if (d < StuntScore.SeenWithin)
                {
                    // the terraces are the audience: the first time close by one
                    if (d < TerraceNear && speed > 0.5 && prop.Kind is StuntKind.Chair or StuntKind.Table) React(evening, m, Reaction.Terrace, context);
                    evening.Near[(m, i)] = Math.Min(d, evening.Near.GetValueOrDefault((m, i), double.MaxValue));
                }
                else if (evening.Near.Remove((m, i), out var closest) && StuntScore.SlalomPoints(prop.Kind, closest, speed) is var pass and > 0)
                    Tell(state, m, evening.Score.Chain(now, pass), prop.Kind, context);
            }
        }
        // everything flat and not there yet: the council puts it all up again
        if (evening.Standing == 0)
        {
            Array.Clear(evening.Down);
            evening.Standing = evening.Props.Length;
        }
    }

    private void Tell(State state, PlayerId player, int points, StuntKind kind, SimContext context)
    {
        if (points == 0) return;
        context.Publish(new StuntScored(player, points, state.Arena!.Score.Combo, kind));
        Report(state.Run, player, "stunt-points", context, points);
    }

    private void StuntPersonHit(PlayerId by, SimContext context)
    {
        if (story.MissionOf(by) is not { Ended: false } run) return;
        if (StateOf(run) is { Arena: { } evening } state && evening.Score.Lose(context.Tick * Simulation.TickSeconds, true) is { } lost)
        {
            state.Run.ClockStarted = true;
            Tell(state, by, -lost, StuntKind.Person, context);
            React(evening, by, Reaction.Person, context);
        }
    }
}
