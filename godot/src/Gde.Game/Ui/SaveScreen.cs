using Gde.Core;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The save slots: save, load, rename, delete and bring an export of the old game along.</summary>
public partial class SaveScreen(SaveMenu saves, Texts texts) : VBoxContainer
{
    private Label _status = null!;
    private VBoxContainer _list = null!;
    private Button _new = null!;

    /// <summary>Before a game runs there is nothing to save.</summary>
    public bool LoadOnly { get; init; }
    /// <summary>With others in the session loading is not offered.</summary>
    public bool NoLoad { get; init; }
    public Action<int>? ProposeLoad { get; init; }
    public event Action<TextKey>? Loaded;

    public override void _Ready()
    {
        AddThemeConstantOverride("separation", 12);
        _status = UiTheme.Label("");
        _status.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _status.Visible = false;
        AddChild(_status);
        var top = UiTheme.Row();
        AddChild(top);
        _new = UiTheme.Button(texts[new("ui.save.new")], () => Report(saves.Save(null, texts[new("ui.save.name")])), true);
        _new.Visible = !LoadOnly;
        top.AddChild(_new);
        top.AddChild(UiTheme.Button(texts[new("ui.save.import")], PickImport));
        // APPDATA first, so a test profile is what gets looked at
        if (Gde.Saving.OldDesktopApp.Present(System.Environment.GetEnvironmentVariable("APPDATA")
                ?? System.Environment.GetFolderPath(System.Environment.SpecialFolder.ApplicationData)))
        {
            var hint = UiTheme.Label(texts[Gde.Saving.SavingTexts.OldAppFound], UiTheme.HelpSize);
            hint.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            AddChild(hint);
        }
        var scroll = new ScrollContainer { SizeFlagsVertical = SizeFlags.ExpandFill, FollowFocus = true };
        AddChild(scroll);
        _list = UiTheme.Column(10);
        var margin = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        margin.AddThemeConstantOverride("margin_right", 8);
        margin.AddThemeConstantOverride("margin_bottom", 8);
        scroll.AddChild(margin);
        margin.AddChild(_list);
        List();
    }

    private void List()
    {
        foreach (var child in _list.GetChildren()) { _list.RemoveChild(child); child.QueueFree(); }
        var rows = saves.Rows();
        if (rows.Count == 0) _list.AddChild(UiTheme.Label(texts[SaveMenu.Empty]));
        foreach (var row in rows) _list.AddChild(Row(row));
    }

    private Control Row(SaveRow row)
    {
        var line = UiTheme.Row();
        var about = UiTheme.Column(0);
        about.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        about.AddChild(UiTheme.Label(row.Name.Length > 0 ? row.Name : texts[new("ui.save.name")], UiTheme.ButtonSize, true));
        about.AddChild(UiTheme.Label(row.Problem is { } problem ? texts[problem] : UiFormat.Date(row.SavedAt.ToLocalTime()), UiTheme.HelpSize));
        line.AddChild(about);

        if (row.CanLoad && !NoLoad) line.AddChild(UiTheme.Button(texts[new("ui.load")], () => Load(row.Slot)));
        if (!LoadOnly && row.CanOverwrite)
            line.AddChild(UiTheme.Button(texts[new("ui.save.over")], () => Confirm(line, "ui.save.overwrite", () => Report(saves.Save(row.Slot, row.Name)))));
        if (row.CanLoad) line.AddChild(UiTheme.Button(texts[new("ui.save.rename")], () => Rename(line, row)));
        if (row.CanLoad) line.AddChild(UiTheme.Button(texts[new("ui.save.export")], () => PickExport(row)));
        line.AddChild(UiTheme.Button(texts[new("ui.save.delete")], () => Confirm(line, "ui.save.delete_ask", () => Report(saves.Delete(row.Slot)))));
        return line;
    }

    private void Load(int slot)
    {
        var result = saves.Load(slot);
        if (result.Ok) Loaded?.Invoke(result.Message);
        else
        {
            if (result.Message == SaveMenu.GroupDecides) ProposeLoad?.Invoke(slot);
            Report(result);
        }
    }

    // the safe answer has the focus
    private void Confirm(HBoxContainer line, string question, Action yes)
    {
        Clear(line);
        var label = UiTheme.Label(texts[new(question)]);
        label.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        line.AddChild(label);
        var no = UiTheme.Button(texts[new("ui.no")], () => List(), true);
        line.AddChild(no);
        line.AddChild(UiTheme.Button(texts[new("ui.yes")], yes));
        no.GrabFocus();
    }

    private void Rename(HBoxContainer line, SaveRow row)
    {
        Clear(line);
        var edit = new LineEdit { Text = row.Name, MaxLength = 40, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        line.AddChild(edit);
        void Done()
        {
            saves.Rename(row.Slot, edit.Text);
            List();
        }
        edit.TextSubmitted += _ => Done();
        line.AddChild(UiTheme.Button(texts[new("ui.ok")], Done, true));
        line.AddChild(UiTheme.Button(texts[new("ui.cancel")], () => List()));
        edit.GrabFocus();
    }

    private static void Clear(Container line)
    {
        foreach (var child in line.GetChildren()) { line.RemoveChild(child); child.QueueFree(); }
    }

    private void Report(SaveResult result)
    {
        _status.Text = texts[result.Message];
        _status.Visible = true;
        List();
        if (_new.Visible) _new.GrabFocus();
    }

    private void PickExport(SaveRow row)
    {
        var dialog = new FileDialog
        {
            FileMode = FileDialog.FileModeEnum.SaveFile,
            Access = FileDialog.AccessEnum.Filesystem,
            UseNativeDialog = true,
            Filters = ["*.json"],
            CurrentFile = $"gde-opslag-{row.Slot}.json",
        };
        dialog.FileSelected += path => { Report(saves.Export(row.Slot, path)); dialog.QueueFree(); };
        dialog.Canceled += dialog.QueueFree;
        AddChild(dialog);
        dialog.PopupCentered(new Vector2I(800, 600));
    }

    private void PickImport()
    {
        var dialog = new FileDialog
        {
            FileMode = FileDialog.FileModeEnum.OpenFile,
            Access = FileDialog.AccessEnum.Filesystem,
            UseNativeDialog = true,
            Filters = ["*.json,*.gde,*.txt"],
        };
        dialog.FileSelected += path =>
        {
            var info = new FileInfo(path);
            // the importer refuses large files too; this avoids reading one first
            Report(info.Exists && info.Length <= 2L * Gde.Saving.JsExportAll.MaxChars
                ? saves.Import(File.ReadAllText(path))
                : new SaveResult(false, Gde.Saving.SavingTexts.ImportTooLarge));
            dialog.QueueFree();
        };
        dialog.Canceled += dialog.QueueFree;
        AddChild(dialog);
        dialog.PopupCentered(new Vector2I(800, 600));
    }
}
