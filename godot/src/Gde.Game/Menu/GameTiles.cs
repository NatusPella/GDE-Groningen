using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Menu;

/// <summary>
/// One thing to play. Unknown until it was done once: the tile then only says where to go and look. A part with its
/// own menu (<paramref name="Whole"/>) takes the whole sheet.
/// </summary>
public sealed record GameTile(string Icon, string Name, bool Known, int Level, string Where, Func<Control> Detail, bool Whole = false);

/// <summary>
/// The pages of "Spelen" of route B (docs/ui-prototype-21-12/route-b.js): tiles four to a row, and behind each one
/// sheet about that game. <paramref name="band"/> stands above the grid.
/// </summary>
public sealed partial class TilePage(Func<IReadOnlyList<(string Icon, string Heading, IReadOnlyList<GameTile> Tiles)>> groups, Func<string, string> texts,
    Control? band = null, int height = 270) : VBoxContainer
{
    private const int Columns = 4, Levels = 6;

    private Control _grid = null!;
    private Control? _detail;

    public TilePage() : this(null!, null!) { }

    public override void _Ready()
    {
        AddThemeConstantOverride("separation", 18);
        if (band is not null) AddChild(band);
        var scroll = Kit.Scroll(out var column);
        _grid = scroll;
        AddChild(_grid);
        foreach (var (icon, heading, tiles) in groups())
        {
            if (tiles.Count == 0) continue;
            // a part with one group needs no heading: its title says it
            if (heading.Length > 0) column.AddChild(UiKit.Caption(icon, heading));
            var grid = new GridContainer { Columns = Columns, SizeFlagsHorizontal = SizeFlags.ExpandFill };
            grid.AddThemeConstantOverride("h_separation", 18);
            grid.AddThemeConstantOverride("v_separation", 18);
            column.AddChild(grid);
            foreach (var tile in tiles) grid.AddChild(TileFor(tile));
        }
    }

    private Control TileFor(GameTile tile)
    {
        var button = tile.Known
            ? UiKit.Tile(tile.Icon, tile.Name, () => Open(tile))
            // the place is what tells one unknown tile from the next; the heading says they are still to be found
            : UiKit.Tile("question", tile.Where.Length > 0 ? tile.Where : texts("ui.tile.unknown"), () => Open(tile), TileState.Unknown, iconSize: height < 200 ? 39 : 57);
        button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        if (tile is { Known: true, Level: > 0 })
        {
            Kit.WithPips(button, Math.Min(tile.Level, Levels), Levels);
            foreach (var column in button.GetChildren().OfType<VBoxContainer>()) column.OffsetBottom -= 27;
        }
        button.CustomMinimumSize = new Vector2(0, height);
        return button;
    }

    /// <summary>The sheet of one game in place of the grid, with a way back.</summary>
    private void Open(GameTile tile)
    {
        _grid.Visible = false;
        if (band is not null) band.Visible = false;
        var sheet = UiTheme.Column(18);
        sheet.SizeFlagsVertical = SizeFlags.ExpandFill;
        var head = UiTheme.Row(18);
        var back = new Button { Icon = Icons.Get("caret-left", 33), CustomMinimumSize = new Vector2(72, 72), AccessibilityName = texts("ui.a11y.back") };
        back.Pressed += Back;
        head.AddChild(back);
        head.AddChild(UiTheme.Title(tile.Known ? tile.Icon : "question", tile.Known ? tile.Name : texts("ui.tile.unknown")));
        sheet.AddChild(head);
        var detail = tile.Detail();
        detail.SizeFlagsVertical = SizeFlags.ExpandFill;
        sheet.AddChild(detail);
        AddChild(sheet);
        _detail = sheet;
        back.GrabFocus();
    }

    private void Back()
    {
        _detail?.QueueFree();
        _detail = null;
        _grid.Visible = true;
        if (band is not null) band.Visible = true;
    }
}
