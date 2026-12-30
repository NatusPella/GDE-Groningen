namespace Gde.Game.Server;

/// <summary>
/// What a relative path of the server means: relative to the folder it was started from. On macOS Godot moves the
/// working directory into the app bundle, so there the folder of the shell (<c>PWD</c>) is the one that counts.
/// </summary>
public static class LaunchFolder
{
    /// <summary>The folder of the shell, only where the working directory no longer is it.</summary>
    public static string? Current => OperatingSystem.IsMacOS() ? System.Environment.GetEnvironmentVariable("PWD") : null;

    public static string Resolve(string path, string? shellFolder) =>
        shellFolder is { Length: > 0 } && Path.IsPathFullyQualified(shellFolder)
            ? Path.GetFullPath(path, shellFolder)
            : Path.GetFullPath(path);
}
