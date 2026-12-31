using Godot;

namespace Gde.Game.Ui;

/// <summary>What the title screen shows of the saved games, and the small pause sheet.</summary>
public partial class Hud
{
    private const int PictureWidth = 640;

    private PauseSheet? _sheet;

    /// <summary>The next step of the game in a slot, told by the game; without it the card shows the name.</summary>
    public Func<int, string?>? StepOf { get; set; }

    /// <summary>The shift, ride, match or game that runs now, or null.</summary>
    public Func<PauseSession?>? Session { get; set; }

    /// <summary>The title screen while it is up.</summary>
    public TitleScreen? Title => _title;

    private TitleScreen CreateTitle()
    {
        var rows = _saves?.Rows() ?? [];
        var latest = _saves?.Latest;
        string? line = null;
        Texture2D? picture = null;
        if (latest is { } slot)
        {
            var name = rows.Find(r => r.Slot == slot).Name;
            line = StepOf?.Invoke(slot) ?? (name is { Length: > 0 } ? name : _texts[new("ui.save.name")]);
            var path = PictureOf(slot);
            if (path is not null && File.Exists(path) && Image.LoadFromFile(path) is { } image) picture = ImageTexture.CreateFromImage(image);
        }
        return new TitleScreen(_texts, new TitleSummary(line, picture, rows.Count), _saves is not null, Version()) { Update = Update, Unread = () => _newsDot };
    }

    private static string Version()
    {
        var path = Path.Combine(GamePaths.Root, "VERSION");
        return File.Exists(path) ? "v" + File.ReadAllText(path).Trim() : "dev";
    }

    private string? PictureOf(int slot) => _systems?.Saves?.PathOf(slot) + ".jpg";

    /// <summary>Keeps a picture of the world with a saved game, without anything of the interface in it.</summary>
    private void Photograph(int slot)
    {
        if (DisplayServer.GetName() == "headless" || _title is not null || Unfit?.Invoke() == true || PictureOf(slot) is not { } path) return;
        var image = WorldPicture();
        if (image is null || image.GetWidth() == 0) return;
        image.Resize(PictureWidth, Math.Max(1, image.GetHeight() * PictureWidth / image.GetWidth()));
        image.SaveJpg(path, 0.85f);
    }

    /// <summary>The world as it stands, without anything of the interface in it.</summary>
    public Image? WorldPicture()
    {
        // every layer and loose control: map, combat, arrest and loading are not part of this one
        var hidden = new List<Node>();
        // hiding a screen drops its focus: a pad would be left with nothing to steer
        var focus = GetViewport().GuiGetFocusOwner();
        HideInterface(GetTree().Root, hidden);
        RenderingServer.ForceDraw(false);
        var image = GetViewport().GetTexture().GetImage();
        foreach (var node in hidden) Show(node, true);
        focus?.GrabFocus();
        return image;
    }

    private static void HideInterface(Node from, List<Node> hidden)
    {
        foreach (var child in from.GetChildren())
        {
            // a layer behind the world (the vignette) belongs to the picture
            if (child is CanvasLayer { Visible: true, Layer: >= 0 } or CanvasItem { Visible: true })
            {
                Show(child, false);
                hidden.Add(child);
            }
            else if (child is not (CanvasLayer or CanvasItem or Viewport)) HideInterface(child, hidden);
        }
    }

    private static void Show(Node node, bool visible)
    {
        if (node is CanvasLayer layer) layer.Visible = visible;
        else if (node is CanvasItem item) item.Visible = visible;
    }

    /// <summary>Saves a new game, as "Nieuwe opslag" does.</summary>
    public void Keep() => _saves?.Save(null, _texts[new("ui.save.name")]);

    /// <summary>The pause key while playing: the small sheet during a shift, ride or match, else the whole menu.</summary>
    public void PauseOrMenu()
    {
        if (Session?.Invoke() is not { } session)
        {
            OpenMenu();
            return;
        }
        // "Kaart" and the like leave the sheet first, then do their thing
        _sheet = new PauseSheet(_texts, session with { Extra = () => { CloseSheet(); session.Extra(); } }, InSession);
        _sheet.Closed += CloseSheet;
        _sheet.MenuChosen += () => OpenMenu();
        _sheet.ReportChosen += () => { CloseSheet(); ReportChosen?.Invoke(); };
        _root.AddChild(_sheet);
        MenuChanged();
    }

    private void CloseSheet()
    {
        if (_sheet is null) return;
        DropSheet();
        MenuChanged();
    }

    private void DropSheet()
    {
        _sheet?.QueueFree();
        _sheet = null;
    }
}
