using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>The pieces of the shop screens: a picture per product, the tile, the price plate, the count and the pips.</summary>
public static class ShopArt
{
    /// <summary>The design's pictures of the game's own models (docs/ui-prototype-21-12/winkel.js).</summary>
    public const string Folder = "res://Ui/Shops/pictures/";

    /// <summary>
    /// A product: "item:name" is a picture file, "vehicle:id" the model standing still, "paint:rrggbb" a splash of
    /// colour, anything else a sign.
    /// </summary>
    public static Control Picture(string key, Vector2 size, ShopBook? vehicles = null)
    {
        var at = key.IndexOf(':');
        var (kind, name) = at < 0 ? ("icon", key) : (key[..at], key[(at + 1)..]);
        Control picture;
        // a width of 0 means "as wide as the tile": the height then says how large a sign is
        var side = size is { X: > 0, Y: > 0 } ? Math.Min(size.X, size.Y) : Math.Max(Math.Max(size.X, size.Y), 96);
        if (kind == "weapon")
            picture = new WeaponView(name, false);
        else if (kind == "item")
            picture = new TextureRect
            {
                Texture = GD.Load<Texture2D>($"{Folder}{name}.webp"), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
                StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
            };
        else if (kind == "vehicle" && vehicles?.Vehicles?.Catalog is { } catalog && catalog.All.Any(s => s.Id == name))
            picture = new VehiclePreviewView(catalog[name], Gde.Vehicles.TuningParts.None, still: true);
        else if (kind == "paint") {
            var centre = new CenterContainer();
            centre.AddChild(Swatch(new Color(name), (int)side - 36));
            picture = centre;
        }
        else
        {
            var centre = new CenterContainer();
            centre.AddChild(UiKit.Picture(kind == "vehicle" ? "car-profile" : name, (int)(side * 0.7f), UiTheme.Ink));
            picture = centre;
        }
        picture.CustomMinimumSize = size;
        picture.MouseFilter = Control.MouseFilterEnum.Ignore;
        return picture;
    }

    /// <summary>The large picture of one article: a turning thing where there is a drawing of it.</summary>
    public static Control Product(string key, Vector2 size, ShopBook? vehicles = null)
    {
        if (key.StartsWith("weapon:", StringComparison.Ordinal)) return new WeaponView(key[7..], true) { CustomMinimumSize = size };
        if (!key.StartsWith("item:", StringComparison.Ordinal) || !ResourceLoader.Exists($"{Folder}{key[5..]}.webp")) return Picture(key, size, vehicles);
        return new ItemPreviewView(GD.Load<Texture2D>($"{Folder}{key[5..]}.webp")) { CustomMinimumSize = size };
    }

    public static Control Swatch(Color colour, int size)
    {
        var dot = new Control { CustomMinimumSize = new Vector2(size, size), MouseFilter = Control.MouseFilterEnum.Ignore };
        dot.Draw += () =>
        {
            var radius = Math.Min(dot.Size.X, dot.Size.Y) / 2;
            dot.DrawCircle(dot.Size / 2, radius, UiTheme.Ink, true, -1, true);
            dot.DrawCircle(dot.Size / 2, radius - 4, colour, true, -1, true);
        };
        return dot;
    }

    /// <summary>A tile with its own content; the chosen one is light green with a green edge, a locked one has the raster.</summary>
    public static Button Tile(Control content, TileState state, Vector2 least, Action pressed, int pad = 9)
    {
        var button = new Button { CustomMinimumSize = least, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        var box = state switch
        {
            TileState.Current => UiTheme.Chosen(6),
            TileState.Locked => UiTheme.Sheet(UiTheme.Paper2, 0),
            _ => UiTheme.Sheet(UiTheme.Paper, 0),
        };
        foreach (var look in new[] { "normal", "hover", "pressed" }) button.AddThemeStyleboxOverride(look, box);
        if (state == TileState.Locked) UiKit.Raster(button);
        button.Pressed += pressed;
        UiMotion.Pressable(button);
        Deaf(content);
        button.AddChild(content);
        content.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        (content.OffsetLeft, content.OffsetTop, content.OffsetRight, content.OffsetBottom) = (pad, pad, -pad, -pad);
        return button;
    }

    private static void Deaf(Node node)
    {
        if (node is Control control) control.MouseFilter = Control.MouseFilterEnum.Ignore;
        foreach (var child in node.GetChildren()) Deaf(child);
    }

    /// <summary>The yellow price plate (.prijs).</summary>
    public static Control Plate(string text, int size = 33)
    {
        var plate = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin };
        var box = UiTheme.Sheet(UiTheme.Yellow, 0);
        box.SetCornerRadiusAll(40);
        box.ContentMarginLeft = box.ContentMarginRight = size / 2;
        box.ContentMarginTop = box.ContentMarginBottom = 2;
        plate.AddThemeStyleboxOverride("panel", box);
        plate.AddChild(UiTheme.Label(text, size, true));
        return plate;
    }

    /// <summary>Hangs a plate or count over a corner of a tile.</summary>
    public static void Hang(Control tile, Control mark, bool right)
    {
        tile.AddChild(mark);
        mark.AnchorLeft = mark.AnchorRight = right ? 1 : 0;
        mark.GrowHorizontal = right ? Control.GrowDirection.Begin : Control.GrowDirection.End;
        (mark.OffsetLeft, mark.OffsetRight, mark.OffsetTop) = right ? (8f, 8f, -12f) : (-8f, -8f, -12f);
    }

    /// <summary>How many of this there are (.aantal): a green round with the number, or a tick for "yours".</summary>
    public static Control Count(int number)
    {
        var round = new PanelContainer { CustomMinimumSize = new Vector2(42, 42), MouseFilter = Control.MouseFilterEnum.Ignore };
        var box = UiTheme.Sheet(UiTheme.Green, 0);
        box.SetCornerRadiusAll(30);
        box.SetContentMarginAll(4);
        round.AddThemeStyleboxOverride("panel", box);
        if (number <= 0) round.AddChild(UiKit.Picture("check", 27, UiTheme.Paper));
        else
        {
            var label = UiTheme.Label(number.ToString(), 26, true, UiTheme.Paper);
            label.HorizontalAlignment = HorizontalAlignment.Center;
            round.AddChild(label);
        }
        return round;
    }

    /// <summary>A level of five as dots; what an upgrade adds is pink with a ring.</summary>
    public static Control Pips(double now, double? after)
    {
        var have = Level(now);
        var more = after is { } a ? Level(a) : have;
        var pips = new Control { CustomMinimumSize = new Vector2(5 * 30, 24), MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
        pips.Draw += () =>
        {
            for (var i = 0; i < 5; i++)
            {
                var centre = new Vector2(12 + i * 30, pips.Size.Y / 2);
                pips.DrawCircle(centre, 12, UiTheme.Ink, true, -1, true);
                pips.DrawCircle(centre, 8, i < Math.Min(have, more) ? UiTheme.Good : i < Math.Max(have, more) ? UiTheme.Alert : UiTheme.Paper, true, -1, true);
                // not by colour alone
                if (i >= Math.Min(have, more) && i < Math.Max(have, more)) pips.DrawCircle(centre, 3, UiTheme.Ink, true, -1, true);
            }
        };
        return pips;
    }

    public static int Level(double share) => share <= 0 ? 0 : Math.Clamp((int)Math.Round(share * 5), 1, 5);

    /// <summary>A sign with a short text behind it.</summary>
    public static HBoxContainer Note(string icon, string text, int size = UiTheme.TextSize, Color? colour = null)
    {
        var row = UiTheme.Row(12);
        row.AddChild(UiKit.Picture(icon, 36, colour ?? UiTheme.Ink));
        var label = UiTheme.Label(text, size, false, colour);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        row.AddChild(label);
        return row;
    }
}
