using System.Diagnostics;
using System.Text.Json;

namespace Gde.Launcher;

/// <summary>Choice "" means the newest version, and keeps following it.</summary>
public sealed record LauncherState(string Choice = "", string? SavesVersion = null, bool CheckOnOpen = true);

/// <summary>What the screen shows: the version the choice points at and what there is to do for it.</summary>
public sealed record Plan(Version? Target, bool Installed, Release? Release, Version? Fallback);

/// <summary>Everything the launcher does, without a screen. One per home folder.</summary>
public sealed class LauncherCore : IDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly FileStream _lock;
    private readonly Downloads _downloads;
    private readonly Origin _origin;
    private readonly string _stateFile, _userData;

    public Platform Platform { get; }
    public Installer Installer { get; }
    public LauncherState State { get; private set; }
    /// <summary>Empty until <see cref="Refresh"/> got an answer.</summary>
    public IReadOnlyList<Release> Releases { get; private set; } = [];

    public LauncherCore(string home, string userData, Platform platform, Origin origin)
    {
        Directory.CreateDirectory(home);
        try
        {
            _lock = new FileStream(Path.Combine(home, "lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
        }
        catch (IOException e)
        {
            throw new LauncherException("running", e);
        }
        (_userData, Platform, _origin) = (userData, platform, origin);
        _stateFile = Path.Combine(home, "state.json");
        _downloads = new Downloads(origin);
        Installer = new Installer(home, platform, _downloads);
        Installer.Recover();
        State = Load();
    }

    /// <summary>Per user, no administrator rights. GDE_LAUNCHER_HOME overrides it (tests, portable use).</summary>
    public static string DefaultHome(Platform platform) =>
        Environment.GetEnvironmentVariable("GDE_LAUNCHER_HOME") is { Length: > 0 } set ? set
        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            platform == Platform.Linux ? "gde-groningen-launcher" : "GDE Groningen Launcher");

    public async Task Refresh(CancellationToken cancel = default)
    {
        var json = await _downloads.Text(_origin.ReleaseList, cancel).ConfigureAwait(false);
        try
        {
            Releases = ReleaseList.Read(json, Platform, _origin);
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException)
        {
            throw new LauncherException("network", e);
        }
    }

    public void Choose(Version? version) => Store(State with { Choice = version?.ToString(3) ?? "" });

    public void CheckOnOpen(bool on) => Store(State with { CheckOnOpen = on });

    public Plan Plan()
    {
        var installed = Installer.Installed().Select(i => i.Version).ToArray();
        var chosen = ReleaseList.Parse(State.Choice);
        // the newest of what is online and what is here; offline that is what is here
        var target = chosen ?? Releases.Select(r => r.Version).Concat(installed).DefaultIfEmpty().Max();
        var here = target is not null && installed.Contains(target);
        return new Plan(target, here, Releases.FirstOrDefault(r => r.Version == target), installed.FirstOrDefault(v => v != target));
    }

    /// <summary>Prepares the saves and starts an installed version.</summary>
    public Process Start(Version version)
    {
        var program = Installer.ProgramOf(version) ?? throw new LauncherException("incomplete");
        var newest = Releases.Select(r => r.Version).Concat(Installer.Installed().Select(i => i.Version)).Max() ?? version;
        var (folder, shared) = SaveGuard.Prepare(_userData, version, ReleaseList.Parse(State.SavesVersion), newest);
        Store(State with { SavesVersion = shared?.ToString(3) });
        var start = new ProcessStartInfo(program) { UseShellExecute = false, WorkingDirectory = Installer.FolderOf(version) };
        // the game must read its own data and saves, whatever this shell happens to carry
        start.Environment.Remove("GDE_PACKAGE");
        start.Environment.Remove("GDE_WORLD");
        start.Environment.Remove("GDE_SAVES");
        if (folder is not null) start.Environment["GDE_SAVES"] = folder;
        try
        {
            return Process.Start(start) ?? throw new LauncherException("start");
        }
        catch (System.ComponentModel.Win32Exception e)
        {
            throw new LauncherException("start", e);
        }
    }

    private LauncherState Load()
    {
        try
        {
            if (File.Exists(_stateFile) && JsonSerializer.Deserialize<LauncherState>(File.ReadAllText(_stateFile), Json) is { } read)
                return read with { Choice = read.Choice ?? "" };
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
        }
        return new LauncherState();
    }

    private void Store(LauncherState state)
    {
        State = state;
        try
        {
            File.WriteAllText(_stateFile + ".tmp", JsonSerializer.Serialize(state, Json));
            File.Move(_stateFile + ".tmp", _stateFile, overwrite: true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new LauncherException("disk", e);
        }
    }

    public void Dispose()
    {
        _downloads.Dispose();
        _lock.Dispose();
    }
}
