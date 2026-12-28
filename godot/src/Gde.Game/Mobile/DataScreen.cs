using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Mobile;

/// <summary>The first start on a phone: the player picks the data zips, they are unpacked, and the game starts.</summary>
public partial class DataScreen : CanvasLayer
{
    private readonly Texts _texts = null!;
    private Label _status = null!;
    private Button _pick = null!;
    private ProgressBar _bar = null!;
    private volatile float _done;
    private Task? _work;

    public DataScreen() => throw new NotSupportedException();

    public DataScreen(Texts texts) => _texts = texts;

    public override void _Ready()
    {
        var back = new ColorRect { Color = new Color("f3ead3") };
        back.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(back);
        var centre = new CenterContainer();
        centre.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(centre);
        var column = UiTheme.Column(18);
        column.CustomMinimumSize = new Vector2(820, 0);
        centre.AddChild(column);
        column.AddChild(UiTheme.Label(T("mobile.data.title"), 40, true, UiTheme.Green));
        var why = UiTheme.Label(T("mobile.data.why"), UiTheme.ButtonSize, false, UiTheme.Green);
        why.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(why);
        column.AddChild(_status = UiTheme.Label("", UiTheme.ButtonSize, true, UiTheme.Green));
        _status.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(_bar = new ProgressBar { MaxValue = 1, Visible = false, CustomMinimumSize = new Vector2(0, 24) });
        column.AddChild(_pick = UiTheme.Button(T("mobile.data.pick"), Pick, true));
        Show(null);
    }

    public override void _Process(double delta)
    {
        if (_work is null) return;
        _bar.Value = _done;
        if (!_work.IsCompleted) return;
        var error = _work.Exception?.GetBaseException();
        _work = null;
        if (error is not null) GD.PushError(error.ToString());
        _bar.Visible = false;
        _pick.Disabled = false;
        DisplayServer.ScreenSetKeepOn(false);
        if (error is null && DataInstall.Missing(GamePaths.Root).Count == 0) GetTree().ReloadCurrentScene();
        else Show(error);
    }

    private string T(string key) => _texts[new TextKey(key)];

    private void Show(Exception? error)
    {
        var missing = DataInstall.Missing(GamePaths.Root);
        var parts = new List<string>();
        if (missing.Any(m => m.StartsWith("data/", StringComparison.Ordinal))) parts.Add(T("mobile.data.world"));
        if (missing.Any(m => m.StartsWith("game/", StringComparison.Ordinal))) parts.Add(T("mobile.data.audio"));
        var text = string.Format(T("mobile.data.missing"), string.Join(", ", parts));
        if (error is not null) text = T(error is InvalidDataException ? "mobile.data.wrong" : "mobile.data.failed") + "\n" + text;
        _status.Text = text;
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
        var root = GamePaths.Root;
        Directory.CreateDirectory(root);
        long needed = 0;
        try
        {
            foreach (var path in paths)
            {
                using var zip = GodotFileStream.Open(path);
                needed += DataInstall.Size(zip);
            }
        }
        catch (Exception e) when (e is IOException or InvalidDataException)
        {
            GD.PushError(e.ToString());
            Show(e);
            return;
        }
        using (var dir = DirAccess.Open(root))
            if (dir is not null && (long)dir.GetSpaceLeft() is var free && free < needed)
            {
                _status.Text = string.Format(T("mobile.data.space"), Math.Ceiling(needed / 1e9), Math.Floor(free / 1e9));
                return;
            }
        _done = 0;
        _bar.Visible = true;
        _pick.Disabled = true;
        _status.Text = T("mobile.data.busy");
        // unpacking takes minutes: the screen must not go to sleep
        DisplayServer.ScreenSetKeepOn(true);
        _work = Task.Run(() =>
        {
            for (var i = 0; i < paths.Length; i++)
            {
                using var zip = GodotFileStream.Open(paths[i]);
                var index = i;
                DataInstall.Unpack(zip, root, share => _done = (index + (float)share) / paths.Length);
            }
        });
    }
}
