using System.Diagnostics;
using System.Runtime.Versioning;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Win32;

namespace Gde.Launcher;

/// <summary>Choice "" means the newest version, and keeps following it.</summary>
public sealed record LauncherState(string Choice = "", string? SavesVersion = null, bool CheckOnOpen = true, IReadOnlyList<string>? Warned = null,
    bool UnsignedRead = false, bool ShowOld = false, string? UpdatingTo = null);

/// <summary>What the screen shows: the version the choice points at and what there is to do for it.</summary>
public sealed record Plan(Version? Target, bool Installed, Release? Release, Version? Fallback);

/// <summary>Everything the launcher does, without a screen. One per home folder.</summary>
public sealed class LauncherCore : IDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private FileStream _lock;
    private readonly Downloads _downloads;
    private readonly Origin _origin;
    private readonly string _stateFile, _runFile, _userData, _home;

    public Platform Platform { get; }
    public Downloads Downloads => _downloads;
    /// <summary>The user folder of the game: laadtijden.log, fouten.log and logs/godot.log are there.</summary>
    public string GameFolder => _userData;
    public Installer Installer { get; }
    public OldProfile OldProfile { get; }
    /// <summary>How a program is started; tests look at what would be started.</summary>
    public Func<ProcessStartInfo, Process?> Launch { get; set; } = Process.Start;
    public LauncherState State { get; private set; }
    /// <summary>Empty until <see cref="Refresh"/> got an answer.</summary>
    public IReadOnlyList<Release> Releases { get; private set; } = [];

    public LauncherCore(string home, string userData, Platform platform, Origin origin, string? oldProfile = null)
    {
        Directory.CreateDirectory(home);
        _home = home;
        _lock = Lock();
        (_userData, Platform, _origin) = (userData, platform, origin);
        _stateFile = Path.Combine(home, "state.json");
        _runFile = Path.Combine(home, "running");
        _downloads = new Downloads(origin);
        Installer = new Installer(home, platform, _downloads);
        Installer.Recover();
        OldProfile = new OldProfile(oldProfile ?? OldProfile.Real(platform), home);
        State = Load();
    }

    private FileStream Lock()
    {
        try
        {
            return new FileStream(Path.Combine(_home, "lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
        }
        catch (IOException e)
        {
            throw new LauncherException("running", e);
        }
    }

    /// <summary>Per user, no administrator rights. GDE_LAUNCHER_HOME overrides it (tests, portable use).</summary>
    public static string DefaultHome(Platform platform) =>
        Environment.GetEnvironmentVariable("GDE_LAUNCHER_HOME") is { Length: > 0 } set ? set
        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            platform == Platform.Linux ? "gde-groningen-launcher" : "GDE Groningen Launcher");

    public async Task Refresh(CancellationToken cancel = default)
    {
        try
        {
            var pages = new List<string>();
            // ten pages is a thousand releases
            for (var page = 1; page <= 10; page++)
            {
                var url = page == 1 ? _origin.ReleaseList
                    : new Uri(_origin.ReleaseList.AbsoluteUri + (_origin.ReleaseList.Query.Length > 0 ? "&" : "?") + "page=" + page);
                var json = await _downloads.Text(url, cancel, Downloads.ListMax).ConfigureAwait(false);
                pages.Add(json);
                if (ReleaseList.Count(json) < ReleaseList.PageSize) break;
            }
            Releases = ReleaseList.Read(pages, Platform, _origin);
            Offer = ReleaseList.Launcher(pages, Platform, _origin);
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException)
        {
            throw new LauncherException("network", e);
        }
    }

    /// <summary>The launcher of the newest release; known after <see cref="Refresh"/>.</summary>
    public LauncherOffer? Offer { get; private set; }

    /// <summary>The offer when it is newer than the launcher that runs.</summary>
    public LauncherOffer? Update(Version? own) => own is not null && Offer is { } offer && offer.Version > own ? offer : null;

    /// <summary>
    /// Call once at the start. True when an update was handed over and this is still the old launcher; removes what an
    /// update left behind.
    /// </summary>
    public bool UpdateFailed(Version own, string program)
    {
        SelfUpdate.CleanUp(Platform, program);
        try
        {
            var downloaded = Path.Combine(_home, "self");
            if (Directory.Exists(downloaded)) Directory.Delete(downloaded, recursive: true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // the setup may still be closing; the next start removes it
        }
        if (State.UpdatingTo is null) return false;
        var failed = ReleaseList.Parse(State.UpdatingTo) is { } wanted && wanted > own;
        Store(State with { UpdatingTo = null });
        return failed;
    }

    /// <summary>
    /// Fetches and checks the newer launcher, puts it in place and starts it (on Windows: starts its setup). The caller
    /// closes this one right after. Never while a game runs; on any failure this launcher stays as it was.
    /// </summary>
    public async Task UpdateLauncher(LauncherOffer offer, string program, Action<InstallProgress>? progress = null, CancellationToken cancel = default)
    {
        if (Running() is not null) throw new LauncherException("game");
        var kind = SelfUpdate.Kind(Platform, program);
        if (kind == UpdateKind.Manual) throw new LauncherException("update");
        var sums = ReleaseList.Checksums(await _downloads.Text(offer.Sums.Url, cancel).ConfigureAwait(false));
        var sha = Installer.Expected(offer.File, sums, old: false);
        var folder = Path.Combine(_home, "self");
        var target = Path.Combine(folder, offer.File.Name);
        try
        {
            Directory.CreateDirectory(folder);
            await _downloads.Fetch(offer.File.Url, target, offer.File.Size, n => progress?.Invoke(new("download", n, offer.File.Size)), cancel)
                .ConfigureAwait(false);
            await using (var stream = File.OpenRead(target))
                if (Convert.ToHexStringLower(await SHA256.HashDataAsync(stream, cancel).ConfigureAwait(false)) != sha)
                {
                    stream.Close();
                    File.Delete(target);
                    throw new LauncherException("checksum");
                }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new LauncherException("disk", e);
        }
        // a game may have been started in the meantime
        if (Running() is not null) throw new LauncherException("game");
        var start = kind == UpdateKind.Installer ? SelfUpdate.Setup(target, program)
            : new ProcessStartInfo(SelfUpdate.Replace(Platform, target, program)) { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(program) };
        Store(State with { UpdatingTo = offer.Version.ToString(3) });
        // the new one takes the lock of the home folder
        _lock.Dispose();
        try
        {
            Run(start);
        }
        catch (LauncherException e)
        {
            _lock = Lock();
            throw new LauncherException("update", e);
        }
    }

    public void Choose(Version? version) => Store(State with { Choice = version?.ToString(3) ?? "" });

    public void CheckOnOpen(bool on) => Store(State with { CheckOnOpen = on });

    public void ShowOld(bool on) => Store(State with { ShowOld = on });

    /// <summary>Whether the player still has to read the warning before this version starts.</summary>
    public bool NeedsWarning(Version version) => ReleaseList.IsOld(version) && State.Warned?.Contains(version.ToString(3)) != true;

    public void Acknowledge(Version version)
    {
        if (NeedsWarning(version)) Store(State with { Warned = [.. State.Warned ?? [], version.ToString(3)] });
    }

    /// <summary>The player has read, once, that nothing here is signed with a paid certificate.</summary>
    public void AcknowledgeUnsigned() => Store(State with { UnsignedRead = true });

    /// <summary>
    /// The version whose game, started by this launcher, still runs; also after the launcher was closed and opened again.
    /// </summary>
    public Version? Running()
    {
        try
        {
            if (!File.Exists(_runFile) || File.ReadAllText(_runFile).Split('|') is not [var name, var id, var ticks]
                || ReleaseList.Parse(name) is not { } version || !int.TryParse(id, out var pid) || !long.TryParse(ticks, out var at))
                return null;
            using var process = Process.GetProcessById(pid);
            // the number of a process is used again; the moment it started is not
            return !process.HasExited && Math.Abs(process.StartTime.ToUniversalTime().Ticks - at) < TimeSpan.TicksPerSecond * 5 ? version : null;
        }
        catch (Exception e) when (e is ArgumentException or InvalidOperationException or IOException or UnauthorizedAccessException
            or System.ComponentModel.Win32Exception or NotSupportedException)
        {
            return null;
        }
    }

    private void Remember(Version version, Process game)
    {
        try
        {
            File.WriteAllText(_runFile, $"{version.ToString(3)}|{game.Id}|{game.StartTime.ToUniversalTime().Ticks}");
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidOperationException
            or System.ComponentModel.Win32Exception or NotSupportedException)
        {
            // the game runs; only the check against starting it twice is lost
        }
    }

    /// <summary>Removes an installed version, not while its game runs: on macOS and Linux that would succeed and break it.</summary>
    public void Remove(Version version)
    {
        if (Running() == version) throw new LauncherException("game");
        Installer.Remove(version);
    }

    public Plan Plan()
    {
        var installed = Installer.Installed().Select(i => i.Version).ToArray();
        var chosen = ReleaseList.Parse(State.Choice);
        // the newest of what is online and what is here; offline that is what is here. A version of the JavaScript game
        // is only played when the player picks it
        var target = chosen ?? Releases.Select(r => r.Version).Concat(installed).Where(v => !ReleaseList.IsOld(v)).DefaultIfEmpty().Max();
        var here = target is not null && installed.Contains(target);
        return new Plan(target, here, Releases.FirstOrDefault(r => r.Version == target), installed.FirstOrDefault(v => v != target));
    }

    /// <summary>
    /// What is known about a run of a version that just stopped, or that could not be started. Only a log written
    /// since <paramref name="since"/> counts: an older one tells about another run.
    /// </summary>
    public CrashFacts Facts(Version version, DateTime since, int? exitCode, bool openGl = false, int? startError = null)
    {
        var log = string.Join('\n', new[] { RendererFallback.Log(_userData), Path.Combine(_userData, "fouten.log") }
            .Where(file => File.Exists(file) && File.GetLastWriteTimeUtc(file) >= since.ToUniversalTime().AddSeconds(-2))
            .Select(RendererFallback.ReadShared));
        long? free = null;
        try
        {
            free = new DriveInfo(Path.GetFullPath(_userData)).AvailableFreeSpace;
        }
        catch (Exception e) when (e is IOException or ArgumentException or UnauthorizedAccessException)
        {
        }
        var canWrite = true;
        try
        {
            Directory.CreateDirectory(_userData);
            var probe = Path.Combine(_userData, "schrijftest.tmp");
            File.WriteAllText(probe, "");
            File.Delete(probe);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            canWrite = e is IOException io && LauncherException.Full(io);
        }
        return new CrashFacts(exitCode, log, openGl, Installer.Missing(version), free, startError, canWrite);
    }

    /// <summary>Prepares the saves and starts an installed version.</summary>
    public Process Start(Version version, bool openGl = false)
    {
        var program = Installer.ProgramOf(version) ?? throw new LauncherException("incomplete");
        // two games at once would write the same saves
        if (Running() is not null) throw new LauncherException("game");
        if (ReleaseList.IsOld(version))
        {
            var old = StartOld(version, program);
            Remember(version, old);
            return old;
        }
        var newest = Releases.Select(r => r.Version).Concat(Installer.Installed().Select(i => i.Version)).Max() ?? version;
        var (folder, shared) = SaveGuard.Prepare(_userData, version, ReleaseList.Parse(State.SavesVersion), newest);
        Store(State with { SavesVersion = shared?.ToString(3) });
        var start = StartInfo(program);
        if (folder is not null) start.Environment["GDE_SAVES"] = folder;
        if (openGl)
            foreach (var argument in (string[])[.. RendererFallback.OpenGlArguments, "--", RendererFallback.Trial])
                start.ArgumentList.Add(argument);
        var game = Run(start);
        Remember(version, game);
        return game;
    }

    /// <summary>
    /// A version of the JavaScript game. From 0.60.2: backup first, then on a copy of its own; GDE_DEV with
    /// GDE_TEST_PROFILE is how that game takes another profile folder (desktop/main.js); it also keeps it from
    /// registering links. Before that (Windows): on an empty profile of its own, nothing of the real one is read.
    /// </summary>
    private Process StartOld(Version version, string program)
    {
        if (NeedsWarning(version)) throw new LauncherException("warning");
        var start = StartInfo(program);
        if (version < ReleaseList.FirstWithOwnProfile)
        {
            if (Platform != Platform.Windows || !Redirectable()) throw new LauncherException("isolation");
            OldProfile.Isolate(version, start);
            return Run(start);
        }
        start.Environment["GDE_DEV"] = "1";
        start.Environment["GDE_TEST_PROFILE"] = Path.GetFullPath(OldProfile.Prepare(version));
        return Run(start);
    }

    /// <summary>
    /// Whether Windows finds AppData through %USERPROFILE%, as it does unless the folder was moved. Only then does
    /// another USERPROFILE give a program another AppData.
    /// </summary>
    public Func<bool> Redirectable { get; set; } = () => OperatingSystem.IsWindows()
        && Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") is { } folders
        && Default(folders, "AppData", @"%USERPROFILE%\AppData\Roaming") && Default(folders, "Local AppData", @"%USERPROFILE%\AppData\Local");

    [SupportedOSPlatform("windows")]
    private static bool Default(RegistryKey folders, string name, string value) =>
        string.Equals(folders.GetValue(name, null, RegistryValueOptions.DoNotExpandEnvironmentNames) as string, value, StringComparison.OrdinalIgnoreCase);

    /// <summary>The game must read its own data and saves, whatever this shell happens to carry.</summary>
    private static ProcessStartInfo StartInfo(string program)
    {
        var start = new ProcessStartInfo(program) { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(program) };
        foreach (var name in start.Environment.Keys.ToArray())
            if (name.StartsWith("GDE_", StringComparison.OrdinalIgnoreCase) || name.StartsWith("GTE_", StringComparison.OrdinalIgnoreCase)
                || name is "ELECTRON_RUN_AS_NODE")
                start.Environment.Remove(name);
        return start;
    }

    private Process Run(ProcessStartInfo start)
    {
        try
        {
            return Launch(start) ?? throw new LauncherException("start");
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
