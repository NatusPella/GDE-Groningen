using Gde.Activities;
using Gde.Football;
using Gde.Ui;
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
                yield return c.WindForce < 1 ? T("activitiesui.calm") : F(c.Wind.V > 0 ? "activitiesui.wind_right" : "activitiesui.wind_left", c.WindForce);
                break;
            case GolfRun golf when ActivityCourse.Hole(_system.Data, golf) is { } hole:
                yield return F("activitiesui.hole", golf.Hole + 1, hole.Par, golf.Strokes);
                var lie = golf.Strokes == 0 ? hole.Tee : golf.Lie;
                yield return F("activitiesui.distance", Math.Sqrt(Math.Pow(hole.Target.X - lie.X, 2) + Math.Pow(hole.Target.Y - lie.Y, 2)));
                if (golf is DiscGolfRun) yield return T($"activitiesui.disc.{_aim.Disc}");
                if (golf is PitchPuttRun putt)
                {
                    yield return F("activitiesui.club", T("activitiesui.club." + putt.Club), T("activitiesui.loft." + (int)_aim.Loft), WindText(golf.Hole));
                    if (!putt.MyTurn) yield return T("activitiesui.wait_turn");
                }
                break;
            case MidgetRun midget:
                yield return F("activitiesui.hole", midget.Lane + 1, midget.Current.Par, midget.Strokes);
                break;
            case RangeRun range:
                yield return F("activitiesui.shots", Math.Min(range.Thrown + 1, RangeRun.Balls), RangeRun.Balls);
                yield return F("activitiesui.flag", range.Flag);
                yield return F("activitiesui.club", T("activitiesui.club.iron"), T("activitiesui.loft." + (int)_aim.Loft), WindText(range.Thrown));
                break;
            case SjoelRun s:
                yield return F("activitiesui.stones", Math.Min(s.Taken + 1, SjoelRun.Stones), SjoelRun.Stones);
                yield return F("activitiesui.gates", s.In(0), s.In(1), s.In(2), s.In(3));
                break;
            case PenaltyRun p:
                yield return F("activitiesui.shots", Math.Min(p.Taken + 1, 5), 5);
                break;
            case BridgeRun bridges:
                yield return F("activitiesui.bridge", Math.Min(bridges.Passed + 1, bridges.Total), bridges.Total, (int)bridges.Jelle);
                break;
            case FjordRun fjord:
                yield return F("activitiesui.shift", (int)Math.Ceiling(Math.Max(0, fjord.Left)), fjord.Served, fjord.Wrong, fjord.Lost);
                yield return fjord.Queue.Count > 0 && fjord.Queue[0].Arrived ? F("activitiesui.order", Snacks(fjord.Queue[0].Order)) : T("activitiesui.waiting_customer");
                yield return F("activitiesui.tray", Snacks(fjord.Tray));
                break;
            case CheckpointRun race:
                // the running time is the clock of the card
                if (race.Time <= 0) yield return T("activitiesui.ready");
                yield return F("activitiesui.checkpoint", race.Passed, race.Total);
                if (race.Next is { } next)
                    yield return F("activitiesui.distance", Math.Sqrt(Math.Pow(next.X - _focusX, 2) + Math.Pow(next.Y - _focusY, 2)));
                if (_restart.Share > 0) yield return F("activitiesui.restarting", RestartHold.Dots(_restart.Share));
                else if (race.Time is > 0 and < 12) yield return T("activitiesui.restart");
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
            // the medals to aim for and one hint at a time (game/js/skatebikehud.js)
            case SkateBikeRun ride when def.Medals is [var bronze, var silver, var gold]:
                yield return F("activitiesui.medals", bronze, silver, gold);
                yield return T(ride.Score < bronze ? "activitiesui.skatebike.hint.jump" : ride.Score < silver ? "activitiesui.skatebike.hint.grab" : "activitiesui.skatebike.hint.combo");
                break;
            case WheelRun:
                yield return T("activitiesui.wheel");
                if (_wheel.Riding is { } seat) yield return F("activitiesui.wheel.height", seat.Lap, seat.Metres);
                break;
            case FierljepRun vault:
                yield return F("activitiesui.vault", Math.Min(vault.Attempt + 1, FierljepRun.Attempts), FierljepRun.Attempts, vault.Best, vault.Jelle);
                break;
            case DrillRun drill:
                yield return T($"activitiesui.drill.{(int)drill.Drill}");
                yield return drill.Drill switch
                {
                    Gde.Football.Attribute.Shot or Gde.Football.Attribute.Pass => F("activitiesui.drill_taken", drill.Taken, drill.Marks.Count),
                    Gde.Football.Attribute.Stamina => F("activitiesui.drill_stamina", HudText.BlockText(drill.Stamina)),
                    Gde.Football.Attribute.Defend => F("activitiesui.drill_through", drill.Through),
                    _ => F("activitiesui.time", ActivityFormat.Time(drill.Time)),
                };
                break;
            case FishingRun fishing:
                var box = fishing.Box;
                yield return F("activitiesui.tackle", T("activities.tackle.rod." + Tackle.Rods[box.Rod].Id),
                    box.Bait is { } bait ? $"{T("activities.tackle.bait." + bait)} ({box.BaitLeft})" : T("activitiesui.no_bait"));
                break;
            case ClosestRun closest:
                yield return F("activitiesui.shots", Math.Min(closest.Thrown + 1, 3), 3);
                yield return T($"activitiesui.disc.{_aim.Disc}");
                break;
            case HerdRun herd:
                yield return F("activitiesui.herd", Math.Sqrt(Math.Pow(herd.CowX - herd.HomeX, 2) + Math.Pow(herd.CowY - herd.HomeY, 2)));
                break;
        }
    }

    private ulong _kickoff, _onPitch;

    // three, two, one before the first kickoff (footballkickoffui.js)
    private string? Countdown(SceneFrame frame)
    {
        var now = Godot.Time.GetTicksMsec();
        // the scoreboard was away for a while: a new match
        if (now - _onPitch > 2000) _kickoff = now;
        _onPitch = now;
        if (frame.Value > 1 || frame.ScoreA + frame.ScoreB > 0) return null;
        var left = 3 - (int)((now - _kickoff) / 500);
        return left > 0 ? left.ToString(System.Globalization.CultureInfo.InvariantCulture) : null;
    }

    /// <summary>The scoreboard of a game that stands in the world, the same for the host and a guest.</summary>
    private IEnumerable<string> FrameStatus()
    {
        var frame = _frame;
        switch (frame.Kind)
        {
            case SceneKind.Football:
                if (Countdown(frame) is { } count) yield return count;
                yield return F("activitiesui.match", frame.ScoreA, frame.ScoreB, (int)frame.Value, ActivityFormat.Time(frame.Time));
                break;
            case SceneKind.Padel:
                yield return F("activitiesui.padel", frame.ScoreA, frame.ScoreB);
                yield return F("activitiesui.points", Point((int)frame.Value / 16), Point((int)frame.Value % 16));
                break;
            case SceneKind.Skate:
                yield return F("activitiesui.skate", frame.ScoreA, frame.ScoreB, (int)frame.Value, ActivityFormat.Time(frame.Time));
                break;

            case SceneKind.Bumper:
                yield return F("activitiesui.bumper", frame.ScoreA, ActivityFormat.Time(frame.Time));
                break;
            case SceneKind.Regatta:
                if (frame.Activity == "skutsje" && frame.Marks.Count > RegattaArena.Laps)
                    yield return F("activitiesui.sailing_gate", Math.Min(frame.ScoreA, frame.Marks.Count), frame.Marks.Count);
                else yield return F("activitiesui.sailing_lap", Math.Min(frame.ScoreA, RegattaArena.Laps), RegattaArena.Laps);
                // the bridge strip of the sprint (game/js/pg_skutsje_brug.js)
                if (frame.ScoreB > 0)
                {
                    var (metres, seconds) = (frame.ScoreB - 1, Math.Max(1, (int)Math.Round(frame.BallZ)));
                    yield return metres < 24 ? F("activitiesui.bridge_wait", seconds) : F("activitiesui.bridge_shut", metres, seconds);
                }
                break;
            case SceneKind.Dive when frame.Actors.Count > 0:
                yield return F("activitiesui.dive", frame.Actors[0].Z, HudText.BlockText(frame.Value));
                break;
            case SceneKind.Race:
                if (frame.Time <= 0) yield return T("activitiesui.ready");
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
        SjoelRun s => p => Pictures.Sjoel(p, s, _aim),
        PenaltyRun => p => Pictures.Penalty(p, _aim),
        ClosestRun => p => Pictures.Closest(p, _system.Data.Courses.Discgolf[0], _aim),
        CarillonRun c => p => Pictures.Carillon(p, c),
        FishingRun => p => Pictures.Fishing(p, _cues, this),
        PancakeRun pancake => p => Pictures.Pancake(p, pancake, _cues, this),
        ClimbRun c => p => Pictures.Climb(p, c),
        SwimRun s => p => Pictures.Swim(p, s),
        SkiRun s => p => Pictures.Ski(p, s),
        FierljepRun f => p => SportPictures.Fierljep(p, f),
        HerdRun h => p => SportPictures.Arrow(p, h.CowX - _focusX, h.CowY - _focusY),
        DrillRun d => p => SportPictures.Drill(p, d),
        MidgetRun m => p => SportPictures.Midget(p, m, _aim),
        RangeRun r => p => SportPictures.Range(p, r, _aim),
        CheckpointRun { Next: { } next } => p => Pictures.Arrow(p, next.X - _focusX, next.Y - _focusY),
        _ => null,
    };

    private string Snacks(IEnumerable<int> items) => string.Join(", ", items.Select(i => T("activitiesui.snack." + FjordRun.Menu[i].Id)));

    private string WindText(int hole)
    {
        var (speed, _) = GolfStrike.WindOfHole(hole);
        return speed < 0.6 ? T("activitiesui.calm") : F("activitiesui.wind_speed", speed);
    }

    internal string Label(string key) => T("activitiesui." + key);
}
