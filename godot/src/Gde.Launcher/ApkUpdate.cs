using System.Security.Cryptography;

namespace Gde.Launcher;

/// <summary>The Android update (ADR 0115): the APK of a release, checked, ready to hand to the installer of Android.</summary>
public static class ApkUpdate
{
    /// <param name="apk">The address of the APK; SHA256SUMS.txt stands next to it.</param>
    /// <returns>The path of the checked file in <paramref name="folder"/>.</returns>
    public static async Task<string> Fetch(Downloads downloads, Uri apk, string folder, Action<long>? progress = null, CancellationToken cancel = default)
    {
        var name = Path.GetFileName(apk.LocalPath);
        var sums = ReleaseList.Checksums(await downloads.Text(new Uri(apk, "SHA256SUMS.txt"), cancel).ConfigureAwait(false));
        if (!name.EndsWith(".apk", StringComparison.Ordinal) || !sums.TryGetValue(name, out var sha)) throw new LauncherException("checksum");
        var target = Path.Combine(folder, "update.apk");
        await downloads.Save(apk, target, progress, cancel).ConfigureAwait(false);
        await using var file = File.OpenRead(target);
        if (Convert.ToHexStringLower(await SHA256.HashDataAsync(file, cancel).ConfigureAwait(false)) == sha) return target;
        file.Close();
        File.Delete(target);
        throw new LauncherException("checksum");
    }
}
