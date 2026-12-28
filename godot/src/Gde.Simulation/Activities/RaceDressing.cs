namespace Gde.Activities;

public enum DressingKind : byte { Barrier, Cone, Spectator, FinishLine }

/// <summary>One piece beside a race. Angle in radians on the map: along the road, a spectator looks at it.</summary>
public readonly record struct DressingPiece(DressingKind Kind, double X, double Y, double Angle);

/// <summary>
/// What stands at the finish of a race (game/js/racedecor.js): a line, barriers, cones and a row of spectators on both
/// sides. A pure function of the route and the map, so every player sees the same without a message. Nothing stands in
/// a building or in water.
/// </summary>
public static class RaceDressing
{
    /// <summary>The route runs from (fromX, fromY) to the finish; width is that of the road between the poles.</summary>
    public static List<DressingPiece> Plan(double fromX, double fromY, double finishX, double finishY, double width, Func<double, double, bool>? free)
    {
        var (dx, dy) = (finishX - fromX, finishY - fromY);
        var length = Math.Sqrt(dx * dx + dy * dy);
        (dx, dy) = length > 0.01 ? (dx / length, dy / length) : (1, 0);
        var angle = Math.Atan2(dy, dx);
        var half = width / 2;
        var pieces = new List<DressingPiece> { new(DressingKind.FinishLine, finishX, finishY, angle) };

        void Put(DressingKind kind, double along, double across, double facing)
        {
            var (x, y) = (finishX + dx * along - dy * across, finishY + dy * along + dx * across);
            if (free?.Invoke(x, y) != false) pieces.Add(new DressingPiece(kind, x, y, facing));
        }

        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            for (var k = -2; k <= 2; k++) Put(DressingKind.Barrier, k * 3.6, side * (half + 1), angle);
            for (var k = 0; k < 4; k++) Put(DressingKind.Cone, -12 - k * 4, side * (half + 0.2), angle);
            // two rows behind the barriers, not in step
            for (var k = 0; k < 8; k++)
                Put(DressingKind.Spectator, -8.4 + k * 2.4 + side * 0.4, side * (half + 2 + k % 2 * 0.9), angle - side * Math.PI / 2);
        }
        return pieces;
    }
}
