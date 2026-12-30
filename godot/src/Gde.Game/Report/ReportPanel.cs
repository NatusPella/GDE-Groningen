using Gde.Game.Controls;
using Gde.Game.Touch;
using Gde.Game.Ui;
using Gde.Core;
using Godot;

namespace Gde.Game.Reporting;

/// <summary>
/// The "Meld dit" screen: a category, a short note and "Bewaren"; afterwards where it is kept, with a button that
/// opens the folder. It works while the tree is paused.
/// </summary>
public sealed partial class ReportPanel : CanvasLayer
{
    private readonly Texts _texts;
    private readonly Texture2D? _picture;
    private readonly List<Button> _categories = [];
    private Control _body = null!;
    private Button _keep = null!;
    private LineEdit _note = null!;
    private string? _chosen;

    /// <summary>Writes the report and returns the folder name, or null when it failed.</summary>
    public Func<string, string, string?>? Keep { get; init; }
    public Action? OpenFolder { get; init; }
    public event Action? Closed;

    public ReportPanel(Texts texts, Texture2D? picture)
    {
        (_texts, _picture) = (texts, picture);
        // above the menu and the map, under the on-screen keys of a controller
        Layer = 30;
        ProcessMode = ProcessModeEnum.Always;
    }

    private string T(string key) => _texts[new TextKey(key)];

    public override void _Ready()
    {
        var shade = new ColorRect { Color = new Color(UiTheme.Ink, 0.6f) };
        shade.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(shade);
        var centre = new CenterContainer();
        centre.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(centre);
        var column = UiTheme.Column(14);
        column.CustomMinimumSize = new Vector2(760, 0);
        _body = column;
        centre.AddChild(UiTheme.Card(column));
        Choose();
    }

    private void Choose()
    {
        _body.AddChild(UiTheme.Title("flag", T("report.title")));
        if (_picture is not null)
            _body.AddChild(new TextureRect
            {
                Texture = _picture, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new Vector2(0, 200),
                StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
            });
        _body.AddChild(UiTheme.Label(T("report.what")));
        var grid = new GridContainer { Columns = 3 };
        grid.AddThemeConstantOverride("h_separation", 14);
        grid.AddThemeConstantOverride("v_separation", 14);
        var group = new ButtonGroup();
        foreach (var id in ProblemReport.Categories)
        {
            var button = UiTheme.Button(T("report.category." + id), () => Pick(id));
            (button.ToggleMode, button.ButtonGroup, button.SizeFlagsHorizontal) = (true, group, Control.SizeFlags.ExpandFill);
            // what is chosen stays yellow, not only while it has the focus
            UiTheme.State(button, "pressed", UiTheme.Sheet(UiTheme.Yellow, 3));
            _categories.Add(button);
            grid.AddChild(button);
        }
        _body.AddChild(grid);
        _note = new LineEdit { PlaceholderText = T("report.note"), AccessibilityName = T("report.note"), MaxLength = ProblemReport.NoteLength };
        _note.TextSubmitted += _ => Save();
        _body.AddChild(_note);
        var local = UiTheme.Label(T("report.local"), UiTheme.HelpSize);
        local.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _body.AddChild(local);
        var row = UiTheme.Row(14);
        _keep = UiTheme.Button(T("report.keep"), Save, true);
        _keep.Disabled = true;
        row.AddChild(_keep);
        row.AddChild(UiTheme.Button(T("report.cancel"), Close));
        _body.AddChild(row);
        _categories[0].CallDeferred(Control.MethodName.GrabFocus);
    }

    private void Pick(string id)
    {
        _chosen = id;
        _keep.Disabled = false;
        // with a keyboard or mouse the note can be typed at once; a controller saves at once and goes up to type
        if (GameInput.Shared?.Device == InputDevice.Pad) _keep.GrabFocus();
        else Callable.From(TypeNote).CallDeferred();
    }

    private void TypeNote()
    {
        if (!IsInstanceValid(_note) || !_note.IsInsideTree()) return;
        _note.GrabFocus();
        _note.Edit();
    }

    private void Save()
    {
        if (_chosen is null) return;
        var folder = Keep?.Invoke(_chosen, _note.Text);
        foreach (var child in _body.GetChildren())
        {
            _body.RemoveChild(child);
            child.QueueFree();
        }
        _categories.Clear();
        var said = UiTheme.Label(folder is null ? T("report.failed") : string.Format(T("report.kept"), folder));
        said.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _body.AddChild(said);
        var row = UiTheme.Row(14);
        var done = UiTheme.Button(T("report.done"), Close, true);
        row.AddChild(done);
        if (folder is not null) row.AddChild(UiTheme.Button(T("report.open"), () => OpenFolder?.Invoke()));
        _body.AddChild(row);
        done.CallDeferred(Control.MethodName.GrabFocus);
    }

    public void Close()
    {
        Closed?.Invoke();
        QueueFree();
    }

    // Esc and B close; typing and the arrows go on to the screen itself
    public override void _Input(InputEvent happened)
    {
        if (ScreenKeyboard.IsOpen || !happened.IsActionPressed("ui_cancel")) return;
        GetViewport().SetInputAsHandled();
        Close();
    }
}
