using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>Per game: the status lines of the scoreboard and the drawing.</summary>
public sealed partial class ActivitiesView
{
    private IEnumerable<string> Status(ActivityRun run, ActivityDefinition def)
    {
        switch (run)
        {
            case CarbidRun c:
                yield return F("activitiesui.shots", Math.Min(c.Shot + 1, 5), 5);
                break;
            case GolfRun golf when ActivityCourse.Hole(_system.Data, golf) is { } hole:
                yield return F("activitiesui.hole", golf.Hole + 1, hole.Par, golf.Strokes);
                var lie = golf.Strokes == 0 ? hole.Tee : golf.Lie;
                yield return F("activitiesui.distance", Math.Sqrt(Math.Pow(hole.Target.X - lie.X, 2) + Math.Pow(hole.Target.Y - lie.Y, 2)));
                if (golf is DiscGolfRun) yield return T($"activitiesui.disc.{_aim.Disc}");
                break;
            case PenaltyRun p:
                yield return F("activitiesui.shots", Math.Min(p.Taken + 1, 5), 5);
                break;
            case CheckpointRun race:
                yield return race.Time <= 0 ? T("activitiesui.ready") : F("activitiesui.time", ActivityFormat.Time(race.Time));
                yield return F("activitiesui.checkpoint", race.Passed, race.Total);
                if (race.Next is { } next)
                    yield return F("activitiesui.distance", Math.Sqrt(Math.Pow(next.X - _focusX, 2) + Math.Pow(next.Y - _focusY, 2)));
                break;
            case DriftRun d:
                yield return F("activitiesui.multiplier", d.Multiplier);
                break;
            case CarillonRun music:
                yield return F("activitiesui.combo", music.Points, music.Combo);
                break;
            case SkiRun ski:
                yield return F("activitiesui.metres", ski.Distance);
                break;
            case WheelRun:
                yield return T("activitiesui.wheel");
                break;
            case FierljepRun vault:
                yield return F("activitiesui.vault", Math.Min(vault.Attempt + 1, FierljepRun.Attempts), FierljepRun.Attempts, vault.Best, vault.Jelle);
                break;
            case HerdRun herd:
                yield return F("activitiesui.herd", Math.Sqrt(Math.Pow(herd.CowX - herd.HomeX, 2) + Math.Pow(herd.CowY - herd.HomeY, 2)));
                break;
        }
    }

    /// <summary>The scoreboard of a game that stands in the world, the same for the host and a guest.</summary>
    private IEnumerable<string> FrameStatus()
    {
        var frame = _frame;
        switch (frame.Kind)
        {
            case SceneKind.Football:
                yield return F("activitiesui.match", frame.ScoreA, frame.ScoreB, (int)frame.Value, ActivityFormat.Time(frame.Time));
                break;
            case SceneKind.Padel:
                yield return F("activitiesui.padel", frame.ScoreA, frame.ScoreB);
                yield return F("activitiesui.points", Point((int)frame.Value / 16), Point((int)frame.Value % 16));
                break;
            case SceneKind.Skate:
                yield return F("activitiesui.skate", frame.ScoreA, frame.ScoreB, (int)frame.Value, ActivityFormat.Time(frame.Time));
                break;
            case SceneKind.SkateBike:
                yield return F("activitiesui.time", ActivityFormat.Time(frame.Time));
                break;
            case SceneKind.Bumper:
                yield return F("activitiesui.bumper", frame.ScoreA, ActivityFormat.Time(frame.Time));
                break;
            case SceneKind.Regatta:
                yield return F("activitiesui.sailing_lap", Math.Min(frame.ScoreA, RegattaArena.Laps), RegattaArena.Laps);
                break;
            case SceneKind.Dive when frame.Actors.Count > 0:
                yield return F("activitiesui.dive", frame.Actors[0].Z, (int)Math.Round(frame.Value * 100));
                break;
            case SceneKind.Race:
                yield return frame.Time <= 0 ? T("activitiesui.ready") : F("activitiesui.time", ActivityFormat.Time(frame.Time));
                yield return F("activitiesui.checkpoint", frame.ScoreA, frame.ScoreB);
                if (frame.Actors.Count > 0) yield return F("activitiesui.place", (int)frame.Value, frame.Actors.Count + 1);
                break;
        }
    }

    // padel counts like tennis, with a golden point at deuce
    private static string Point(int points) => points switch { 0 => "0", 1 => "15", 2 => "30", _ => "40" };

    private Action<Painter>? Picture(ActivityRun run) => run switch
    {
        CarbidRun c => p => Pictures.Carbid(p, c, _aim),
        GolfRun g when ActivityCourse.Hole(_system.Data, g) is { } hole => p => Pictures.Golf(p, g, hole, _aim),
        PenaltyRun => p => Pictures.Penalty(p, _aim),
        CarillonRun c => p => Pictures.Carillon(p, c),
        FishingRun => p => Pictures.Fishing(p, _cues, this),
        PancakeRun pancake => p => Pictures.Pancake(p, pancake, _cues, this),
        ClimbRun c => p => Pictures.Climb(p, c),
        SwimRun s => p => Pictures.Swim(p, s),
        SkiRun s => p => Pictures.Ski(p, s),
        FierljepRun f => p => SportPictures.Fierljep(p, f),
        HerdRun h => p => SportPictures.Arrow(p, h.CowX - _focusX, h.CowY - _focusY),
        CheckpointRun { Next: { } next } => p => Pictures.Arrow(p, next.X - _focusX, next.Y - _focusY),
        _ => null,
    };

    internal string Label(string key) => T("activitiesui." + key);
}
