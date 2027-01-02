using Gde.Core;
using Gde.Economy;
using Gde.Game.Multiplayer;
using Gde.Net;
using Gde.SideJobs;
using Gde.Story;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// The parts of the play bot for a shared session (scripts/qa/samen_qa.mjs): "qa-story" plays the main line,
/// "qa-mate" joins and follows whoever plays it, "qa-side" does side jobs and outings, "qa-chaos" causes trouble.
/// Every part works for a guest: it walks and drives there, it never jumps. With --qa-state a line with the
/// state goes into the log every few seconds, and questions from the others are answered with yes.
/// </summary>
public partial class Main
{
    private const double QaStateSeconds = 5, QaDriveFrom = 250, QaCarSearch = 80;
    private double _qaStateAt, _qaAskedSince = double.NaN;
    private VotePanel? _qaVotes;
    private bool _qaWasGuest;
    private int _qaCreatorSeen;
    private string _qaAsked = "";

    private double QaLeft => _botSeconds2 - _botClock - 5;

    private IEnumerable<bool> QaPart(string part) => part switch
    {
        "qa-story" => QaStory(), "qa-mate" => QaMate(), "qa-side" => QaSide(), "qa-chaos" => QaChaos(), _ => [],
    };

    // the state line, the questions of the others and the connection
    private void QaFrame()
    {
        if (!_botArgs.ContainsKey("--qa-state") || !_ready) return;
        _qaVotes ??= GetChildren().OfType<VotePanel>().FirstOrDefault();
        if (_qaVotes?.AskedText is { Length: > 0 } asked)
        {
            if (double.IsNaN(_qaAskedSince) || asked != _qaAsked)
            {
                (_qaAsked, _qaAskedSince) = (asked, _botClock);
                GD.Print($"qa {_botClock:0.0} vraag: {asked.ReplaceLineEndings(" ")}");
            }
            // long enough to be on the film
            else if (_botClock - _qaAskedSince > 2.5)
            {
                // "the world stands still, play on?" only takes a no
                var yes = !_qaVotes.AskedOnlyNo;
                _qaVotes.Answer(yes);
                GD.Print($"qa {_botClock:0.0} antwoord: {(yes ? "ja" : "nee")}");
                _qaAskedSince = double.NaN;
            }
        }
        else _qaAskedSince = double.NaN;
        if (_botArgs.ContainsKey("--join"))
        {
            if (_qaWasGuest && !Guest) Found(BotSeverity.Fault, "multiplayer", $"no longer a guest: role {_lan?.Role}, {_lan?.Message?.Id}");
            _qaWasGuest = Guest;
        }
        if (_botClock < _qaStateAt) return;
        _qaStateAt = _botClock + QaStateSeconds;
        foreach (var field in typeof(Main).GetFields(System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic))
            // the loading screen is kept after it is freed, and only looked at through Covered
            if (field.Name != nameof(_cover) && field.GetValue(this) is GodotObject thing && !IsInstanceValid(thing)) Found(BotSeverity.Fault, "freed", field.Name);
        // a newcomer is asked who they are; the bot skips that once it has been on the film for a state line
        if (GetTree().Root.FindChildren("*", "", true, false).OfType<Gde.Game.Wardrobe.CreatorScreen>().FirstOrDefault(c => c.IsVisibleInTree()) is { } creator)
        {
            if (++_qaCreatorSeen > 1)
                creator.FindChildren("*", "Button", true, false).OfType<Button>().FirstOrDefault(b => b.Text == T("wardrobeui.creator.skip"))?.EmitSignal(BaseButton.SignalName.Pressed);
            GD.Print($"qa {_botClock:0.0} screen: creator ({(_qaCreatorSeen > 1 ? "skipped" : "open")})");
        }
        else _qaCreatorSeen = 0;
        var run = _session.Story.MissionOf(Me);
        var mission = run is null ? "-" : $"{run.Step.Id}/{run.Stage}";
        var (money, stars, hour, title, goal) = (0L, 0, 0.0, "", "");
        if (Guest && _lan!.Guest!.TryGetStatus(out var status))
            (money, stars, hour, title, goal) = (status.Money, status.Stars, status.Hour, status.Title,
                status.Target is { } t ? $"{t.X:0},{t.Y:0}" : "-");
        var names = new List<PlayerView>();
        _lan?.CopyPlayers(names);
        var others = string.Join(" ", names.Where(p => p.Id != Me && p.Connected)
            .Select(p => $"{_lan!.NameOf(p.Id)}@{p.Position.X:0},{p.Position.Y:0}"));
        GD.Print($"qa {_botClock:0.0} staat: me={Me.Value} rol={_lan?.Role} pos={FocusX:0},{FocusY:0},{FocusZ:0.0} auto={(QaCar(out _) ? 1 : 0)} " +
                 $"missie={mission} stap={_session.Story.CurrentStep(Me)?.Id} doel={goal} titel={title} geld={money} sterren={stars} uur={hour:0.0} " +
                 $"werk={_session.SideJobs.RunOf(Me) is not null} uitje={_session.Activities.ActivityOf(Me)} fps={Engine.GetFramesPerSecond():0} " +
                 $"mem={OS.GetStaticMemoryUsage() / 1048576} anderen=[{others}]");
    }

    // ---- travel

    // where the own car is and how it moves, or false on foot
    private bool QaCar(out (double X, double Y, double Heading, double Speed) car)
    {
        car = default;
        if (Guest)
        {
            if (!_lan!.Guest!.TryGetMyVehicle(out var mine)) return false;
            car = (mine.Position.X, mine.Position.Y, mine.Heading, mine.Speed);
            return true;
        }
        if (MyVehicle is not { } own) return false;
        car = (own.X, own.Y, own.Heading, own.Speed);
        return true;
    }

    private IEnumerable<bool> QaTap(Key key)
    {
        BotKey(key, true);
        foreach (var f in Wait(0.12)) yield return f;
        BotKey(key, false);
        yield return true;
    }

    // walks to the nearest parked car and gets in
    private IEnumerable<bool> QaEnter()
    {
        if (QaCar(out _) || !Guest) yield break;
        if (!_lan!.Guest!.TryGetVehicleNear(FocusX, FocusY, out var near, QaCarSearch)) yield break;
        foreach (var f in WalkTo(near.Position, 3, true)) yield return f;
        if (!_lan.Guest.TryGetVehicleNear(FocusX, FocusY, out near, 6)) yield break;
        Send(new EnterVehicle(Me, near.Id));
        foreach (var f in Wait(1.5)) yield return f;
        if (!QaCar(out _)) Found(BotSeverity.Warning, "vehicle", near.Spec);
    }

    private IEnumerable<bool> QaLeaveCar()
    {
        ReleaseDriving();
        for (var until = _botClock + 8; _botClock < until && QaCar(out var car) && Math.Abs(car.Speed) > 0.3;)
        {
            ReleaseDriving();
            Hold(car.Speed > 0 ? "vehicle_brake" : "vehicle_gas");
            yield return true;
        }
        ReleaseAll();
        if (QaCar(out _)) Send(new ExitVehicle(Me));
        foreach (var f in Wait(1)) yield return f;
    }

    private IEnumerable<bool> QaDrive(List<Point> path, double most)
    {
        var (next, still, reverseUntil, bumps) = (0, 0.0, 0.0, 0);
        var goal = path[^1];
        var until = Math.Min(_botClock + most, _botSeconds2 - 5);
        while (_botClock < until && QaCar(out var car))
        {
            if (!_ready) { yield return true; continue; }
            if (Square(goal.X - car.X, goal.Y - car.Y) < 144) break;
            while (next < path.Count - 1 && Square(path[next].X - car.X, path[next].Y - car.Y) < 81) next++;
            var turn = Math.IEEERemainder(Math.Atan2(path[next].Y - car.Y, path[next].X - car.X) - car.Heading, Math.Tau);
            var backing = _botClock < reverseUntil;
            var wanted = Math.Abs(turn) > 0.8 ? 4 : Math.Abs(turn) > 0.3 ? 7 : 12;
            ReleaseDriving();
            if (backing) Hold("vehicle_brake");
            else if (car.Speed < wanted) Hold("vehicle_gas");
            else if (car.Speed > wanted + 1) Hold("vehicle_brake");
            var steer = Math.Clamp((backing ? -turn : turn) * 2, -1, 1);
            if (Math.Abs(steer) > 0.02) Hold(steer > 0 ? "vehicle_right" : "vehicle_left", Math.Abs(steer));
            still = Math.Abs(car.Speed) < 0.5 && !backing ? still + _botDelta : 0;
            if (still > 4)
            {
                (still, reverseUntil) = (0, _botClock + 1.5);
                if (++bumps > 4)
                {
                    Found(BotSeverity.Note, "stuck", $"auto op {car.X:0}, {car.Y:0}, doel {goal.X:0}, {goal.Y:0}");
                    break;
                }
            }
            yield return true;
        }
        ReleaseDriving();
    }

    // the router knows nothing of the private garage: out of the bay to the aisle, along it and through the door
    private IEnumerable<bool> QaLeaveGarage()
    {
        if (!QaCar(out var car) || !HomeGaragePlan.Inside(car.X, car.Y)) yield break;
        var (ox, oy) = HomeGaragePlan.At(0, 0);
        var (ux, uy) = HomeGaragePlan.At(1, 0);
        var along = (car.X - ox) * (ux - ox) + (car.Y - oy) * (uy - oy);
        // the door is straight across from the bay of the story (along 30), 20 m from the west wall
        const double Aisle = 9.25, DoorAlong = 28.5;
        foreach (var (a, b) in new[] { (along, Aisle), (DoorAlong, Aisle), (DoorAlong, 16.0), (DoorAlong, 27.0) })
        {
            var (x, y) = HomeGaragePlan.At(a, b);
            foreach (var f in QaSteer(new Point(x, y), 2.5, 25)) yield return f;
        }
        GD.Print($"qa {_botClock:0.0} out of the garage: {(QaCar(out car) && !HomeGaragePlan.Inside(car.X, car.Y) ? "yes" : "no")}");
    }

    // slowly to one spot close by, backing up when it lies behind or the car stands against something
    private IEnumerable<bool> QaSteer(Point to, double reach, double most)
    {
        var (still, reverseUntil) = (0.0, 0.0);
        for (var until = _botClock + most; _botClock < until && QaCar(out var car) && Square(to.X - car.X, to.Y - car.Y) > reach * reach;)
        {
            var turn = Math.IEEERemainder(Math.Atan2(to.Y - car.Y, to.X - car.X) - car.Heading, Math.Tau);
            var backing = _botClock < reverseUntil || Math.Abs(turn) > 2.2;
            // backwards the tail has to point at the spot
            if (Math.Abs(turn) > 2.2) turn = Math.IEEERemainder(turn + Math.PI, Math.Tau);
            ReleaseDriving();
            if (backing) { if (car.Speed > -2) Hold("vehicle_brake"); }
            else if (car.Speed < 2.5) Hold("vehicle_gas");
            else if (car.Speed > 3.5) Hold("vehicle_brake");
            var steer = Math.Clamp((backing ? -turn : turn) * 2, -1, 1);
            if (Math.Abs(steer) > 0.02) Hold(steer > 0 ? "vehicle_right" : "vehicle_left", Math.Abs(steer));
            still = Math.Abs(car.Speed) < 0.3 ? still + _botDelta : 0;
            if (still > 2) (still, reverseUntil) = (0, _botClock + 1.2);
            yield return true;
        }
        ReleaseDriving();
    }

    // there as a player goes: far by car, the rest on foot
    private IEnumerable<bool> QaGo(WorldPos to, double reach)
    {
        // the own home is a screen of its own: nobody walks anywhere from there
        if (_room is { Open: true })
        {
            _room.Close();
            foreach (var f in Wait(2)) yield return f;
        }
        // far away from inside a house: out through the door first
        if (Square(to.X - FocusX, to.Y - FocusY) > 900 && _interiors?.FloorAt(FocusX, FocusY) is not null)
        {
            Send(new Gde.Interiors.LeaveFlat(Me));
            Send(new Gde.Interiors.LeaveBuilding(Me));
            foreach (var f in Wait(3)) yield return f;
        }
        if (Square(to.X - FocusX, to.Y - FocusY) > QaDriveFrom * QaDriveFrom || QaCar(out _))
        {
            foreach (var f in QaEnter()) yield return f;
            foreach (var f in QaLeaveGarage()) yield return f;
            if (QaCar(out var car))
            {
                var path = new List<Point>();
                foreach (var f in Route(new Point(car.X, car.Y), new Point(to.X, to.Y), TravelMode.Car, path)) yield return f;
                if (path.Count >= 2) foreach (var f in QaDrive(path, 240)) yield return f;
                else Found(BotSeverity.Note, "noroute", $"auto {car.X:0}, {car.Y:0} > {to.X:0}, {to.Y:0}");
                foreach (var f in QaLeaveCar()) yield return f;
            }
        }
        if (QaLeft > 0) foreach (var f in WalkTo(to, reach)) yield return f;
    }

    // ---- the story

    private IEnumerable<bool> QaStory()
    {
        var (key, since, tries) = ("", 0.0, 0);
        while (QaLeft > 0)
        {
            var run = _session.Story.MissionOf(Me);
            if (run is null)
            {
                var step = _session.Story.CurrentStep(Me);
                _botActivity = T("playbot.activity.mission") + " " + step?.Id;
                if (step?.Start is not { } start || step.Kind != StepKind.Mission)
                {
                    // the opening, scenes and the small steps between missions: to the marker and press
                    foreach (var f in QaAct(StageKind.Goto)) yield return f;
                    foreach (var f in QaTap(Key.Enter)) yield return f;
                    continue;
                }
                GD.Print($"qa {_botClock:0.0} to the start of {step.Id} ({start.X:0}, {start.Y:0})");
                foreach (var f in QaGo(new WorldPos(start.X, start.Y), Math.Max(2, start.Radius * 0.6))) yield return f;
                _botEvents.Clear();
                Send(new StartMission(Me, step.Id));
                foreach (var f in Wait(4)) yield return f;
                if (_session.Story.MissionOf(Me) is null && !_session.Story.IsDone(Me, step.Id))
                {
                    Found(BotSeverity.Warning, "mission", $"{step.Id} does not start at {FocusX:0}, {FocusY:0}: {_session.Story.Missing(Me)} {string.Join("; ", _botEvents.Distinct())}");
                    if (++tries >= 3) foreach (var f in Wait(30)) yield return f;
                }
                else
                {
                    Done("story");
                    tries = 0;
                }
                continue;
            }
            var now = $"{run.Step.Id}/{run.Stage}";
            _botActivity = T("playbot.activity.mission") + " " + now;
            if (now != key)
            {
                GD.Print($"qa {_botClock:0.0} fase {now} ({run.Current.Kind})");
                (key, since) = (now, _botClock);
            }
            else if (_botClock - since > 150)
            {
                Found(BotSeverity.Warning, "mission", $"the bot cannot get past {now} ({run.Current.Kind})");
                Send(new LeaveMission(Me));
                (key, since) = ("", _botClock);
                foreach (var f in Wait(3)) yield return f;
                continue;
            }
            foreach (var f in QaAct(run.Current.Kind)) yield return f;
        }
    }

    // one move on the running stage: to the marker, press, choose
    private IEnumerable<bool> QaAct(StageKind kind)
    {
        // a host or a solo player has no status from elsewhere: the story knows where the step wants them
        var goal = Guest ? _lan!.Guest!.TryGetStatus(out var status) ? status.Target : null : StoryGoal().Goal;
        if (goal is { } to && Square(to.X - FocusX, to.Y - FocusY) > 9)
            foreach (var f in QaGo(to, 2)) yield return f;
        if (kind == StageKind.Choice) foreach (var f in QaTap(Key.Key1)) yield return f;
        else
        {
            foreach (var f in QaTap(Key.E)) yield return f;
            if (kind == StageKind.Hold) Send(new HurryStoryHold(Me));
        }
        foreach (var f in Wait(2)) yield return f;
    }

    // joins the mission of whoever plays the story (the questions are answered in QaFrame) and keeps close
    private IEnumerable<bool> QaMate()
    {
        var names = new List<PlayerView>();
        var leader = _botArgs.GetValueOrDefault("--qa-follow") ?? "verhaal";
        while (QaLeft > 0)
        {
            _botActivity = "with " + leader;
            // "Zit je vast?" comes up over a follower too, and would stay for the rest of the run
            if (_sheet?.Visible ?? false) _sheet.Close();
            if (_session.Story.MissionOf(Me) is { } run)
            {
                Done("story");
                foreach (var f in QaAct(run.Current.Kind)) yield return f;
                continue;
            }
            _lan?.CopyPlayers(names);
            var found = names.Where(p => p.Id != Me && p.Connected && _lan!.NameOf(p.Id) == leader).ToList();
            if (found.Count > 0 && Square(found[0].Position.X - FocusX, found[0].Position.Y - FocusY) > 36)
                foreach (var f in QaGo(found[0].Position, 4)) yield return f;
            foreach (var f in Wait(2)) yield return f;
        }
    }

    // ---- side jobs and outings, the nearest first

    private IEnumerable<bool> QaSide()
    {
        var todo = new List<(string Id, WorldPos At, bool Job)>();
        foreach (var activity in _session.Activities.Data.All)
            if (_activities?.SpotOf(activity.Id) is { } spot) todo.Add((activity.Id, spot, false));
        foreach (var (id, job) in _session.SideJobs.Data.Jobs) todo.Add((id, job.Start, true));
        while (QaLeft > 0 && todo.Count > 0)
        {
            var (id, at, isJob) = todo.MinBy(t => Square(t.At.X - FocusX, t.At.Y - FocusY));
            todo.Remove((id, at, isJob));
            _botActivity = T(isJob ? "playbot.activity.job" : "playbot.activity.outing") + " " + id;
            GD.Print($"qa {_botClock:0.0} to {_botActivity} ({at.X:0}, {at.Y:0})");
            foreach (var f in QaGo(at, 2)) yield return f;
            if (QaLeft <= 0) yield break;
            _botEvents.Clear();
            if (isJob) Send(new StartJobCommand(Me, id));
            else _activities!.Start(id);
            foreach (var f in Wait(4)) yield return f;
            var runs = isJob ? _session.SideJobs.RunOf(Me) is not null : _session.Activities.RunOf(Me) is not null;
            Done(isJob ? "jobs" : "activities");
            if (!runs) Found(BotSeverity.Note, isJob ? "job" : "activity", $"{id} op {FocusX:0}, {FocusY:0}: {string.Join("; ", _botEvents.Distinct())}");
            else foreach (var f in Mash(20)) yield return f;
            CloseScreens();
            if (isJob) Send(new StopJobCommand(Me));
            else Send(new Gde.Activities.QuitActivity(Me));
            foreach (var f in Wait(2)) yield return f;
        }
    }

    // ---- trouble

    private IEnumerable<bool> QaChaos()
    {
        while (QaLeft > 0)
        {
            _botActivity = "chaos rijden";
            foreach (var f in QaEnter()) yield return f;
            for (var until = _botClock + 40; _botClock < until && QaLeft > 0 && QaCar(out _);)
            {
                ReleaseDriving();
                Hold("vehicle_gas");
                Hold(_botChoice.Next(2) == 0 ? "vehicle_left" : "vehicle_right", _botChoice.NextDouble() * 0.6);
                if (_botChoice.Next(4) == 0) BotKey(Key.H, true);
                foreach (var f in Wait(0.5 + _botChoice.NextDouble())) yield return f;
                BotKey(Key.H, false);
                if (QaCar(out var car) && Math.Abs(car.Speed) < 1)
                {
                    ReleaseDriving();
                    Hold("vehicle_brake");
                    foreach (var f in Wait(2)) yield return f;
                }
            }
            foreach (var f in QaLeaveCar()) yield return f;
            _botActivity = "chaos te voet";
            for (var i = 0; i < 20 && QaLeft > 0; i++)
            {
                _cameraYaw = _botChoice.NextDouble() * Math.Tau;
                Hold("foot_forward");
                Hold("foot_run");
                foreach (var f in Wait(0.8)) yield return f;
                Hold("foot_attack");
                foreach (var f in Wait(0.3)) yield return f;
                Release("foot_attack");
            }
            ReleaseAll();
            if (QaLeft <= 0) yield break;
            foreach (var f in Fuzz()) yield return f;
            CloseScreens();
        }
    }
}
