using System.Runtime;

namespace Gde.Game;

/// <summary>
/// The first frames after loading, still behind the loading screen. What is seen for the first time is uploaded and
/// its pipelines are compiled there (frames of 100 to 400 ms), and the garbage of setting up is collected there
/// instead of in a blocking collection during play.
/// </summary>
public partial class Main
{
    private const int WarmFrames = 40, CollectAt = 30;
    private int _warm;

    private bool Warming()
    {
        if (_warm <= 0) return false;
        if (--_warm == WarmFrames - CollectAt)
        {
            // not on a phone: its runtime does not have these GC settings (see Main._Ready)
            if (!Godot.OS.HasFeature("android")) GCSettings.LargeObjectHeapCompactionMode = GCLargeObjectHeapCompactionMode.CompactOnce;
            GC.Collect(GC.MaxGeneration, GCCollectionMode.Aggressive, true, true);
        }
        if (_warm > 0) return true;
        if (_bench > 0)
        {
            _stats = new FrameStats(GetViewport().GetViewportRid());
            FrameProbe.Start();
        }
        return false;
    }
}
