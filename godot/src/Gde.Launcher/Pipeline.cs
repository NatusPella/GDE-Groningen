namespace Gde.Launcher;

/// <summary>
/// Downloads the next part while the one before it is checked and unpacked. Never more than one download and one part
/// being worked on, so at most two zips stand on the disk.
/// </summary>
public static class Pipeline
{
    /// <param name="fetches">Whether a part has to be downloaded at all.</param>
    /// <param name="fetch">Downloads one part; runs next to <paramref name="use"/> of the part before it.</param>
    /// <param name="use">Checks and unpacks one part, in order.</param>
    public static async Task Run(int count, Func<int, bool> fetches, Func<int, CancellationToken, Task> fetch,
        Func<int, CancellationToken, Task> use, CancellationToken cancel = default)
    {
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(cancel);
        Task? ahead = null;
        var at = -1;
        Task Start(int part) => Task.Run(() => fetch(part, stop.Token), stop.Token);
        try
        {
            for (var i = 0; i < count; i++)
            {
                cancel.ThrowIfCancellationRequested();
                if (fetches(i))
                {
                    await (at == i ? ahead! : Start(i)).ConfigureAwait(false);
                    (ahead, at) = (null, i + 1);
                    while (at < count && !fetches(at)) at++;
                    if (at < count) ahead = Start(at);
                }
                // unpacking blocks its thread; the download goes on beside it
                await use(i, stop.Token).ConfigureAwait(false);
            }
        }
        catch
        {
            // nothing of this run may still be writing when the caller goes on
            await stop.CancelAsync().ConfigureAwait(false);
            if (ahead is not null) await ahead.ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
            throw;
        }
    }
}
