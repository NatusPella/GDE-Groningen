using Gde.Activities;
using Gde.Football;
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
                var total = _system.Data.Courses.Routes[def.Route!].Points.Length * Math.Max(1, def.Laps);
                yield return race.Time <= 0 ? T("activitiesui.ready") : F("activitiesui.time", ActivityFormat.Time(race.Time));
                yield return F("activitiesui.checkpoint", race.Passed, total);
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
            case FootballRun { Arena: not null } football:
                var match = football.Match;
                yield return F("activitiesui.match", match.Score[0], match.Score[1], match.Half, ActivityFormat.Time(match.TimeLeft));
                break;
            case PadelRun padel:
                yield return F("activitiesui.padel", padel.Games[0], padel.Games[1]);
                break;
            case SkateRun skate:
                yield return F("activitiesui.skate", skate.Banked, skate.Chain, skate.Multiplier, ActivityFormat.Time(skate.TimeLeft));
                break;
            case SkateBikeRun bike:
                yield return F("activitiesui.time", ActivityFormat.Time(bike.TimeLeft));
                break;
            case ArenaRun { Arena: BumperArena fair } seat:
                yield return F("activitiesui.bumper", fair.Cars[seat.Seat].Score, ActivityFormat.Time(fair.TimeLeft));
                break;
            case ArenaRun { Arena: RegattaArena race } skipper:
                foreach (var boat in race.Boats)
                    if (boat.Skipper == skipper)
                        yield return F("activitiesui.sailing", boat.Lap + 1, RegattaArena.Laps, boat.Speed);
                break;
            case FierljepRun vault:
                yield return F("activitiesui.vault", Math.Min(vault.Attempt + 1, FierljepRun.Attempts), FierljepRun.Attempts, vault.Best, vault.Jelle);
                break;
            case HerdRun herd:
                yield return F("activitiesui.herd", Math.Sqrt(Math.Pow(herd.CowX - herd.HomeX, 2) + Math.Pow(herd.CowY - herd.HomeY, 2)));
                break;
        }
    }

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
        DiveRun d => p => Pictures.Dive(p, d),
        FootballRun { Arena: not null } f => p => SportPictures.Football(p, f),
        SkateRun s => p => SportPictures.Skate(p, s),
        SkateBikeRun s => p => SportPictures.SkateBike(p, s),
        FierljepRun f => p => SportPictures.Fierljep(p, f),
        HerdRun h => p => SportPictures.Arrow(p, h.CowX - _focusX, h.CowY - _focusY),
        ArenaRun { Arena: PadelArena padel } s => p => SportPictures.Padel(p, padel, s),
        ArenaRun { Arena: BumperArena fair } s => p => SportPictures.Bumper(p, fair, s),
        ArenaRun { Arena: RegattaArena race } s => p => SportPictures.Regatta(p, race, s),
        CheckpointRun { Next: { } next } => p => Pictures.Arrow(p, next.X - _focusX, next.Y - _focusY),
        _ => null,
    };

    internal string Label(string key) => T("activitiesui." + key);
}
