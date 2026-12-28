namespace Gde.Interiors;

public enum SeatKind { Bench, Chair, Stool, Sofa, Pew }

/// <summary>
/// Somewhere to sit in a room (#1400; game/js/sitspots.js), in the frame of the room. FaceU/FaceV is the way the
/// sitter looks, Height the seat above the floor, Span the half length along which one can sit (a pew, a sofa).
/// </summary>
public readonly record struct SeatSpot(SeatKind Kind, double U, double V, int FaceU, int FaceV, double Height, double Span)
{
    /// <summary>The point of a long seat closest to somebody.</summary>
    public (double U, double V) Nearest(double u, double v) =>
        (U + (FaceU == 0 ? Math.Clamp(u - U, -Span, Span) : 0), V + (FaceV == 0 ? Math.Clamp(v - V, -Span, Span) : 0));
}

public static class InteriorSeats
{
    private const double Edge = 0.3;

    /// <summary>The seats of a floor, from its furniture: the same for everybody.</summary>
    public static IEnumerable<SeatSpot> Of(Layout layout)
    {
        foreach (var item in layout.Items)
        {
            (SeatKind Kind, double Height)? seat = item.Type switch
            {
                "chair" => (SeatKind.Chair, 0.46),
                "stool" => (SeatKind.Stool, 0.68),
                "sofa" => (SeatKind.Sofa, 0.44),
                "pew" => (SeatKind.Pew, 0.45),
                "bench" => (SeatKind.Bench, 0.46),
                _ => null,
            };
            if (seat is not { } s) continue;
            var (fu, fv) = item.Face switch { Face.Door => (0, -1), Face.Back => (0, 1), Face.East => (1, 0), _ => (-1, 0) };
            yield return new SeatSpot(s.Kind, item.U, item.V, fu, fv, s.Height, s.Kind is SeatKind.Chair or SeatKind.Stool ? 0 : Math.Max(0, item.W / 2 - Edge));
        }
    }
}

/// <summary>The camera of somebody who sits (game/js/zitcam.js): a shorter arm and above the back rest of a tall seat.</summary>
public static class SitCamera
{
    public static (double Longest, double Lift) Of(SeatKind kind) => kind switch
    {
        SeatKind.Pew => (1.45, 0.62),
        SeatKind.Sofa => (1.9, 0.34),
        SeatKind.Chair => (2.3, 0.12),
        SeatKind.Bench => (3.2, 0.1),
        _ => (double.PositiveInfinity, 0),
    };
}
