using Gde.Core;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// Saved games (the design prototype of 21-12). In the menu: the picture of the last save with "Nu opslaan" and the tiles
/// Spellen, Hoofdmenu, Terug naar vorige and Afsluiten. "Spellen" and the title screen show one card per game.
/// </summary>
public partial class SaveScreen(SaveMenu saves, Texts texts) : VBoxContainer
{
    private const int PhotoHigh = 195, CardHigh = 310;

    private readonly Dictionary<int, Button> _cards = [];
    private SaveRow? _selected;
    private HFlowContainer _actions = null!;
    private string _status = "";

    /// <summary>Over the title screen there is nothing to save.</summary>
    public bool LoadOnly { get; init; }
    /// <summary>With others in the session loading is not offered.</summary>
    public bool NoLoad { get; init; }
    public Action<int>? ProposeLoad { get; init; }
    public event Action<TextKey>? Loaded;

    public Func<bool>? Autosaves { get; init; }
    public Action? ToTitle { get; init; }
    public Action? Quit { get; init; }
    /// <summary>What "Vrije plek" does over the title screen: a new game.</summary>
    public Action? Fresh { get; init; }

    public override void _Ready()
    {
        AddThemeConstantOverride("separation", 18);
        SizeFlagsHorizontal = SizeFlags.ExpandFill;
        if (LoadOnly) Grid();
        else Overview();
    }

    private string T(string key) => texts[new(key)];

    // ---- the menu page

    private void Overview()
    {
        Clear(this);
        var latest = saves.Rows() is [var first, ..] ? first : (SaveRow?)null;
        var columns = UiTheme.Row(UiKit.ColumnGap);
        columns.SizeFlagsVertical = SizeFlags.ExpandFill;
        AddChild(columns);

        var left = UiTheme.Column(15);
        left.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        columns.AddChild(left);
        var photo = Photo(latest, 135);
        photo.SizeFlagsVertical = SizeFlags.ExpandFill;
        photo.CustomMinimumSize = new Vector2(0, 240);
        left.AddChild(photo);
        if (latest is { } saved)
        {
            if (DateTimeOffset.UtcNow - saved.SavedAt < TimeSpan.FromMinutes(2)) photo.AddChild(Chip("check", T("ui.e.save.just")));
            var line = UiTheme.Row(15);
            var name = UiTheme.Label(NameOf(saved), 42, true);
            name.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            name.ClipText = true;
            name.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
            line.AddChild(name);
            line.AddChild(Fact("clock", Played(saved.PlaySeconds)));
            left.AddChild(line);
        }
        var now = UiKit.Knob("floppy-disk", T("ui.e.save.now"), () =>
        {
            _status = texts[saves.Quick(T("ui.save.name")).Message];
            Overview();
        }, true, Controls.GameInput.Cap("menu_accept", T("title.keys.enter"), k => T(k)));
        now.AddToGroup(PauseMenu.Primary);
        left.AddChild(now);
        if (_status.Length > 0) left.AddChild(UiTheme.Label(_status, UiTheme.HelpSize));

        var tiles = new GridContainer { Columns = 2, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        tiles.AddThemeConstantOverride("h_separation", 24);
        tiles.AddThemeConstantOverride("v_separation", 24);
        columns.AddChild(tiles);
        void Tile(string icon, string key, Action pressed)
        {
            var tile = UiKit.Tile(icon, T(key), pressed, iconSize: 60);
            (tile.SizeFlagsHorizontal, tile.SizeFlagsVertical) = (SizeFlags.ExpandFill, SizeFlags.ExpandFill);
            tiles.AddChild(tile);
        }
        Tile("folder-open", "title.games", Grid);
        if (ToTitle is not null) Tile("list", "ui.e.save.title", () => Ask("list", "ui.e.title.ask", TitleNote(), "ui.e.save.title", ToTitle));
        if (CanPick && latest is { CanLoad: true } back)
            Tile("arrow-counter-clockwise", "ui.e.save.previous", () => Ask("arrow-counter-clockwise", "ui.e.previous.ask",
                string.Format(T("ui.e.previous.note"), UiFormat.Date(back.SavedAt.ToLocalTime())) + (NoLoad ? " " + T("ui.save.propose.note") : ""), "ui.e.save.previous", () => Load(back.Slot)));
        if (Quit is not null) Tile("power", "ui.e.save.quit", () => Ask("power", "ui.e.quit.ask", QuitNote(), "ui.e.save.quit", Quit));
    }

    // only what the code does: the game saves on the way out when that setting is on
    private string TitleNote() => (NoLoad ? T("ui.e.title.group") + " " : "") + QuitNote();

    private string QuitNote() => T(Autosaves?.Invoke() == true ? "ui.e.quit.saved" : "ui.e.quit.lost");

    private void Ask(string icon, string question, string note, string yes, Action done)
    {
        Clear(this);
        var column = UiTheme.Column(24);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        column.SizeFlagsVertical = SizeFlags.ExpandFill;
        AddChild(column);
        var sign = UiKit.Picture(icon, 114, UiTheme.Ink);
        sign.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        column.AddChild(sign);
        var title = UiTheme.Label(T(question), UiTheme.HeadingSize, true);
        title.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(title);
        var about = UiTheme.Label(note);
        about.HorizontalAlignment = HorizontalAlignment.Center;
        about.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(about);
        var buttons = UiTheme.Row(24);
        buttons.Alignment = BoxContainer.AlignmentMode.Center;
        column.AddChild(buttons);
        // the menu goes away with the answer: not inside this click
        var ok = UiKit.Knob(icon, T(yes), () => Callable.From(done).CallDeferred(), true);
        buttons.AddChild(ok);
        var no = UiKit.Knob("arrow-left", T("ui.back"), Overview);
        buttons.AddChild(no);
        no.CallDeferred(Control.MethodName.GrabFocus);
    }

    // ---- the cards

    private void Grid()
    {
        Clear(this);
        _cards.Clear();
        var rows = saves.Rows();
        // APPDATA first, so a test profile is what gets looked at
        if (Gde.Saving.OldDesktopApp.Present(System.Environment.GetEnvironmentVariable("APPDATA")
                ?? System.Environment.GetFolderPath(System.Environment.SpecialFolder.ApplicationData)))
            AddChild(UiTheme.Label(texts[Gde.Saving.SavingTexts.OldAppFound], UiTheme.HelpSize));
        if (_status.Length > 0) AddChild(UiTheme.Label(_status, UiTheme.HelpSize));

        // one row of four is shown, more scrolls: the sheet never climbs over the wordmark
        var scroll = new ScrollContainer { FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(0, CardHigh + 24) };
        if (!LoadOnly) scroll.SizeFlagsVertical = SizeFlags.ExpandFill;
        AddChild(scroll);
        var inset = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) inset.AddThemeConstantOverride(side, 12);
        scroll.AddChild(inset);
        var grid = new GridContainer { Columns = 4, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        grid.AddThemeConstantOverride("h_separation", 24);
        grid.AddThemeConstantOverride("v_separation", 24);
        inset.AddChild(grid);
        foreach (var row in rows) grid.AddChild(Card(row));
        grid.AddChild(FreeCard());

        // wraps: a row that cannot would widen the whole page and push the cards off it
        _actions = new HFlowContainer();
        _actions.AddThemeConstantOverride("h_separation", 21);
        _actions.AddThemeConstantOverride("v_separation", 15);
        AddChild(_actions);
        _selected = rows.Count == 0 ? null : rows.Find(r => r.Slot == _selected?.Slot) is { Slot: > 0 } kept ? kept : rows[0];
        Actions();
        if (_selected is { } chosen) _cards[chosen.Slot].CallDeferred(Control.MethodName.GrabFocus);
    }

    private Button Card(SaveRow row)
    {
        var column = UiTheme.Column(9);
        var photo = Photo(row, 90);
        photo.CustomMinimumSize = new Vector2(0, PhotoHigh);
        column.AddChild(photo);
        var name = UiTheme.Label(NameOf(row), UiTheme.TileSize, true);
        name.HorizontalAlignment = HorizontalAlignment.Center;
        name.ClipText = true;
        name.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
        column.AddChild(name);
        var facts = UiTheme.Row(18);
        facts.Alignment = BoxContainer.AlignmentMode.Center;
        if (row.Problem is { } problem)
        {
            var broken = UiTheme.Label(texts[problem], UiTheme.HelpSize, false, UiTheme.DangerInk);
            (broken.ClipText, broken.SizeFlagsHorizontal) = (true, SizeFlags.ExpandFill);
            facts.AddChild(broken);
        }
        else
        {
            facts.AddChild(Fact("clock", Played(row.PlaySeconds)));
            if (row.Place is { } place) facts.AddChild(Fact("map-pin", place));
            if (row.Money is { } money) facts.AddChild(Fact("coins", UiFormat.Money(money)));
        }
        column.AddChild(facts);
        var card = Framed(column);
        card.TooltipText = UiFormat.Date(row.SavedAt.ToLocalTime());
        _cards[row.Slot] = card;
        var mouse = false;
        card.GuiInput += happened =>
        {
            if (happened is not InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left } click) return;
            mouse = true;
            if (click.DoubleClick && row.CanLoad && CanPick) Callable.From(() => Load(row.Slot)).CallDeferred();
        };
        // a click chooses the card, so that the buttons under the row are about it; Enter and the pad load at once
        card.Pressed += () =>
        {
            if (!mouse && row.CanLoad && CanPick) Load(row.Slot);
            else Select(row);
            mouse = false;
        };
        card.FocusEntered += () => Select(row);
        return card;
    }

    private Button FreeCard()
    {
        var column = UiTheme.Column(9);
        var blank = new PanelContainer { CustomMinimumSize = new Vector2(0, PhotoHigh) };
        UiTheme.Panel(blank, new PrintBox { BgColor = UiTheme.Paper2 });
        UiKit.Raster(blank, 0);
        var plus = UiKit.Picture("plus", 90, UiTheme.Ink);
        plus.StretchMode = TextureRect.StretchModeEnum.KeepCentered;
        blank.AddChild(plus);
        column.AddChild(blank);
        var name = UiTheme.Label(T("ui.e.save.free"), UiTheme.TileSize, true);
        name.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(name);
        var card = Framed(column);
        card.Pressed += () =>
        {
            if (LoadOnly) Callable.From(() => Fresh?.Invoke()).CallDeferred();
            else Report(saves.Save(null, T("ui.save.name")));
        };
        return card;
    }

    private static Button Framed(Control content)
    {
        var card = new Button { CustomMinimumSize = new Vector2(0, CardHigh), SizeFlagsHorizontal = SizeFlags.ExpandFill, ClipContents = false };
        static void Deaf(Node node)
        {
            if (node is Control control) control.MouseFilter = MouseFilterEnum.Ignore;
            foreach (var child in node.GetChildren()) Deaf(child);
        }
        Deaf(content);
        card.AddChild(content);
        content.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        (content.OffsetLeft, content.OffsetTop, content.OffsetRight, content.OffsetBottom) = (UiTheme.Edge, UiTheme.Edge, -UiTheme.Edge, -UiTheme.Edge);
        return card;
    }

    private void Select(SaveRow row)
    {
        var same = _selected?.Slot == row.Slot;
        _selected = row;
        foreach (var (slot, card) in _cards)
            foreach (var state in new[] { "normal", "hover", "pressed" })
                if (slot == row.Slot) UiTheme.State(card, state, UiTheme.Chosen(6));
                else card.RemoveThemeStyleboxOverride(state);
        if (!same) Actions();
    }

    // what can be done with the chosen card
    private void Actions()
    {
        Clear(_actions);
        if (!LoadOnly) _actions.AddChild(UiKit.Knob("arrow-left", T("ui.back"), () => { _status = ""; Overview(); }));
        if (_selected is { } row)
        {
            if (_cards.TryGetValue(row.Slot, out var card))
                foreach (var state in new[] { "normal", "hover", "pressed" }) UiTheme.State(card, state, UiTheme.Chosen(6));
            if (row.CanLoad && CanPick) _actions.AddChild(UiKit.Knob("play", T(NoLoad ? "ui.save.propose" : "ui.load"), () => Load(row.Slot), true));
            if (!LoadOnly && row.CanOverwrite) _actions.AddChild(Hold("floppy-disk", "ui.save.over", () => Report(saves.Save(row.Slot, row.Name))));
            if (row.CanLoad)
            {
                _actions.AddChild(UiKit.Knob("pencil-simple", T("ui.e.save.rename"), () => Rename(row)));
                _actions.AddChild(UiKit.Knob("stack", T("ui.e.save.copy"), () => Report(saves.Copy(row.Slot, string.Format(T("ui.e.save.copy_name"), NameOf(row))))));
                _actions.AddChild(UiKit.Knob("upload-simple", T("ui.save.export"), () => PickExport(row)));
            }
            _actions.AddChild(Hold("trash", "ui.save.delete", () => Report(saves.Delete(row.Slot))));
        }
        var bring = UiKit.Knob("download-simple", T("ui.e.save.import"), PickImport);
        bring.TooltipText = T("ui.save.import");
        _actions.AddChild(bring);
        _actions.AddChild(UiKit.Knob("upload-simple", T("ui.save.export_all"), PickExportAll));
    }

    // in a session loading is a proposal the group votes on
    private bool CanPick => !NoLoad || ProposeLoad is not null;

    private void Load(int slot)
    {
        if (NoLoad)
        {
            ProposeLoad?.Invoke(slot);
            return;
        }
        var result = saves.Load(slot);
        if (result.Ok) Loaded?.Invoke(result.Message);
        else
        {
            if (result.Message == SaveMenu.GroupDecides) ProposeLoad?.Invoke(slot);
            Report(result);
        }
    }

    // overwriting and deleting cannot be taken back: held, not asked (the button goes with the list, so deferred)
    private HoldButton Hold(string icon, string key, Action done)
    {
        var button = new HoldButton { Text = T(key), Icon = UiKit.Art(icon, 39, UiTheme.Ink), SizeFlagsVertical = SizeFlags.ShrinkCenter };
        button.AddThemeConstantOverride("icon_max_width", 39);
        foreach (var state in new[] { "icon_normal_color", "icon_hover_color", "icon_focus_color", "icon_pressed_color" })
            UiTheme.Tint(button, state, UiTheme.DangerInk);
        button.Held += () => Callable.From(done).CallDeferred();
        return button;
    }

    private void Rename(SaveRow row)
    {
        Clear(_actions);
        var edit = new LineEdit { Text = row.Name, MaxLength = 40, CustomMinimumSize = new Vector2(600, 0) };
        _actions.AddChild(edit);
        void Done() => Callable.From(() =>
        {
            saves.Rename(row.Slot, edit.Text);
            Grid();
        }).CallDeferred();
        edit.TextSubmitted += _ => Done();
        _actions.AddChild(UiKit.Knob("check", T("ui.ok"), Done, true));
        _actions.AddChild(UiKit.Knob("x", T("ui.cancel"), () => Callable.From(Actions).CallDeferred()));
        edit.GrabFocus();
    }

    private void Report(SaveResult result)
    {
        _status = texts[result.Message];
        Callable.From(Grid).CallDeferred();
    }

    // ---- pieces

    private string NameOf(SaveRow row) => row.Name.Length > 0 ? row.Name : T("ui.save.name");

    private string Played(double seconds) => seconds < 3600
        ? string.Format(T("ui.e.save.minutes"), (int)(seconds / 60))
        : string.Format(T("ui.e.save.hours"), (int)(seconds / 3600), (int)(seconds / 60) % 60);

    private static HBoxContainer Fact(string icon, string text)
    {
        var row = UiTheme.Row(6);
        row.AddChild(UiKit.Picture(icon, 29, UiTheme.SoftInk));
        row.AddChild(UiTheme.Label(text, 22, false, UiTheme.SoftInk));
        return row;
    }

    // the picture of a slot with the face of who was played; the raster when there is none
    private Control Photo(SaveRow? row, int signSize)
    {
        var frame = new Control { ClipContents = true, MouseFilter = MouseFilterEnum.Ignore };
        Texture2D? picture = null;
        if (row is { } of && File.Exists(saves.PictureOf(of.Slot)) && Image.LoadFromFile(saves.PictureOf(of.Slot)) is { } image)
            picture = ImageTexture.CreateFromImage(image);
        if (picture is not null)
        {
            var photo = TitleArt.Cover(picture);
            frame.AddChild(photo);
            photo.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        }
        else
        {
            var blank = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore };
            UiTheme.Panel(blank, new PrintBox { BgColor = UiTheme.Paper2 });
            frame.AddChild(blank);
            blank.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
            UiKit.Raster(blank, 0);
            var sign = UiKit.Picture("camera", signSize, UiTheme.SoftInk);
            sign.StretchMode = TextureRect.StretchModeEnum.KeepCentered;
            blank.AddChild(sign);
        }
        if (row is { Problem: null, CanLoad: true } who)
        {
            var face = Face(who.Tessa);
            frame.AddChild(face);
            (face.AnchorLeft, face.AnchorRight, face.AnchorTop, face.AnchorBottom) = (1, 1, 1, 1);
            (face.OffsetLeft, face.OffsetRight, face.OffsetTop, face.OffsetBottom) = (-81, -12, -81, -12);
        }
        return frame;
    }

    private Control Face(bool tessa)
    {
        var name = T(tessa ? "wardrobe.character.anita" : "wardrobe.character.tammo");
        var face = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore, AccessibilityName = name };
        var box = UiTheme.Sheet(UiTheme.Paper, 0);
        box.SetCornerRadiusAll(35);
        box.SetContentMarginAll(0);
        UiTheme.Panel(face, box);
        var letter = UiTheme.Label(name[..1], 39, true);
        (letter.HorizontalAlignment, letter.VerticalAlignment) = (HorizontalAlignment.Center, VerticalAlignment.Center);
        face.AddChild(letter);
        return face;
    }

    private static Control Chip(string icon, string text)
    {
        var row = UiTheme.Row(9);
        row.AddChild(UiKit.Picture(icon, 33, UiTheme.Ink));
        row.AddChild(UiTheme.Label(text, UiTheme.TextSize, true));
        var chip = new PanelContainer { Position = new Vector2(18, 18), MouseFilter = MouseFilterEnum.Ignore };
        UiTheme.Panel(chip, TitleArt.Box(UiTheme.Paper, 0, UiTheme.Edge, UiTheme.Corner, 17, 10));
        chip.AddChild(row);
        return chip;
    }

    private static void Clear(Container container)
    {
        foreach (var child in container.GetChildren()) { container.RemoveChild(child); child.QueueFree(); }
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
        dialog.FileSelected += path => { Report(ExportTo(file => saves.Export(row.Slot, file), path)); dialog.QueueFree(); };
        dialog.Canceled += dialog.QueueFree;
        AddChild(dialog);
        dialog.PopupCentered(new Vector2I(800, 600));
    }

    // a content:// address (Android): write beside the saves first, then copy through Godot
    private static SaveResult ExportTo(Func<string, SaveResult> export, string path)
    {
        if (!path.StartsWith("content://", StringComparison.Ordinal)) return export(path);
        var temp = ProjectSettings.GlobalizePath("user://export.json");
        var result = export(temp);
        if (!result.Ok) return result;
        using var file = Godot.FileAccess.Open(path, Godot.FileAccess.ModeFlags.Write);
        if (file is null) return new SaveResult(false, Gde.Saving.SavingTexts.WriteFailed);
        file.StoreBuffer(File.ReadAllBytes(temp));
        File.Delete(temp);
        return result;
    }

    private void PickExportAll()
    {
        var dialog = new FileDialog
        {
            FileMode = FileDialog.FileModeEnum.SaveFile,
            Access = FileDialog.AccessEnum.Filesystem,
            UseNativeDialog = true,
            Filters = ["*.json"],
            CurrentFile = $"gde-alles-{DateTime.Now:yyyy-MM-dd}.json",
        };
        dialog.FileSelected += path => { Report(ExportTo(saves.ExportAll, path)); dialog.QueueFree(); };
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
            // through Godot: Android hands out a content:// address that System.IO cannot open
            using var file = Godot.FileAccess.Open(path, Godot.FileAccess.ModeFlags.Read);
            // the importer refuses large files too; this avoids reading one first
            Report(file is not null && file.GetLength() <= 2L * Gde.Saving.JsExportAll.MaxChars
                ? saves.Import(file.GetAsText())
                : new SaveResult(false, Gde.Saving.SavingTexts.ImportTooLarge));
            dialog.QueueFree();
        };
        dialog.Canceled += dialog.QueueFree;
        AddChild(dialog);
        dialog.PopupCentered(new Vector2I(800, 600));
    }
}
