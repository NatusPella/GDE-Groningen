using System.Text;
using Godot;

namespace Gde.Game;

/// <summary>
/// Where the time of starting goes: a line per step with the seconds since the engine started, the memory in use, the
/// pipelines made so far by source and the longest frame since the step before. In the log of every start and in
/// user://laadtijden.log, so that a slow one can be read, also on a phone ("Meld dit" takes it along; nothing is sent).
/// </summary>
internal static class LoadClock
{
    private const string LogFile = "user://laadtijden.log";
    private static readonly StringBuilder Steps = new();
    private static ulong _last, _frame;
    private static double _longest;
    private static int _frames;
    private static bool _done;

    /// <summary>The lines of this start so far, for a report.</summary>
    public static string[] Lines => [.. Steps.ToString().Split('\n', StringSplitOptions.RemoveEmptyEntries), .. Plays];

    /// <summary>A frame of the loading screen.</summary>
    public static void Frame()
    {
        if (_done) return;
        var now = Time.GetTicksMsec();
        if (_frame != 0) _longest = Math.Max(_longest, now - _frame);
        _frame = now;
        _frames++;
    }

    public static void Step(string name)
    {
        if (_done) return;
        var now = Time.GetTicksMsec();
        var made = new int[5];
        for (var i = 0; i < made.Length; i++) made[i] = (int)Performance.GetMonitor(Performance.Monitor.PipelineCompilationsCanvas + i);
        using var process = System.Diagnostics.Process.GetCurrentProcess();
        Steps.Append(System.Globalization.CultureInfo.InvariantCulture,
            $"\n  {name}: {now / 1000.0:0.0} s (+{(now - _last) / 1000.0:0.0}), memory {process.WorkingSet64 >> 20} MB (private {process.PrivateMemorySize64 >> 20}, video {(long)Performance.GetMonitor(Performance.Monitor.RenderVideoMemUsed) >> 20}, managed {GC.GetTotalMemory(false) >> 20}), pipelines {string.Join('/', made)}, {_frames} frames, longest {_longest:0} ms");
        (_last, _frames, _longest) = (now, 0, 0);
        // written at every step: a start that is killed for want of memory has left how far it came
        Write();
    }

    public static void Done()
    {
        if (_done) return;
        Step("warmed up");
        _done = true;
        GD.Print("load (canvas/mesh/surface/draw/specialization):" + Steps);
    }

    private const double Sample = 20;
    private const int Kept = 30;
    private static readonly Queue<string> Plays = new();
    private static double _seconds, _sum, _worst;
    private static int _drawn, _slow, _samples;

    /// <summary>
    /// A phone only: every 20 seconds what a frame cost there and what was in it, in the same log, with the level and the
    /// scale that are really in force. The last ten minutes are kept, so that a long stay on the title screen does not use
    /// up the room for play.
    /// </summary>
    public static void Play(double delta, Viewport viewport, string quality)
    {
        if (!_done) return;
        _seconds += delta;
        _sum += delta;
        _worst = Math.Max(_worst, delta);
        _drawn++;
        if (delta > 0.05) _slow++;
        if (_seconds < Sample) return;
        using var process = System.Diagnostics.Process.GetCurrentProcess();
        var line = string.Create(System.Globalization.CultureInfo.InvariantCulture,
            $"play {++_samples}: {_drawn / _sum:0.0} fps, worst {_worst * 1000:0} ms, {_slow} over 50 ms; {quality}, scale {viewport.Scaling3DScale:0.00}, msaa {viewport.Msaa3D}, cap {Engine.MaxFps}; draws {Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame):0}, primitives {Performance.GetMonitor(Performance.Monitor.RenderTotalPrimitivesInFrame):0}, memory {process.WorkingSet64 >> 20} MB (video {(long)Performance.GetMonitor(Performance.Monitor.RenderVideoMemUsed) >> 20}, managed {GC.GetTotalMemory(false) >> 20}), full collections {GC.CollectionCount(GC.MaxGeneration)}");
        Plays.Enqueue("  " + line);
        if (Plays.Count > Kept) Plays.Dequeue();
        GD.Print(line);
        Write();
        (_seconds, _sum, _worst, _drawn, _slow) = (0, 0, 0, 0, 0);
    }

    // running out of memory ends the game with the same code as any access violation (#2047): say what there was
    private static string Memory()
    {
        var memory = OS.GetMemoryInfo();
        return $", memory of the computer {memory["physical"].AsInt64() >> 20} MB, free {memory["free"].AsInt64() >> 20} MB, available {memory["available"].AsInt64() >> 20} MB, to commit {MemoryGuard.FreeMb} MB ({MemoryGuard.Room})";
    }

    private static void Write()
    {
        try
        {
            File.WriteAllText(ProjectSettings.GlobalizePath(LogFile), $"{OS.GetName()} {OS.GetModelName()}, {RenderingServer.GetCurrentRenderingMethod()}{Memory()}{Steps}\n{string.Concat(Plays.Select(play => play + "\n"))}");
        }
        catch (IOException)
        {
            // a full disk must not break the start
        }
    }
}
