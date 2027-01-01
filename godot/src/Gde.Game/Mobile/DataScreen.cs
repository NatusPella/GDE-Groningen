using Gde.Core;
using Gde.Game.Ui;
using Gde.Launcher;
using Godot;

namespace Gde.Game.Mobile;

/// <summary>
/// The first start without data: one button fetches the data zips of this version from GitHub (ADR 0126), or the
/// player picks zips he has already. Either way they are unpacked, and the game starts.
/// </summary>
public partial class DataScreen : CanvasLayer
{
    private readonly Texts _texts = null!;
    private readonly string _root = null!, _program = null!;
    private readonly bool _audio;
    private readonly Uri _release = null!;
    private readonly Origin _origin = null!;
    private Label _status = null!;
    private Button _fetch = null!, _pick = null!, _stop = null!;
    private ProgressBar _bar = null!, _unpacked = null!;
    private Downloads? _downloads;
    private DataDownload? _download;
    private CancellationTokenSource? _cancel;
    /// <summary>What the player agreed to see: set between the question and the download.</summary>
    private IReadOnlyList<DataFile>? _plan;
    private volatile DataProgress? _progress;
    private volatile float _done;
    private Task? _work;
    private Action? _then;

    public DataScreen() => throw new NotSupportedException();

    public DataScreen(Texts texts, string root, string program, bool audio, Uri release, Origin origin) =>
        (_texts, _root, _program, _audio, _release, _origin) = (texts, root, program, audio, release, origin);

    private IReadOnlyList<string> Missing() => DataInstall.Missing(_root, _program, _audio);

    private string Folder => Path.Combine(Path.GetDirectoryName(_root)!, "gde-download");

    public override void _Ready()
    {
        Directory.CreateDirectory(_root);
        MouseGrab.Release();
        var back = new ColorRect { Color = new Color("f3ead3") };
        back.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(back);
        var centre = new CenterContainer();
        centre.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(centre);
        var column = UiTheme.Column(18);
        column.CustomMinimumSize = new Vector2(1100, 0);
        centre.AddChild(column);
        column.AddChild(UiTheme.Label(T("mobile.data.title"), 40, true, UiTheme.Green));
        var why = UiTheme.Label(T("mobile.data.why"), UiTheme.ButtonSize, false, UiTheme.Green);
        why.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(why);
        column.AddChild(_status = UiTheme.Label("", UiTheme.ButtonSize, true, UiTheme.Green));
        _status.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(_bar = new ProgressBar { MaxValue = 1, Step = 0, Visible = false, CustomMinimumSize = new Vector2(0, 32) });
        column.AddChild(_unpacked = new ProgressBar { MaxValue = 1, Step = 0, Visible = false, CustomMinimumSize = new Vector2(0, 16) });
        var buttons = new HBoxContainer();
        buttons.AddThemeConstantOverride("separation", 24);
        column.AddChild(buttons);
        buttons.AddChild(_fetch = UiTheme.Button("", Fetch, true));
        buttons.AddChild(_pick = UiTheme.Button(T("mobile.data.pick"), Pick));
        buttons.AddChild(_stop = UiTheme.Button("", Stop));
        Idle(null);
        // for a keyboard or a controller
        _fetch.GrabFocus();
    }

    public override void _ExitTree()
    {
        _cancel?.Cancel();
        _downloads?.Dispose();
    }

    public override void _Process(double delta)
    {
        if (_work is null) return;
        if (_progress is { } now) Report(now);
        else _bar.Value = _done;
        if (!_work.IsCompleted) return;
        var error = _work.Exception?.GetBaseException();
        var stopped = _work.IsCanceled || error is OperationCanceledException;
        var then = _then;
        (_work, _then, _progress) = (null, null, null);
        _cancel?.Dispose();
        _cancel = null;
        if (error is not null && !stopped) GD.PushError(error.ToString());
        if (stopped || error is not null) Idle(stopped ? null : error);
        else then?.Invoke();
    }

    private string T(string key) => _texts[new TextKey(key)];

    private string F(string key, params object[] values) => string.Format(DutchCulture.Culture, T(key), values);

    private static double Gigabytes(long bytes) => Math.Ceiling(bytes / 1e8) / 10;

    private long FreeSpace()
    {
        using var dir = DirAccess.Open(_root);
        return dir is null ? -1 : (long)dir.GetSpaceLeft();
    }

    private void Buttons(string? fetch, bool pick, string? stop)
    {
        _fetch.Visible = fetch is not null;
        _fetch.Text = fetch ?? "";
        _pick.Visible = pick;
        _stop.Visible = stop is not null;
        _stop.Text = stop ?? "";
    }

    private void Idle(Exception? error)
    {
        _plan = null;
        _bar.Visible = _unpacked.Visible = false;
        var missing = Missing();
        var parts = new List<string>();
        if (missing.Any(m => m.StartsWith("data/", StringComparison.Ordinal))) parts.Add(T("mobile.data.world"));
        if (missing.Any(m => m.StartsWith("game/", StringComparison.Ordinal))) parts.Add(T("mobile.data.audio"));
        var text = F("mobile.data.missing", string.Join(", ", parts));
        if (error is not null) text = T(Why(error)) + "\n" + text;
        _status.Text = text;
        Buttons(T(error is null ? "mobile.data.fetch" : "mobile.data.again"), true, null);
    }

    private static string Why(Exception error) => error switch
    {
        LauncherException { Reason: "network" or "address" } => "mobile.data.error.network",
        LauncherException e => "mobile.data.error." + e.Reason,
        InvalidDataException => "mobile.data.wrong",
        _ => "mobile.data.failed",
    };

    // the first press asks GitHub how much it is and says so; only the second one downloads
    private void Fetch()
    {
        if (_work is not null) return;
        _downloads ??= new Downloads(_origin);
        _download = new DataDownload(_downloads, _release, ProjectSettings.GetSetting("application/config/version").AsString(), _root, Folder,
            _program, _audio);
        _cancel = new CancellationTokenSource();
        var cancel = _cancel.Token;
        var download = _download;
        if (_plan is { } plan)
        {
            _plan = null;
            _bar.Value = _unpacked.Value = 0;
            _bar.Visible = _unpacked.Visible = true;
            Buttons(null, false, T("mobile.data.stop"));
            _status.Text = T("mobile.data.busy");
            _then = () => GetTree().ReloadCurrentScene();
            _work = Task.Run(() => download.Run(plan, FreeSpace, p => _progress = p, cancel));
            return;
        }
        Buttons(null, false, T("mobile.data.stop"));
        _status.Text = T("mobile.data.asking");
        var asked = Task.Run(() => download.Plan(cancel));
        _then = () => Ask(asked.Result);
        _work = asked;
    }

    private void Ask(IReadOnlyList<DataFile> files)
    {
        if (files.Count == 0)
        {
            GetTree().ReloadCurrentScene();
            return;
        }
        var need = _download!.Space(files);
        var free = FreeSpace();
        if (free >= 0 && free < need)
        {
            Idle(null);
            _status.Text = F("mobile.data.space", Gigabytes(need), Math.Floor(free / 1e8) / 10);
            return;
        }
        _plan = files;
        _status.Text = F(OS.HasFeature("mobile") || _audio ? "mobile.data.confirm" : "mobile.data.confirm.desktop",
            Gigabytes(_download.Remaining(files)), Gigabytes(need));
        Buttons(T("mobile.data.start"), false, T("mobile.data.cancel"));
        _fetch.GrabFocus();
    }

    // the upper bar is what has arrived, the lower one what is unpacked; both run at the same time
    private void Report(DataProgress now)
    {
        var text = Line(now.Step, now.Part, now);
        if (now.Meanwhile is { } beside) text += "\n" + Line(beside, now.MeanwhilePart, now);
        _status.Text = text + "\n" + T("mobile.data.busy");
        _bar.Value = (double)now.Done / Math.Max(1, now.Total);
        _unpacked.Value = (double)now.Unpacked / Math.Max(1, now.Total);
    }

    private string Line(DataStep step, int part, DataProgress now)
    {
        var key = step switch { DataStep.Download => "mobile.data.downloading", DataStep.Check => "mobile.data.checking", _ => "mobile.data.unpacking" };
        return F(key, part, now.Parts, now.Done / 1_000_000, now.Total / 1_000_000);
    }

    private void Stop()
    {
        if (_work is null) Idle(null);
        else _cancel?.Cancel();
    }

    private void Pick() =>
        DisplayServer.FileDialogShow(T("mobile.data.pick"), "", "", false, DisplayServer.FileDialogMode.OpenFiles,
            ["*.zip ; ZIP ; application/zip"], Callable.From((bool chosen, string[] paths, int filter) =>
            {
                if (chosen && paths.Length > 0) Callable.From(() => Unpack(paths)).CallDeferred();
            }));

    private void Unpack(string[] paths)
    {
        if (_work is not null) return;
        Directory.CreateDirectory(_root);
        long needed = 0;
        var first = new HashSet<string>();
        try
        {
            foreach (var path in paths)
            {
                using var zip = GodotFileStream.Open(path);
                needed += DataInstall.Size(zip);
                if (DataInstall.BeginsWorld(zip)) first.Add(path);
            }
        }
        catch (Exception e) when (e is IOException or InvalidDataException)
        {
            GD.PushError(e.ToString());
            Idle(e);
            return;
        }
        if (FreeSpace() is var free and >= 0 && free < needed)
        {
            _status.Text = F("mobile.data.space", Gigabytes(needed), Math.Floor(free / 1e8) / 10);
            return;
        }
        _done = 0;
        _bar.Value = 0;
        _bar.Visible = true;
        Buttons(null, false, null);
        _status.Text = T("mobile.data.busy");
        _then = () =>
        {
            if (Missing().Count > 0)
            {
                Idle(null);
                return;
            }
            // what a stopped download left is not needed any more
            if (Directory.Exists(Folder)) Directory.Delete(Folder, recursive: true);
            GetTree().ReloadCurrentScene();
        };
        paths = [.. paths.OrderByDescending(first.Contains)];
        _work = Task.Run(() =>
        {
            // an older world has tiles the new one must not keep
            if (first.Count > 0 && Missing().Contains(DataInstall.World[0])) DataInstall.Clear(_root, world: true, audio: false);
            // what is picked by hand may be anything
            DataInstall.Forget(_root);
            for (var i = 0; i < paths.Length; i++)
            {
                using var zip = GodotFileStream.Open(paths[i]);
                var index = i;
                DataInstall.Unpack(zip, _root, share => _done = (index + (float)share) / paths.Length);
            }
        });
    }
}
