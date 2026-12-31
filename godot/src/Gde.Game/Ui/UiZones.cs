using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

public enum UiZone { Top, Bottom, TopRight, TopLeft, AboveSpeed, Beside }

/// <summary>
/// The places of the HUD that other views put their lines in. They share one column per place, so the labels of
/// combat, interiors, services, jobs and craft stack under each other and never over each other, in one style.
/// </summary>
public static partial class UiZones
{
    private static readonly Dictionary<UiZone, Container> Zones = [];

    private static readonly HashSet<Container> Single = [];

    /// <summary>The group of everything that stands on the screen and may not be covered.</summary>
    public const string Panels = "hud-panel";

    /// <summary>What gives way like a plate but does not push others aside (a card that moves by itself).</summary>
    public const string Yields = "hud-yields";

    private const string RankMeta = "hud_rank";

    /// <summary>Puts a plate on the screen among the others, with who it gives way to.</summary>
    public static void Rank(Control plate, HudRank rank, string group = Panels)
    {
        plate.SetMeta(RankMeta, (int)rank);
        plate.AddToGroup(group);
    }

    public static HudRank RankOf(Control plate) => plate.HasMeta(RankMeta) ? (HudRank)plate.GetMeta(RankMeta).AsInt32() : HudRank.Card;

    /// <summary>Not drawn for now, because something that goes first stands there (<see cref="HudReferee"/>).</summary>
    public static void Wait(CanvasItem plate, bool waits) => plate.VisibilityLayer = waits ? 0u : 1u;

    public static bool Waiting(CanvasItem plate) => plate.VisibilityLayer == 0;

    /// <summary>On screen, faded out by nobody: whether it waits is not asked here.</summary>
    public static bool Visible(CanvasItem plate)
    {
        if (!plate.IsVisibleInTree()) return false;
        for (Node? at = plate; at is CanvasItem item; at = at.GetParent())
            if (item.Modulate.A <= 0.01f) return false;
        return true;
    }

    /// <summary>With <paramref name="oneAtATime"/> the box shows only the first of its plates that has something to say.</summary>
    public static void Register(UiZone zone, Container box, bool oneAtATime = false)
    {
        Zones[zone] = box;
        if (oneAtATime) Single.Add(box);
    }

    /// <summary>A label with the text on a plate; it takes room only while it says something.</summary>
    public static bool Adopt(Label label, UiZone zone, int size = UiTheme.TextSize)
    {
        if (!Zones.TryGetValue(zone, out var box) || !GodotObject.IsInstanceValid(box)) return false;
        label.ThemeTypeVariation = "";
        label.RemoveThemeColorOverride("font_color");
        UiTheme.Face(label, "font", UiTheme.BodyBold);
        UiTheme.SetSize(label, size);
        UiTheme.Tint(label, "font_color", UiTheme.Ink);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        var narrow = zone is UiZone.TopRight or UiZone.TopLeft or UiZone.AboveSpeed;
        if (label.AutowrapMode != TextServer.AutowrapMode.Off) label.CustomMinimumSize = new Vector2(narrow ? 320 : zone == UiZone.Top ? 440 : 380, 0);
        Adopt((Control)label, zone, () => label.Visible && label.Text.Length > 0);
        return true;
    }

    /// <summary>Any control; the plate is shown while <paramref name="shown"/> says so.</summary>
    public static bool Adopt(Control content, UiZone zone, Func<bool>? shown = null)
    {
        if (!Zones.TryGetValue(zone, out var box) || !GodotObject.IsInstanceValid(box)) return false;
        content.GetParent()?.RemoveChild(content);
        var plate = content as PanelContainer ?? UiTheme.Card(content);
        plate.MouseFilter = Control.MouseFilterEnum.Ignore;
        // a plate in a zone is a card like any other: what stands in the world or floats over it keeps clear
        Rank(plate, plate.HasMeta(RankMeta) ? RankOf(plate) : zone switch
        {
            UiZone.Top => HudRank.Message, UiZone.Bottom => HudRank.Prompt, UiZone.AboveSpeed => HudRank.Arm,
            UiZone.Beside => HudRank.Health, _ => HudRank.Card,
        });
        plate.SizeFlagsHorizontal = box.SizeFlagsHorizontal;
        box.AddChild(new Follow(plate, shown ?? (() => content.Visible)) { Name = "follow" });
        box.AddChild(plate);
        return true;
    }

    // a plate is only there while its line is; when the view that owns the line goes, so does the plate
    private partial class Follow(Control plate, Func<bool> shown) : Node
    {
        public override void _Process(double delta)
        {
            if (!GodotObject.IsInstanceValid(plate))
            {
                QueueFree();
                return;
            }
            var show = shown();
            if (show && plate.GetParent() is Container box && Single.Contains(box))
                for (var i = 0; i < plate.GetIndex() && show; i++)
                    if (box.GetChild(i) is Control { Visible: true }) show = false;
            plate.Visible = show;
        }
    }
}
