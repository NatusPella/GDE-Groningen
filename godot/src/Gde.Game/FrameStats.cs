using Godot;

namespace Gde.Game;

/// <summary>Collects frame intervals and render counters without allocating while measuring.</summary>
public sealed class FrameStats(Rid viewport)
{
    private readonly float[] _frames = new float[200_000];
    private int _count;
    private ulong _last;
    private double _cpu, _gpu, _drawCalls, _objects, _primitives, _maxVideoMb, _maxRssMb;
    private readonly System.Diagnostics.Process _process = System.Diagnostics.Process.GetCurrentProcess();
    private readonly int _gcAtStart = GC.CollectionCount(0);

    public void Sample()
    {
        var now = Time.GetTicksUsec();
        if (_last != 0 && _count < _frames.Length)
        {
            _frames[_count++] = (now - _last) / 1000f;
            _cpu += RenderingServer.ViewportGetMeasuredRenderTimeCpu(viewport);
            _gpu += RenderingServer.ViewportGetMeasuredRenderTimeGpu(viewport);
            _drawCalls += Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame);
            _objects += Performance.GetMonitor(Performance.Monitor.RenderTotalObjectsInFrame);
            _primitives += Performance.GetMonitor(Performance.Monitor.RenderTotalPrimitivesInFrame);
            if (_count % 120 == 0) Memory();
        }
        _last = now;
    }

    private void Memory()
    {
        _process.Refresh();
        _maxRssMb = Math.Max(_maxRssMb, _process.WorkingSet64 / 1048576.0);
        _maxVideoMb = Math.Max(_maxVideoMb, Performance.GetMonitor(Performance.Monitor.RenderVideoMemUsed) / 1048576.0);
    }

    public object Report(double loadSeconds, double worstUploadMs, int loadedTiles)
    {
        Memory();
        var sorted = _frames[.._count];
        Array.Sort(sorted);
        float At(double q) => sorted[(int)Math.Min(sorted.Length - 1, q * sorted.Length)];
        return new
        {
            loadSeconds = Math.Round(loadSeconds, 2),
            frames = _count,
            loadedTiles,
            worstCellUploadMs = Math.Round(worstUploadMs, 2),
            p50Ms = At(0.5),
            p95Ms = At(0.95),
            p99Ms = At(0.99),
            p999Ms = At(0.999),
            maxMs = sorted[^1],
            over50Ms = sorted.Count(f => f > 50),
            over100Ms = sorted.Count(f => f > 100),
            renderCpuMs = Math.Round(_cpu / _count, 2),
            renderGpuMs = Math.Round(_gpu / _count, 2),
            drawCalls = Math.Round(_drawCalls / _count),
            objects = Math.Round(_objects / _count),
            primitives = Math.Round(_primitives / _count),
            maxVideoMemoryMb = Math.Round(_maxVideoMb),
            maxProcessMemoryMb = Math.Round(_maxRssMb),
            managedHeapMb = GC.GetTotalMemory(false) / 1048576,
            gen0Collections = GC.CollectionCount(0) - _gcAtStart,
            gpu = RenderingServer.GetVideoAdapterName(),
        };
    }
}
