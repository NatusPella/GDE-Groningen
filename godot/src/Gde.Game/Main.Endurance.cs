using System.Diagnostics;
using System.Globalization;
using Gde.Core;
using Gde.Environment;
using Gde.Net;
using Godot;

namespace Gde.Game;

/// <summary>
/// The endurance part of the play bot (--playbot-parts=endurance, #1919): for --playbot-endurance=seconds of wall-clock
/// time it drives, walks, passes days, saves and loads and goes inside, over and over. After each round it returns to one
/// spot at one hour and measures there, so that samples compare. It writes duurtest.csv into the report directory;
/// scripts/release/endurance.mjs judges it. With others in the session the host does the same and the group answers its
/// votes (--qa-state); a guest, who may not jump, wanders and drives around the spot and measures there too.
/// </summary>
public partial class Main
{
    private const string EnduranceColumns =
        "kind,seconds,cycle,frames,frameP50Ms,frameP99Ms,frameMaxMs,processMs,physicsMs,workingSetMb,privateMb,managedMb,staticMb,objects,nodes,orphans,resources,gen2,gcPauseMs,gcMaxMs,players,day,hour";

    private static readonly WorldPos EnduranceHome = new(190, 30);

    private bool _endurance;
    private readonly List<double> _enduranceFrames = [];
    private double _enduranceProcess, _endurancePhysics;
    private int _enduranceCycle;
    // garbage collection as the game feels it: the pause that fell into one frame, without the collections of the test itself
    private double _gcSeen, _gcPlayed, _gcLongest;
    private readonly List<PlayerView> _enduranceOthers = [];

    private void EnduranceFrame()
    {
        if (!_endurance) return;
        var total = GC.GetTotalPauseDuration().TotalMilliseconds;
        _gcPlayed += total - _gcSeen;
        _gcLongest = Math.Max(_gcLongest, total - _gcSeen);
        _gcSeen = total;
    }

    private IEnumerable<bool> Endurance()
    {
        _endurance = true;
        _gcSeen = GC.GetTotalPauseDuration().TotalMilliseconds;
        var guest = Guest;
        var total = Number(_botArgs, "--playbot-endurance", 3600);
        var clock = Stopwatch.StartNew();
        var path = Path.Combine(_botDirectory, "duurtest.csv");
        File.WriteAllText(path, EnduranceColumns + "\n");
        double minute = 0, last = 0;
        for (_enduranceCycle = 1; clock.Elapsed.TotalSeconds < total; _enduranceCycle++)
        {
            // a long walk or ride is cut off, so that an hour holds some ten rounds and their rest samples
            var round = guest
                ? new[] { (Wander(), 150.0), (Rest(path, clock), 240) }
                :
                [
                    (Passing(3), 30.0), (Walks(), 90), (Rides(), 120), (Passing(13), 30), (SaveAndLoad(), 90), (OneVisit(), 90),
                    (Rest(path, clock), 90),
                ];
            foreach (var (chore, most) in round)
            {
                CloseScreens();
                var until = clock.Elapsed.TotalSeconds + most;
                foreach (var f in chore)
                {
                    // headless counts as a minimised window, which the game caps at a crawl
                    if (Engine.MaxFps != 60) Engine.MaxFps = 60;
                    var now = clock.Elapsed.TotalSeconds;
                    if (last > 0)
                    {
                        _enduranceFrames.Add((now - last) * 1000);
                        _enduranceProcess += Performance.GetMonitor(Performance.Monitor.TimeProcess) * 1000;
                        _endurancePhysics += Performance.GetMonitor(Performance.Monitor.TimePhysicsProcess) * 1000;
                    }
                    last = now;
                    if (now - minute >= 60)
                    {
                        minute = now;
                        Sample(path, "minute", now);
                    }
                    yield return f;
                    if (now >= until) break;
                }
                // a ride that was cut off leaves its car behind
                if (guest)
                {
                    if (QaCar(out _)) foreach (var f in QaLeaveCar()) yield return f;
                }
                else if (MyVehicle is { } left)
                {
                    ReleaseAll();
                    Send(new Gde.Vehicles.ExitVehicle(Me));
                    foreach (var f in Wait(1)) yield return f;
                    _session.Vehicles.Remove(left.Id);
                }
                if (clock.Elapsed.TotalSeconds >= total) break;
            }
            Done("endurance");
            GD.Print($"playbot {_botClock:0}: endurance round {_enduranceCycle}, {clock.Elapsed.TotalMinutes:0} min");
        }
        File.AppendAllText(path, $"end,{clock.Elapsed.TotalSeconds.ToString("0", CultureInfo.InvariantCulture)}\n");
    }

    private void Sample(string path, string kind, double seconds)
    {
        var process = Process.GetCurrentProcess();
        var frames = _enduranceFrames;
        frames.Sort();
        double At(double q) => frames.Count == 0 ? 0 : frames[(int)Math.Min(frames.Count - 1, q * frames.Count)];
        var n = Math.Max(1, frames.Count);
        var values = new double[]
        {
            seconds, _enduranceCycle, frames.Count, At(0.5), At(0.99), At(1), _enduranceProcess / n, _endurancePhysics / n,
            process.WorkingSet64 / 1048576.0, process.PrivateMemorySize64 / 1048576.0, GC.GetTotalMemory(false) / 1048576.0,
            OS.GetStaticMemoryUsage() / 1048576.0, Performance.GetMonitor(Performance.Monitor.ObjectCount),
            Performance.GetMonitor(Performance.Monitor.ObjectNodeCount), Performance.GetMonitor(Performance.Monitor.ObjectOrphanNodeCount),
            Performance.GetMonitor(Performance.Monitor.ObjectResourceCount), GC.CollectionCount(2), _gcPlayed, _gcLongest, PlayersHere(),
            _session.Clock.Day, _session.Clock.Hour,
        };
        File.AppendAllText(path, kind + "," + string.Join(",", values.Select(v => v.ToString("0.##", CultureInfo.InvariantCulture))) + "\n");
        // each peak stands in one row, so that the one of the warm-up round is not carried past it
        _gcLongest = 0;
        if (kind != "minute") return;
        frames.Clear();
        _enduranceProcess = _endurancePhysics = 0;
    }

    private int PlayersHere()
    {
        if (!Guest) return _session.Simulation.Players.Count(p => p.Connected);
        _enduranceOthers.Clear();
        _lan!.CopyPlayers(_enduranceOthers);
        return _enduranceOthers.Count(p => p.Connected);
    }

    // a guest: to some places around the spot of the rest sample, near ones on foot and far ones by car
    private IEnumerable<bool> Wander()
    {
        _botActivity = T("playbot.done.endurance");
        for (var trip = 0; trip < 3 && QaLeft > 0; trip++)
        {
            var angle = _botChoice.NextDouble() * Math.Tau;
            var away = 60 + _botChoice.Next(400);
            var to = new WorldPos(EnduranceHome.X + Math.Cos(angle) * away, EnduranceHome.Y + Math.Sin(angle) * away);
            if (_session.World.Terrain!.NearestRoad(to.X, to.Y, out var road, out _)) to = new WorldPos(road.X, road.Y, road.Height);
            foreach (var f in QaGo(to, 8)) yield return f;
            Done("walk");
        }
    }

    // the same spot at the same hour, collected: what is still there then is held on to
    private IEnumerable<bool> Rest(string path, Stopwatch clock)
    {
        _botActivity = T("playbot.done.endurance");
        foreach (var f in Guest ? QaGo(EnduranceHome, 10) : Jump(EnduranceHome)) yield return f;
        foreach (var f in Wait(20)) yield return f;
        EnduranceFrame();
        GC.Collect();
        GC.WaitForPendingFinalizers();
        GC.Collect();
        _gcSeen = GC.GetTotalPauseDuration().TotalMilliseconds;
        yield return true;
        Sample(path, "rest", clock.Elapsed.TotalSeconds);
        // into the log: which nodes nobody freed, when the count in the csv goes up
        Node.PrintOrphanNodes();
    }

    private IEnumerable<bool> Passing(int hour)
    {
        _botActivity = T("playbot.done.endurance");
        var (day, before) = (_session.Clock.Day, _session.Clock.Hour);
        Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, hour));
        foreach (var f in Wait(3)) yield return f;
        // with others it is a vote
        for (var until = _botClock + 15; _botClock < until && Math.Abs(_session.Clock.Hour - hour) > 1;) yield return true;
        if (Math.Abs(_session.Clock.Hour - hour) > 1)
            Found(BotSeverity.Fault, "endurance", $"tijd: {before:0.0} u dag {day}, gevraagd {hour} u, nu {_session.Clock.Hour:0.0} u dag {_session.Clock.Day}");
        else if (before > hour + 1 && _session.Clock.Day == day && day < _session.Clock.MaxDay)
            Found(BotSeverity.Fault, "endurance", string.Format(T("playbot.endurance.dayStuck"), day));
    }

    // save, go elsewhere and let the time run on, load: the spot and the hour are back
    private IEnumerable<bool> SaveAndLoad()
    {
        _botActivity = T("playbot.done.endurance");
        foreach (var f in Jump(EnduranceHome)) yield return f;
        foreach (var f in Wait(2)) yield return f;
        var (spot, hour) = (Focus, _session.Clock.Hour);
        _hud!.SaveQuick();
        foreach (var f in Wait(1)) yield return f;
        // with others a load is a group decision that the game cannot put to them yet: only the save is done then
        if (PlayersHere() > 1) yield break;
        foreach (var f in Jump(new WorldPos(66, 800))) yield return f;
        Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, (hour + 6) % 24));
        foreach (var f in Wait(2)) yield return f;
        _hud.LoadQuick();
        _hud.LoadQuick();
        foreach (var f in Settle()) yield return f;
        foreach (var f in Wait(2)) yield return f;
        CloseScreens();
        if (Math.Abs(_session.Clock.Hour - hour) > 1 || Focus.DistanceTo(spot with { Height = FocusZ }) > 30)
            Found(BotSeverity.Fault, "endurance", $"laden: {hour:0.0} u op {spot.X:0}, {spot.Y:0} bewaard, {_session.Clock.Hour:0.0} u op {FocusX:0}, {FocusY:0} terug");
    }

    // one kind of building and one hall each round, then outside again
    private IEnumerable<bool> OneVisit()
    {
        var buildings = _session.InteriorSurroundings.Buildings;
        foreach (var f in Jump(EnduranceHome)) yield return f;
        var kinds = PlansNearby(buildings)
            .Select(p => p!.Key).Distinct().Order().ToList();
        var halls = buildings.Halls.All.Select(h => "hall/" + h.Id).ToList();
        foreach (var (list, name) in new[] { (kinds, "binnen "), (halls, "hal ") })
        {
            if (list.Count == 0) continue;
            var pick = list[_enduranceCycle % list.Count];
            _botActivity = name + pick;
            foreach (var f in Jump(EnduranceHome)) yield return f;
            GoInside(pick);
            foreach (var f in Settle()) yield return f;
            foreach (var f in LookRound()) yield return f;
            Send(new Gde.Interiors.LeaveFlat(Me));
            Send(new Gde.Interiors.LeaveBuilding(Me));
            foreach (var f in Wait(2)) yield return f;
        }
    }
}
