namespace Gde.Transit;

/// <summary>
/// One post of a level crossing with its lamps and maybe a boom: it faces the traffic (FaceAngle), stands beside the road
/// and the boom reaches from the post over the road (BoomAngle).
/// </summary>
public readonly record struct CrossingPost(double X, double Y, double FaceAngle, double BoomAngle, double BoomLength, bool Motor, bool Boom, bool Light);

/// <summary>Where the posts of a crossing stand (game/js/railway3d.js buildApproach and railway.js crossing rules).</summary>
public static class CrossingLayout
{
    /// <summary>A wide two-way car road also has lamps at the far side, for who looks across.</summary>
    public static bool LeftUnit(CrossingRoad r) => !r.OneWay && r.Category is "major" or "normal" && r.Width >= 6;

    public static bool FullBarrier(CrossingRoad r) => r.Barrier.Length > 0 ? r.Barrier == "full" && !r.OneWay : LeftUnit(r) && r.Category == "major";

    /// <summary>The posts in the order of the game: right of each approach first, then the left ones (full barriers before repeaters).</summary>
    public static List<CrossingPost> Posts(CrossingSite site)
    {
        var posts = new List<CrossingPost>();
        foreach (var r in site.Roads)
        {
            Add(posts, r, 1, 1, true, r.Barrier != "no", r.Light);
            if (!r.OneWay) Add(posts, r, -1, 1, true, r.Barrier != "no", r.Light);
        }
        foreach (var full in (ReadOnlySpan<bool>)[true, false])
            foreach (var r in site.Roads)
            {
                if (!LeftUnit(r) || FullBarrier(r) != full) continue;
                Add(posts, r, 1, -1, full, full, true);
                Add(posts, r, -1, -1, full, full, true);
            }
        return posts;
    }

    // sign 1: traffic along the road's own direction, meeting the track at From; -1 the other way, at To
    private static void Add(List<CrossingPost> posts, CrossingRoad r, int sign, int side, bool motor, bool boom, bool light)
    {
        double dx = Math.Cos(r.Angle), dy = Math.Sin(r.Angle), ux = dx * sign, uy = dy * sign;
        double rx = -uy * side, ry = ux * side;
        var edge = sign > 0 ? r.From - 3.4 : r.To + 3.4;
        var small = r.Category is "cycle" or "foot";
        var length = (r.OneWay || small ? r.Width : r.Width / 2) + 0.3;
        var x = r.X + dx * edge + rx * (r.Width / 2 + 0.55);
        var y = r.Y + dy * edge + ry * (r.Width / 2 + 0.55);
        posts.Add(new CrossingPost(x, y, Math.Atan2(-uy, -ux), Math.Atan2(-ry, -rx), length, motor, boom, light));
    }
}
