namespace Gde.Launcher;

/// <summary>
/// Keeps an older version away from the saves of a newer one (ADR 0115). The newest version that has used the saves
/// plays on them, with a copy taken before each version change. An older one gets a copy of its own through
/// GDE_SAVES; what is played there stays there.
/// </summary>
public static class SaveGuard
{
    /// <summary>The user folder of the game, where Godot puts it.</summary>
    public static string UserData(Platform platform) => platform switch
    {
        Platform.Windows => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Godot", "app_userdata", "GDE Groningen"),
        Platform.MacOS => Path.Combine(Home, "Library", "Application Support", "Godot", "app_userdata", "GDE Groningen"),
        _ => Path.Combine(Environment.GetEnvironmentVariable("XDG_DATA_HOME") is { Length: > 0 } data ? data : Path.Combine(Home, ".local", "share"),
            "godot", "app_userdata", "GDE Groningen"),
    };

    private static string Home => Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);

    /// <param name="shared">The newest version that has used the shared saves, if the launcher knows one.</param>
    /// <param name="newest">The newest version that exists, as far as known: the saves of an unknown past count as its.</param>
    /// <returns>The folder for GDE_SAVES (null: the shared one) and the new value of <paramref name="shared"/>.</returns>
    public static (string? Folder, Version? Shared) Prepare(string userData, Version version, Version? shared, Version newest)
    {
        var saves = Path.Combine(userData, "saves");
        var owner = shared ?? (Directory.Exists(saves) ? newest : null);
        try
        {
            if (owner is null || version >= owner)
            {
                if (version != shared && Directory.Exists(saves)) Copy(saves, Path.Combine(userData, "saves-backups", "voor-" + version.ToString(3)));
                return (null, version);
            }
            var own = Path.Combine(userData, "saves-versies", version.ToString(3));
            if (!Directory.Exists(own))
            {
                if (Directory.Exists(saves)) Copy(saves, own);
                else Directory.CreateDirectory(own);
            }
            return (own, shared);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // without the copy the game does not start: the saves matter more
            throw new LauncherException("saves", e);
        }
    }

    /// <summary>All or nothing, and never over an earlier copy.</summary>
    private static void Copy(string from, string to)
    {
        if (Directory.Exists(to)) return;
        var half = to + ".half";
        if (Directory.Exists(half)) Directory.Delete(half, true);
        Directory.CreateDirectory(half);
        foreach (var file in Directory.EnumerateFiles(from, "*", SearchOption.AllDirectories))
        {
            var target = Path.Combine(half, Path.GetRelativePath(from, file));
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            File.Copy(file, target);
        }
        Directory.Move(half, to);
    }
}
