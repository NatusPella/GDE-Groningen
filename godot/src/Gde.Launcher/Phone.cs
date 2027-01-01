using System.Security.Cryptography;

namespace Gde.Launcher;

/// <summary>What the one button of the Android launcher does for the chosen version.</summary>
public enum PhoneStep
{
    /// <summary>The game is not on the phone.</summary>
    Install,
    /// <summary>The chosen version is on the phone.</summary>
    Open,
    /// <summary>Android installs it over the one that is there; the saves stay.</summary>
    Update,
    /// <summary>Android cannot install it over the one that is there: that one has to go first, with its saves.</summary>
    Replace,
}

/// <param name="Target">The version the choice points at; null when nothing is known.</param>
public sealed record PhonePlan(Version? Target, Release? Release, Version? Installed, PhoneStep Step);

/// <summary>The choices of the Android launcher (ADR 0131). Android keeps one version of a package, and never an older one over a newer.</summary>
public static class Phone
{
    /// <summary>The package of the game (godot/src/Gde.Game/export_presets.cfg).</summary>
    public const string Game = "nl.natuspella.gde.groningen";

    public static PhonePlan Plan(IReadOnlyList<Release> releases, string choice, Version? installed)
    {
        var chosen = ReleaseList.Parse(choice);
        // the newest of what is online and what is here, so a newer game than the list knows is not turned back; the
        // JavaScript game is only taken when the player picks it
        var target = chosen ?? releases.Select(r => r.Version).Append(installed!).Where(v => v is not null && !ReleaseList.IsOld(v)).Max();
        var step = installed is null ? PhoneStep.Install
            : installed == target ? PhoneStep.Open
            : target is not null && Updates(installed, target) ? PhoneStep.Update
            : PhoneStep.Replace;
        // without a target there is the installed game to open
        if (target is null && installed is not null) step = PhoneStep.Open;
        return new PhonePlan(target ?? installed, releases.FirstOrDefault(r => r.Version == target), installed, step);
    }

    /// <summary>
    /// Only upwards, and only between versions signed with the key of the releases: the APKs before
    /// <see cref="ReleaseList.Oldest"/> are debug builds, and Android refuses another signature over them.
    /// </summary>
    public static bool Updates(Version installed, Version target) => target > installed && !ReleaseList.IsOld(installed) && !ReleaseList.IsOld(target);

    /// <summary>
    /// Downloads an APK into <paramref name="folder"/> and checks it; a stopped download goes on where it was, a
    /// checked one is not fetched again. Other APKs there are removed: they are large.
    /// </summary>
    /// <param name="old">A release without SHA256SUMS.txt counts with the checksum of GitHub.</param>
    /// <returns>The path of the checked file.</returns>
    public static async Task<string> Fetch(Downloads downloads, ReleaseFile apk, ReleaseFile? sums, bool old, string folder,
        Action<InstallProgress>? progress = null, CancellationToken cancel = default)
    {
        var list = sums is null ? [] : ReleaseList.Checksums(await downloads.Text(sums.Url, cancel).ConfigureAwait(false));
        var sha = Installer.Expected(apk, list, old);
        var target = Path.Combine(folder, apk.Name);
        var part = target + ".part";
        try
        {
            Directory.CreateDirectory(folder);
            foreach (var file in Directory.EnumerateFiles(folder))
                if (file != target && file != part) File.Delete(file);
            if (File.Exists(target)) File.Move(target, part, overwrite: true);
            await downloads.Fetch(apk.Url, part, apk.Size, n => progress?.Invoke(new("download", n, apk.Size)), cancel).ConfigureAwait(false);
            progress?.Invoke(new("check", apk.Size, apk.Size));
            await using (var stream = File.OpenRead(part))
                if (Convert.ToHexStringLower(await SHA256.HashDataAsync(stream, cancel).ConfigureAwait(false)) != sha)
                {
                    stream.Close();
                    File.Delete(part);
                    throw new LauncherException("checksum");
                }
            File.Move(part, target, overwrite: true);
            return target;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new LauncherException(e is IOException io && LauncherException.Full(io) ? "space" : "disk", e);
        }
    }
}
