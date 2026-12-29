namespace Gde.Football;

public enum DirectorMode { Auto, Player, Tv, High }

/// <summary>When the camera cuts by itself (game/js/footballcam.js CUTS): never, on a dead ball, or as on television.</summary>
public enum CameraCuts { Off, DeadBall, Broadcast }

public enum Shot { Player, High, Side, Wide, Goal, Celebration, Corner, Kickoff, Penalty, Replay }

/// <summary>Camera in pitch coordinates: x across, y along, z up; fov in degrees.</summary>
public readonly record struct CameraPose(double X, double Y, double Z, double AtX, double AtY, double AtZ, double Fov);

/// <summary>A moment of play for the replay: ball (x, y, z) and x, y, heading per player.</summary>
public sealed record ReplayFrame(double Time, float[] Ball, float[] Players);

/// <summary>
/// The television direction (game/js/voetbalregie.js), per screen. In the automatic mode the camera only changes on a
/// dead ball; a goal is replayed. It reads what happened (cues) and never touches the match.
/// </summary>
public sealed class Director
{
    public const double RecordInterval = 1.0 / 15, Keep = 12, BeforeGoal = 5, AfterGoal = 1.2;
    private readonly Queue<ReplayFrame> _recording = new();
    private ReplayFrame[]? _replay;
    private double _time, _lastRecord = -1, _hold, _replayAt = double.PositiveInfinity, _replayTime;
    private Shot _forced;

    /// <summary>The player's own setting; presentation, the same for every match on this screen.</summary>
    public static CameraCuts Cuts { get; set; } = CameraCuts.DeadBall;

    public DirectorMode Mode { get; private set; }
    public Shot Shot { get; private set; }
    public bool Replaying => _replay is not null;

    /// <summary>Seconds the referee still holds up a card, and whether it is the red one.</summary>
    public double CardSeconds { get; private set; }
    public bool RedCard { get; private set; }

    public void NextMode() => Mode = (DirectorMode)(((int)Mode + 1) % 4);

    private void Force(Shot shot, double seconds) => (_forced, _hold) = (shot, seconds);

    /// <summary>A call of the match, as in the activity cues (goal, penalty, corner, kickoff, halftime, fulltime).</summary>
    public void On(string call)
    {
        if (call is "yellow" or "red") (CardSeconds, RedCard) = (2.5, call == "red");
        if (Cuts == CameraCuts.Off || Mode == DirectorMode.Player && call != "goal") return;
        switch (call)
        {
            case "goal":
                if (Mode != DirectorMode.Player) Force(Shot.Goal, 1.6);
                _replayAt = _time + AfterGoal;
                break;
            case "penalty": Force(Shot.Penalty, 3); break;
            case "corner": Force(Shot.Corner, 2.5); break;
            case "kickoff": Force(Shot.Kickoff, 1.5); break;
            case "halftime" or "fulltime": Force(Shot.Wide, 5); break;
            case "shot" when Mode == DirectorMode.Tv || Cuts == CameraCuts.Broadcast: Force(Shot.Goal, 1.6); break;
        }
    }

    public bool WantsFrame => _replay is null && _time - _lastRecord >= RecordInterval;

    public void Record(float[] ball, float[] players)
    {
        _lastRecord = _time;
        _recording.Enqueue(new ReplayFrame(_time, ball, players));
        while (_recording.Count > 0 && _recording.Peek().Time < _time - Keep) _recording.Dequeue();
    }

    /// <summary>Advance; returns the recorded frame to draw instead of the live one during a replay.</summary>
    public ReplayFrame? Tick(double dt)
    {
        _time += dt;
        _hold -= dt;
        CardSeconds = Math.Max(0, CardSeconds - dt);
        if (_replay is null && _time >= _replayAt)
        {
            var from = _replayAt - AfterGoal - BeforeGoal;
            _replayAt = double.PositiveInfinity;
            var clip = _recording.Where(f => f.Time >= from).ToArray();
            if (clip.Length > 1) (_replay, _replayTime) = (clip, clip[0].Time);
        }
        if (_replay is not null)
        {
            _replayTime += dt * 0.7; // a touch slower than it happened
            if (_replayTime > _replay[^1].Time) _replay = null;
        }
        if (_replay is not null)
        {
            // first along the touchline, then from behind the goal
            var done = (_replayTime - _replay[0].Time) / Math.Max(0.1, _replay[^1].Time - _replay[0].Time);
            Shot = done < 0.6 ? Shot.Side : Shot.Goal;
            var i = 0;
            while (i < _replay.Length - 1 && _replay[i + 1].Time <= _replayTime) i++;
            return _replay[i];
        }
        if (_hold > 0) Shot = _forced;
        else if (_forced == Shot.Goal && _hold > -1.6) Shot = Mode == DirectorMode.Player ? Shot.Player : Shot.Celebration;
        else Shot = Mode switch { DirectorMode.Tv => Shot.Side, DirectorMode.High => Shot.High, _ => Shot.Player };
        return null;
    }

    /// <summary>The camera of the current shot. Length and width of the pitch, the ball and the own player.</summary>
    public CameraPose Pose(double length, double width, double ballX, double ballY, double mineX, double mineY)
    {
        double halfLength = length / 2, halfWidth = width / 2;
        var scale = length > 60 ? 1.55 : 1;
        double Sign(double v) => v < 0 ? -1 : 1;
        switch (Shot)
        {
            case Shot.High:
                return new(ballX * 0.4, Math.Clamp(ballY - 12 * scale, -halfLength - 8 * scale, halfLength - 6 * scale), 30 * scale,
                    ballX * 0.6, Math.Clamp(ballY + 4 * scale, -halfLength, halfLength), 0, 56);
            case Shot.Side:
                return new(halfWidth + 15 * scale, Math.Clamp(ballY * 0.85, -(halfLength - 10 * scale), halfLength - 10 * scale), 9.5 * scale,
                    ballX * 0.3, ballY * 0.95, 0.8, 50);
            case Shot.Wide or Shot.Kickoff:
                return new(halfWidth + 24 * scale, Math.Sin(_time * 0.18) * halfLength * 0.18, 17 * scale, 0, 0, 0, 54);
            case Shot.Goal:
                return new(Math.Clamp(ballX * 0.3, -4, 4), Sign(ballY) * (halfLength + 4.5 * (length > 60 ? 1.3 : 1)), 2.7, ballX * 0.55, ballY, 0.9, 48);
            case Shot.Corner:
                return new(Sign(ballX) * (halfWidth + 5 * scale), Sign(ballY) * (halfLength + 7 * scale), 4.2, 0, Sign(ballY) * (halfLength - 10), 1.2, 52);
            case Shot.Penalty:
                return new(2.5, ballY - Sign(ballY) * 9, 2.6, 0, Sign(ballY) * halfLength, 1, 50);
            case Shot.Celebration:
                return new(mineX + (mineX >= 0 ? -3 : 3), mineY + (mineY >= 0 ? -4 : 4), 2.1, mineX, mineY, 1.35, 40);
            default:
                var small = length < 60;
                double x = ballX * 0.45 + mineX * 0.55, y = ballY * 0.45 + mineY * 0.55;
                return new(x, y - (small ? 13 : 19), small ? 9 : 13, x, y + 4, 0, 62);
        }
    }
}
