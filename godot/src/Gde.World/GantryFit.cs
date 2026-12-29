namespace Gde.World;

/// <summary>
/// How a gantry stands over a carriageway, as offsets to the right of the measured spot (metres): the two legs beside
/// the paving and the middle of every lane, lane 0 on the driver's left.
/// </summary>
public sealed record GantrySpan(double LeftLeg, double RightLeg, double[] Lanes, double LaneWidth, double Width);

/// <summary>
/// The one rule for where the exit gantries and matrix gantries stand, from the road that is really there: find the
/// paved stretch across the spot, spread the lanes over it and set the legs outside every carriageway.
/// </summary>
public static class GantryFit
{
    private const double Search = 30, Step = 0.5, Margin = 1.0, FurthestLeg = 30; // over a second carriageway and its slip road
    public const double LeastLane = 2.6;

    /// <param name="paved">Is there carriageway for this direction of travel here?</param>
    /// <param name="blocked">May no leg stand here (any carriageway)?</param>
    public static GantrySpan? Fit(Func<double, double, bool> paved, Func<double, double, bool> blocked, double x, double y, double ux, double uy, int lanes)
    {
        var (rx, ry) = (-uy, ux);
        bool At(double side) => paved(x + rx * side, y + ry * side);
        // the stretch of carriageway across the road that is nearest to the spot and holds the lanes, else the widest
        var stretches = new List<(double From, double To)>();
        var start = double.NaN;
        for (var side = -Search; side <= Search + Step; side += Step)
        {
            var on = side <= Search && At(side);
            if (on && double.IsNaN(start)) start = side;
            if (on || double.IsNaN(start)) continue;
            stretches.Add((start - Step / 2, side - Step / 2));
            start = double.NaN;
        }
        if (stretches.Count == 0) return null;
        static double Away((double From, double To) s) => s.From > 0 ? s.From : s.To < 0 ? -s.To : 0;
        var fitting = stretches.Where(s => s.To - s.From >= lanes * LeastLane && Away(s) <= 12).OrderBy(Away).ToList();
        var (from, to) = fitting.Count > 0 ? fitting[0] : stretches.MaxBy(s => s.To - s.From);
        var width = to - from;
        // far wider than the lanes: two carriageways with nothing between, take the part round the spot
        if (width > lanes * 3.75 + 5)
        {
            var wanted = lanes * 3.5 + 2;
            var left = Math.Clamp(-wanted / 2, from, to - wanted);
            (from, to, width) = (left, left + wanted, wanted);
        }
        var lane = width / lanes;
        double Leg(double edge, double outward)
        {
            var leg = edge + outward * Margin;
            for (var d = 0.0; d < FurthestLeg && blocked(x + rx * leg, y + ry * leg); d += Step) leg += outward * Step;
            return leg;
        }
        return new(Leg(from, -1), Leg(to, 1), Enumerable.Range(0, lanes).Select(i => from + lane * (i + 0.5)).ToArray(), lane, width);
    }
}

/// <summary>One steel member of a gantry in the plane across the road: from and to as (offset to the right, height), and half its thickness.</summary>
public readonly record struct GantryMember(float S0, float H0, float S1, float H1, float Half);

/// <summary>The steelwork of the gantries on the Dutch motorways: a lattice beam on a pair of A-shaped legs.</summary>
public static class GantryFrame
{
    private const float Chord = 0.09f, Diagonal = 0.045f, Leg = 0.13f, Bay = 1.3f;

    /// <param name="leftLeg">Offset of the left leg, rightLeg of the right one; ground is the height of the foot.</param>
    public static List<GantryMember> Members(float leftLeg, float rightLeg, float leftGround, float rightGround, float bottom, float top)
    {
        var members = new List<GantryMember> { new(leftLeg, bottom, rightLeg, bottom, Chord), new(leftLeg, top, rightLeg, top, Chord) };
        var bays = Math.Max(1, (int)MathF.Round((rightLeg - leftLeg) / Bay));
        var bay = (rightLeg - leftLeg) / bays;
        for (var i = 0; i < bays; i++)
        {
            float a = leftLeg + i * bay, b = a + bay;
            members.Add(new(a, i % 2 == 0 ? bottom : top, b, i % 2 == 0 ? top : bottom, Diagonal));
            members.Add(new(a, bottom, a, top, Diagonal));
        }
        members.Add(new(rightLeg, bottom, rightLeg, top, Diagonal));
        // the two feet of the A stand mostly outward of the paving
        members.Add(new(leftLeg - 1.2f, leftGround, leftLeg, top, Leg));
        members.Add(new(leftLeg + 0.5f, leftGround, leftLeg, top, Leg));
        members.Add(new(rightLeg + 1.2f, rightGround, rightLeg, top, Leg));
        members.Add(new(rightLeg - 0.5f, rightGround, rightLeg, top, Leg));
        return members;
    }
}
