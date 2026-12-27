using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Menu;

/// <summary>One thing to play. Unknown until it was done once: the tile then only says how far away it is.</summary>
public sealed record GameTile(string Icon, string Name, bool Known, int Level, string Where, Func<Control> Detail);

/// <summary>
/// The pages of "Spelen" of route B (docs/ui-prototype-21-12/route-b.js): a grid of tiles, and behind each tile one
/// sheet about that game. <paramref name="band"/> stands above the grid.
/// </summary>
public sealed partial class TilePage(Func<IReadOnlyList<(string Heading, IReadOnlyList<GameTile> Tiles)>> groups, Func<string, string> texts, Control? band = null) : VBoxContainer
{
    private const int Columns = 4, Levels = 6;

    private ScrollContainer _grid = null!;
    private Control? _detail;

    public TilePage() : this(null!, null!) { }

    public override void _Ready()
    {
        AddThemeConstantOverride("separation", 12);
        if (band is not null) AddChild(band);
        _grid = new ScrollContainer { FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, SizeFlagsVertical = SizeFlags.ExpandFill };
        AddChild(_grid);
        var inset = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        inset.AddThemeConstantOverride("margin_right", 10);
        inset.AddThemeConstantOverride("margin_bottom", 6);
        _grid.AddChild(inset);
        var column = UiTheme.Column(10);
        column.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        inset.AddChild(column);
        foreach (var (heading, tiles) in groups())
        {
            if (tiles.Count == 0) continue;
            // a part with one group needs no heading: its title says it
            if (heading.Length > 0) column.AddChild(UiTheme.Label(heading, UiTheme.ButtonSize, true));
            var grid = new GridContainer { Columns = Columns, SizeFlagsHorizontal = SizeFlags.ExpandFill };
            grid.AddThemeConstantOverride("h_separation", 10);
            grid.AddThemeConstantOverride("v_separation", 10);
            column.AddChild(grid);
            foreach (var tile in tiles) grid.AddChild(TileFor(tile));
        }
    }

    private Control TileFor(GameTile tile)
    {
        var button = UiTheme.Sign(tile.Known ? tile.Icon : "question",
            tile.Known ? tile.Name : $"{texts("ui.tile.unknown")}\n{tile.Where}", () => Open(tile), iconSize: 40, textSize: 20);
        button.CustomMinimumSize = new Vector2(160, 128);
        button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        button.TooltipText = "";
        if (!tile.Known)
        {
            var vague = UiTheme.Sheet(new Color(UiTheme.Ink, 0.08f), 0);
            vague.BorderColor = new Color(UiTheme.Ink, 0.45f);
            // also under the mouse: the yellow of the theme would be a second yellow button
            foreach (var state in new[] { "normal", "hover" }) button.AddThemeStyleboxOverride(state, vague);
        }
        else if (tile.Level > 0)
        {
            // the level as blocks along the bottom of the tile
            var blocks = new Blocks(Math.Min(tile.Level, Levels), Levels) { MouseFilter = MouseFilterEnum.Ignore };
            button.AddChild(blocks);
            blocks.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterBottom, LayoutPresetMode.Minsize, 8);
            button.CustomMinimumSize = new Vector2(160, 144);
        }
        return button;
    }

    /// <summary>The sheet of one game in place of the grid, with a way back.</summary>
    private void Open(GameTile tile)
    {
        _grid.Visible = false;
        if (band is not null) band.Visible = false;
        var sheet = UiTheme.Column(12);
        sheet.SizeFlagsVertical = SizeFlags.ExpandFill;
        var head = UiTheme.Row(16);
        var back = new Button { Icon = Icons.Get("caret-left", 28) };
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
