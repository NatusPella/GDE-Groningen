using Gde.Launcher;

namespace Gde.Tests;

/// <summary>Downloading the next part while the one before it is unpacked, with a made-up source.</summary>
public static class PipelineTests
{
    private static readonly TimeSpan Long = TimeSpan.FromSeconds(10);

    private static TaskCompletionSource[] Gates(int count) =>
        [.. Enumerable.Range(0, count).Select(_ => new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously))];

    [Test]
    public static void TheNextPartComesInWhileThisOneIsUnpacked()
    {
        var started = Gates(4);
        var log = new List<string>();
        var fetching = 0;
        var most = 0;
        void Note(string line)
        {
            lock (log) log.Add(line);
        }
        Pipeline.Run(4, _ => true, async (i, cancel) =>
        {
            most = Math.Max(most, Interlocked.Increment(ref fetching));
            started[i].SetResult();
            await Task.Delay(20, cancel);
            Note("fetched " + i);
            Interlocked.Decrement(ref fetching);
        }, async (i, cancel) =>
        {
            // one after the other this would wait for ever
            if (i < 3) await started[i + 1].Task.WaitAsync(Long, cancel);
            Note("used " + i);
        }).GetAwaiter().GetResult();
        Check.Equal(1, most);
        Check.Equal("0,1,2,3", string.Join(",", log.Where(l => l.StartsWith("used")).Select(l => l[5..])));
        foreach (var i in Enumerable.Range(0, 3))
            Check.That(log.IndexOf($"fetched {i + 1}") > log.IndexOf($"fetched {i}") && !started[i].Task.IsFaulted, "in order");
    }

    [Test]
    public static void NeverMoreThanOnePartAhead()
    {
        var waiting = 0;
        var most = 0;
        Pipeline.Run(6, i => i % 3 != 1, (i, _) =>
        {
            most = Math.Max(most, Interlocked.Increment(ref waiting));
            return Task.CompletedTask;
        }, async (i, cancel) =>
        {
            // a slow disk: the download may not run on
            await Task.Delay(30, cancel);
            if (i % 3 != 1) Interlocked.Decrement(ref waiting);
        }).GetAwaiter().GetResult();
        Check.Equal(2, most);
    }

    [Test]
    public static void AFailureStopsTheDownloadBesideIt()
    {
        var stopped = false;
        var running = Gates(1);
        try
        {
            Pipeline.Run(2, _ => true, async (i, cancel) =>
            {
                if (i == 0) return;
                running[0].SetResult();
                try
                {
                    await Task.Delay(Long, cancel);
                }
                finally
                {
                    stopped = cancel.IsCancellationRequested;
                }
            }, async (_, cancel) =>
            {
                await running[0].Task.WaitAsync(Long, cancel);
                throw new LauncherException("checksum");
            }).GetAwaiter().GetResult();
            Check.That(false, "expected a failure");
        }
        catch (LauncherException e)
        {
            Check.Equal("checksum", e.Reason);
        }
        Check.That(stopped, "the download has ended before the caller goes on");
    }

    [Test]
    public static void AFailedDownloadLetsTheUnpackingFinish()
    {
        var used = new List<int>();
        try
        {
            Pipeline.Run(3, _ => true, (i, _) => i == 1 ? Task.FromException(new LauncherException("network")) : Task.CompletedTask,
                async (i, cancel) =>
                {
                    await Task.Delay(30, cancel);
                    used.Add(i);
                }).GetAwaiter().GetResult();
            Check.That(false, "expected a failure");
        }
        catch (LauncherException e)
        {
            Check.Equal("network", e.Reason);
        }
        Check.Equal("0", string.Join(",", used));
    }
}
