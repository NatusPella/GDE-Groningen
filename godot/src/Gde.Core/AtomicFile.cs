namespace Gde.Core;

/// <summary>Writes a file so that it is never half written, and outlasts a short lock by another program.</summary>
public static class AtomicFile
{
    // a virus scanner or indexer holds a fresh file for a moment; together under half a second
    private static readonly int[] Waits = [15, 30, 60, 120, 240];

    /// <summary>The target holds either the old or the new content, also when the process dies halfway.</summary>
    public static void Write(string path, ReadOnlySpan<byte> bytes)
    {
        var temporary = path + ".tmp";
        var data = bytes.ToArray();
        try
        {
            Retry(() =>
            {
                using var stream = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None);
                stream.Write(data);
                stream.Flush(flushToDisk: true);
            });
            Retry(() => File.Move(temporary, path, overwrite: true));
        }
        finally
        {
            // a leftover is written over next time; failing to remove it must not hide why the write failed
            try
            {
                if (File.Exists(temporary)) File.Delete(temporary);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
            }
        }
    }

    /// <summary>Tries again while the file is locked or access is refused; the last failure is thrown.</summary>
    public static void Retry(Action action)
    {
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                action();
                return;
            }
            catch (Exception e) when (attempt < Waits.Length && Passing(e))
            {
                Thread.Sleep(Waits[attempt]);
            }
        }
    }

    public static bool DiskFull(Exception e) => e is IOException && (e.HResult & 0xFFFF) is 0x70 or 0x27;

    private static bool Passing(Exception e) =>
        e is UnauthorizedAccessException
        || e is IOException and not (FileNotFoundException or DirectoryNotFoundException or PathTooLongException) && !DiskFull(e);
}
