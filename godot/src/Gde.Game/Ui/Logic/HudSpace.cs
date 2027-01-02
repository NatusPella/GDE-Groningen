namespace Gde.Ui;

/// <summary>
/// Who keeps its spot when two things of the HUD would lie over each other: the lower number stays, the other one is
/// not drawn until there is room again (#2033). A question that needs an answer goes first, the minimap gives way to
/// everything that passes.
/// </summary>
public enum HudRank { Control, Question, Goal, Status, Health, Arm, Message, Prompt, Card, Stick, Map }

public readonly record struct HudItem(ScreenPanel At, HudRank Rank);

public static class HudSpace
{
    /// <summary>The size of the speed dial and the smallest it gets.</summary>
    public const float Dial = 267, SmallestDial = 180, Gap = 12;

    /// <summary>The dial on a screen of this height, under a status corner that ends at <paramref name="statusBottom"/>.</summary>
    public static float DialSide(float height, float statusBottom, float edge) =>
        Math.Clamp(height - edge - statusBottom - Gap, SmallestDial, Dial);

    /// <summary>
    /// Sets <paramref name="waits"/> for every item that lies over one of a lower rank that is shown.
    /// <paramref name="kept"/> is scratch room of the caller.
    /// </summary>
    public static void Yield(IReadOnlyList<HudItem> items, List<bool> waits, List<ScreenPanel> kept)
    {
        waits.Clear();
        kept.Clear();
        for (var i = 0; i < items.Count; i++) waits.Add(false);
        for (var rank = HudRank.Control; rank <= HudRank.Map; rank++)
            for (var i = 0; i < items.Count; i++)
            {
                if (items[i].Rank != rank) continue;
                // the buttons of a finger are where they are, also where two of them touch
                if (rank != HudRank.Control && !Overlap.Free(items[i].At, kept)) waits[i] = true;
                else kept.Add(items[i].At);
            }
    }
}

/// <summary>Where the stick and the buttons of a touch screen stand, so the HUD can stand beside and above them.</summary>
public static class TouchSpace
{
    public const float Button = 52, Stick = 90, Gap = 12;

    /// <summary>From the bottom right corner, on foot: act, jump, run, hit, wheel.</summary>
    public static readonly (float X, float Y)[] OnFoot = [(-90, -170), (-210, -150), (-90, -300), (-220, -280), (-340, -150)];

    /// <summary>Driving: gas, brake, act, handbrake, horn, wheel.</summary>
    public static readonly (float X, float Y)[] Driving = [(-90, -170), (-220, -140), (-90, -310), (-230, -260), (-350, -140), (-360, -260)];

    /// <summary>
    /// The picture on each button (Phosphor, Ui/icons), by the text key of its word. The word stays under it: a picture
    /// alone does not say "handrem" or "meer".
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> Icons = new Dictionary<string, string>
    {
        ["touch.act"] = "hand", ["touch.jump"] = "arrow-up", ["touch.run"] = "person-simple-run", ["touch.hit"] = "hand-grabbing",
        ["touch.wheel"] = "squares-four", ["touch.gas"] = "gauge", ["touch.brake"] = "x-circle", ["touch.handbrake"] = "lock-simple",
        ["touch.horn"] = "megaphone", ["touch.menu"] = "list", ["touch.more"] = "dots-three", ["touch.back"] = "caret-left",
    };

    /// <summary>The smallest a thing to tap is, in design units: about 9 mm on a phone.</summary>
    public const float Finger = 126;

    /// <summary>The least height and width of a button of a screen on a phone: 7 mm at 420 dpi (16.5 units a mm).</summary>
    public const float Tap = 116;

    /// <summary>How far the buttons reach in from the right edge and up from the bottom.</summary>
    public static (float Width, float Height) Cluster(bool driving, float scale)
    {
        var (x, y) = (0f, 0f);
        foreach (var spot in driving ? Driving : OnFoot) (x, y) = (Math.Min(x, spot.X), Math.Min(y, spot.Y));
        return ((-x + Button) * scale, (-y + Button) * scale);
    }

    /// <summary>How far the menu and "Meer" buttons at the top right reach down.</summary>
    public static float TopReach(float scale) => 60 + Button * scale;

    /// <summary>What stands low beside the minimap (your health) keeps under this.</summary>
    public const float Under = 180;

    /// <summary>
    /// The home of the stick: right of the minimap and over your health, clear of the cards top left.
    /// <paramref name="extra"/> is the margin the rest of the HUD keeps on top (a very wide screen), which moves those in.
    /// </summary>
    public static (float X, float Y) StickHome(float height, float scale, float extra) =>
        (extra + MapSpace.Edge + MapSpace.Side + Gap + Stick * scale, height - extra - Under - Stick * scale);
}

/// <summary>The square of the minimap at the bottom left and the line over it with the street or the next turn.</summary>
public static class MapSpace
{
    public const float Side = 294, Edge = 48, Label = 66;

    /// <summary>How far up from the bottom of the screen the minimap reaches, its line included.</summary>
    public const float Top = Edge + Side + Label;
}

/// <summary>Where a question to the group stands, so it covers neither the map nor your health (#2033).</summary>
public static class QuestionSpot
{
    /// <summary>The narrowest a question card can be read in between the corners.</summary>
    public const float Narrowest = 620, Side = 24;

    /// <summary>
    /// Low on the screen between what stands in the bottom corners, else (a small window) top left under the goal
    /// bar, up to the status corner. <paramref name="left"/> and <paramref name="right"/> bound the free strip at the
    /// bottom, <paramref name="status"/> is the left edge of the corner top right.
    /// </summary>
    public static (bool Low, float Left, float Room) Place(float width, float left, float right, float status, float gap)
    {
        var free = right - left - 2 * gap;
        return free >= Narrowest ? (true, left + gap, free) : (false, Side, Math.Min(width, status) - Side - gap);
    }

    /// <summary>The left edge of a card in the low strip: in the middle of the screen as far as the corners allow.</summary>
    public static float Left(float width, float card, float left, float room) => Math.Clamp((width - card) / 2, left, Math.Max(left, left + room - card));
}
