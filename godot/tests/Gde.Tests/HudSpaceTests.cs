using Gde.Ui;

namespace Gde.Tests;

/// <summary>Nothing of the HUD lies over anything else, from a small window to a phone (#2033).</summary>
public static class HudSpaceTests
{
    private const float Gap = 12;

    // a small window, two common screens and two phones (20:9 small and large), in pixels
    private static readonly (string Name, int Width, int Height, bool Touch)[] Screens =
    [
        ("896x500", 896, 500, false), ("1280x720", 1280, 720, false), ("1920x1080", 1920, 1080, false),
        ("phone 1600x720", 1600, 720, true), ("phone 2400x1080", 2400, 1080, true),
    ];

    private static (float Width, float Height) Design(int width, int height)
    {
        var scale = ScreenLayout.Scale(width, height, 1);
        return ((float)(width / scale), (float)(height / scale));
    }

    /// <summary>The HUD with everything at once, in the sizes the game draws them.</summary>
    private static List<HudItem> Busy(float w, float h, bool touch, bool question, bool driving, float extra)
    {
        var edge = (float)ScreenLayout.HudEdge(w, h, 1) + extra;
        var items = new List<HudItem>();
        void Add(HudRank rank, float x, float y, float width, float height) => items.Add(new(new(x, y, width, height), rank));

        var (cluster, up) = touch ? TouchSpace.Cluster(driving, 1) : default;
        if (touch)
        {
            foreach (var (x, y) in driving ? TouchSpace.Driving : TouchSpace.OnFoot) Add(HudRank.Control, w + x - TouchSpace.Button, h + y - TouchSpace.Button, 104, 104);
            Add(HudRank.Control, w - 232, 8, 104, 104);
            Add(HudRank.Control, w - 112, 8, 104, 104);
            var (sx, sy) = TouchSpace.StickHome(h, 1, extra);
            Add(HudRank.Stick, sx - TouchSpace.Stick, sy - TouchSpace.Stick, 2 * TouchSpace.Stick, 2 * TouchSpace.Stick);
        }
        Add(HudRank.Goal, w / 2 - 250, edge, 500, 96);
        var statusTop = Math.Max(edge + (w < 1150 ? 108 : 0), touch ? TouchSpace.TopReach(1) + Gap : 0);
        Add(HudRank.Status, w - edge - 384, statusTop, 384, 253);
        // the lesson card starts under the goal bar where it would run into it
        var cardTop = edge + (w / 2 - 250 < edge + 505 + Gap ? 108 : 0);
        Add(HudRank.Card, edge, cardTop, 505, 309);
        Add(HudRank.Map, extra + MapSpace.Edge, h - extra - MapSpace.Top, MapSpace.Side, MapSpace.Side + MapSpace.Label);
        Add(HudRank.Health, extra + 360, h - edge - 106, 209, 106);
        var armRight = touch ? w - cluster - Gap : w - edge;
        var dial = HudSpace.DialSide(h, statusTop + 253, edge);
        var (armWidth, armHeight) = driving ? (dial, dial) : (260f, 70f);
        Add(HudRank.Arm, armRight - armWidth, h - edge - armHeight, armWidth, armHeight);
        // the column low in the middle stands over the corners it would run into
        var lift = Math.Max(w / 2 - 320 < extra + 569 ? 106 + Gap : 0, w / 2 + 320 > armRight - armWidth ? armHeight + Gap : 0);
        Add(HudRank.Message, w / 2 - 320, h - edge - lift - 140, 640, 56);
        Add(HudRank.Prompt, w / 2 - 190, h - edge - lift - 70, 380, 70);
        if (!question) return items;
        var (low, left, room) = QuestionSpot.Place(w, extra + 569, armRight - armWidth, w - edge - 384, Gap);
        var width = Math.Min(880, room);
        var height = width < 880 ? 150 : 92;
        if (low) Add(HudRank.Question, QuestionSpot.Left(w, width, left, room), Math.Min(h - 180, h - edge - lift - 140 - 18) - height, width, height);
        else Add(HudRank.Question, left, edge + 108, width, height);
        return items;
    }

    /// <summary>The margin a very wide screen adds by itself, in design units.</summary>
    private static float Extra(int width, int height) =>
        (float)ScreenLayout.HudExtra(width, height, ScreenLayout.Scale(width, height, 1), Gde.Settings.HudMargin.Normal, true);

    private static List<bool> Yield(List<HudItem> items)
    {
        var waits = new List<bool>();
        HudSpace.Yield(items, waits, []);
        return waits;
    }

    [Test]
    public static void NothingThatIsDrawnLiesOverSomethingElse()
    {
        foreach (var (name, width, height, touch) in Screens)
        foreach (var question in new[] { false, true })
        foreach (var driving in new[] { false, true })
        {
            var (w, h) = Design(width, height);
            var items = Busy(w, h, touch, question, driving, Extra(width, height));
            var waits = Yield(items);
            var shown = items.Where((_, i) => !waits[i]).ToList();
            var where = $"{name}, {(question ? "with a question" : "no question")}, {(driving ? "driving" : "on foot")}";
            for (var i = 0; i < shown.Count; i++)
            {
                var a = shown[i].At;
                Check.That(a.X >= 0 && a.Y >= 0 && a.X + a.Width <= w + 0.5f && a.Y + a.Height <= h + 0.5f, $"{shown[i].Rank} off screen on {where}");
                for (var j = i + 1; j < shown.Count; j++)
                    Check.That(shown[i].Rank == HudRank.Control && shown[j].Rank == HudRank.Control || !a.Over(shown[j].At),
                        $"{shown[i].Rank} over {shown[j].Rank} on {where}");
            }
            Check.That(!items.Where((_, i) => waits[i]).Any(i => i.Rank == HudRank.Stick) || question, $"the stick waits on {where}");
            // what one steers by never waits
            foreach (var rank in new[] { HudRank.Question, HudRank.Goal, HudRank.Status, HudRank.Health, HudRank.Arm, HudRank.Prompt })
                for (var i = 0; i < items.Count; i++)
                    Check.That(items[i].Rank != rank || !waits[i] || rank == HudRank.Status && question && w < 1150, $"{rank} waits on {where}");
        }
    }

    [Test]
    public static void OnAWideScreenTheQuestionCoversNeitherTheMapNorYourHealth()
    {
        foreach (var (name, width, height, _) in Screens.Where(s => s.Width >= 1280))
        {
            var (w, h) = Design(width, height);
            var items = Busy(w, h, false, true, false, Extra(width, height));
            var waits = Yield(items);
            for (var i = 0; i < items.Count; i++)
                Check.That(items[i].Rank is not (HudRank.Map or HudRank.Health) || !waits[i], $"{items[i].Rank} waits for the question on {name}");
        }
    }

    [Test]
    public static void TheStickKeepsOffTheMapAndTheButtonsOffTheCorner()
    {
        foreach (var height in new[] { 886f, 1080f })
        foreach (var scale in new[] { 1f, 1.2f, 1.45f })
        {
            var (x, y) = TouchSpace.StickHome(height, scale, 0);
            Check.That(x - TouchSpace.Stick * scale >= MapSpace.Edge + MapSpace.Side, $"stick on the map at {height}, size {scale}");
            Check.That(y + TouchSpace.Stick * scale <= height - TouchSpace.Under, $"stick on your health at {height}, size {scale}");
            foreach (var driving in new[] { false, true })
            {
                var (wide, high) = TouchSpace.Cluster(driving, scale);
                foreach (var (bx, by) in driving ? TouchSpace.Driving : TouchSpace.OnFoot)
                    Check.That((-bx + TouchSpace.Button) * scale <= wide && (-by + TouchSpace.Button) * scale <= high, "a button outside its cluster");
            }
        }
    }
}
