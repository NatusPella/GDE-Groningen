using System.Numerics;

namespace Gde.Game.Audit;

/// <summary>A drawn vehicle: the middle of its footprint in map metres, heading in radians (0 east, towards north).</summary>
public readonly record struct AuditCar(long Id, string Model, double X, double Y, double Height, double Heading, double HalfLength, double HalfWidth,
    bool OnLand, bool TwoWheeled, bool Trailer, bool Driven);

/// <summary>A drawn person. Tilt is how far the body leans from upright, in radians.</summary>
public readonly record struct AuditFigure(long Id, double X, double Y, double Height, double Tilt, bool Upright, bool Grounded);

/// <summary>A gantry over a road: its middle, the direction of travel and half the width between its legs.</summary>
public readonly record struct AuditGantry(double X, double Y, double Ux, double Uy, double HalfSpan);

/// <summary>A point on a driving lane with the height of the road there.</summary>
public readonly record struct LanePoint(double X, double Y, double Height);

/// <summary>A triangle of drawn geometry: x east, y height, z north, in map metres.</summary>
public readonly record struct AuditTriangle(Vector3 A, Vector3 B, Vector3 C, bool RoadSurface);

/// <summary>One thing a check found; the kind is a key below audit.kind.</summary>
public readonly record struct AuditHit(string Kind, double X, double Y, double Height, string Detail);

/// <summary>The geometric checks of the audit, without any engine: what goes in is what was drawn.</summary>
public static class AuditChecks
{
    /// <summary>How deep two footprints must go into each other; bikes and bumpers touch in ordinary traffic.</summary>
    public const double OverlapDepth = 0.4;
    public const double FloatingVehicle = 0.45, SunkVehicle = -0.45, FloatingFigure = 0.5, SunkFigure = -0.45;
    public const double LeanLimit = 20 * Math.PI / 180;

    /// <summary>How far two footprints go into each other in metres, 0 when apart (separating axes).</summary>
    public static double Penetration(in AuditCar a, in AuditCar b)
    {
        var least = double.MaxValue;
        Span<(double X, double Y)> axes =
        [
            (Math.Cos(a.Heading), Math.Sin(a.Heading)), (-Math.Sin(a.Heading), Math.Cos(a.Heading)),
            (Math.Cos(b.Heading), Math.Sin(b.Heading)), (-Math.Sin(b.Heading), Math.Cos(b.Heading)),
        ];
        foreach (var (x, y) in axes)
        {
            var apart = Math.Abs((b.X - a.X) * x + (b.Y - a.Y) * y);
            var overlap = Reach(a, x, y) + Reach(b, x, y) - apart;
            if (overlap <= 0) return 0;
            least = Math.Min(least, overlap);
        }
        return least;

        static double Reach(in AuditCar car, double x, double y)
        {
            var (cos, sin) = (Math.Cos(car.Heading), Math.Sin(car.Heading));
            return car.HalfLength * Math.Abs(cos * x + sin * y) + car.HalfWidth * Math.Abs(-sin * x + cos * y);
        }
    }

    /// <summary>Vehicles that stand inside each other. Trailers hang against their tractor and are left out.</summary>
    public static void Overlaps(IReadOnlyList<AuditCar> cars, List<AuditHit> into)
    {
        for (var i = 0; i < cars.Count; i++)
        for (var j = i + 1; j < cars.Count; j++)
        {
            var (a, b) = (cars[i], cars[j]);
            if (a.Trailer || b.Trailer || a.TwoWheeled && b.TwoWheeled || Math.Abs(a.Height - b.Height) > 1.5) continue;
            if (Math.Abs(a.X - b.X) > 30 || Math.Abs(a.Y - b.Y) > 30) continue;
            var depth = Penetration(a, b);
            if (depth < OverlapDepth) continue;
            var (first, second) = string.CompareOrdinal(a.Model, b.Model) <= 0 ? (a.Model, b.Model) : (b.Model, a.Model);
            into.Add(new("overlap", (a.X + b.X) / 2, (a.Y + b.Y) / 2, a.Height, $"{first} + {second}"));
        }
    }

    /// <param name="ground">Height of what a thing at (x, y, height) stands on.</param>
    public static void Heights(IReadOnlyList<AuditCar> cars, IReadOnlyList<AuditFigure> figures, Func<double, double, double, double> ground, List<AuditHit> into)
    {
        foreach (var car in cars)
        {
            if (!car.OnLand) continue;
            var off = car.Height - ground(car.X, car.Y, car.Height);
            if (off > FloatingVehicle) into.Add(new("floating", car.X, car.Y, car.Height, car.Model));
            else if (off < SunkVehicle) into.Add(new("sunk", car.X, car.Y, car.Height, car.Model));
        }
        foreach (var figure in figures)
        {
            if (!figure.Grounded) continue;
            var off = figure.Height - ground(figure.X, figure.Y, figure.Height);
            if (off > FloatingFigure) into.Add(new("floating", figure.X, figure.Y, figure.Height, "figure"));
            else if (off < SunkFigure) into.Add(new("sunk", figure.X, figure.Y, figure.Height, "figure"));
        }
    }

    public static void Leaning(IReadOnlyList<AuditFigure> figures, List<AuditHit> into)
    {
        foreach (var figure in figures)
            if (figure.Upright && Math.Abs(figure.Tilt) > LeanLimit)
                into.Add(new("lean", figure.X, figure.Y, figure.Height, $"{Math.Round(Math.Abs(figure.Tilt) * 180 / Math.PI / 5) * 5:0}°"));
    }

    /// <summary>Traffic and police that are in the water or away from every road.</summary>
    /// <param name="roadWithin">True when there is road within that many metres of the point.</param>
    public static void OffRoad(IReadOnlyList<AuditCar> cars, Func<double, double, bool> water, Func<double, double, double, bool> roadWithin, List<AuditHit> into)
    {
        foreach (var car in cars)
        {
            if (!car.OnLand || car.Trailer) continue;
            if (water(car.X, car.Y)) into.Add(new("water", car.X, car.Y, car.Height, car.Model));
            else if (car.Driven && !roadWithin(car.X, car.Y, 4)) into.Add(new("offroad", car.X, car.Y, car.Height, car.Model));
        }
    }

    /// <summary>The camera under the ground, or inside a building while whoever it follows is outside.</summary>
    public static AuditHit? Camera(double x, double y, double height, double ground, bool insideBuilding, bool playerIndoors, double roofAbove)
    {
        if (playerIndoors) return null;
        if (height < ground - 0.2) return new("camera", x, y, height, "underground");
        if (insideBuilding && height < ground + roofAbove) return new("camera", x, y, height, "building");
        return null;
    }

    /// <summary>A gantry whose road does not pass between its legs.</summary>
    /// <param name="road">The nearest point of the road it belongs to.</param>
    public static AuditHit? Gantry(in AuditGantry gantry, double roadX, double roadY)
    {
        // across the direction of travel
        var across = Math.Abs((roadX - gantry.X) * -gantry.Uy + (roadY - gantry.Y) * gantry.Ux);
        return across > gantry.HalfSpan - 1 ? new("gantry", gantry.X, gantry.Y, 0, $"{Math.Round(across)} m") : null;
    }

    /// <summary>Drawn geometry that is no road surface but lies just above a driving lane.</summary>
    public static void LaneCover(IReadOnlyList<LanePoint> lane, IReadOnlyList<AuditTriangle> triangles, List<AuditHit> into)
    {
        foreach (var point in lane)
        {
            double highestRoad = double.MinValue, highestOther = double.MinValue;
            foreach (var t in triangles)
            {
                if (HeightAt(t, point.X, point.Y) is not { } height) continue;
                // a metre under it to a car roof above it: decks and roofs higher up are no cover
                if (height < point.Height - 1 || height > point.Height + 1.5) continue;
                if (t.RoadSurface) highestRoad = Math.Max(highestRoad, height);
                else highestOther = Math.Max(highestOther, height);
            }
            var road = highestRoad > double.MinValue ? highestRoad : point.Height;
            if (highestOther > road + 0.12) into.Add(new("lane", point.X, point.Y, highestOther, $"{highestOther - road:0.0} m"));
        }
    }

    // the height of a triangle above a point of the map, or null when the point is outside it
    private static double? HeightAt(in AuditTriangle t, double x, double y)
    {
        double ax = t.A.X, az = t.A.Z, bx = t.B.X - ax, bz = t.B.Z - az, cx = t.C.X - ax, cz = t.C.Z - az;
        var area = bx * cz - bz * cx;
        if (Math.Abs(area) < 1e-6) return null;
        var u = ((x - ax) * cz - (y - az) * cx) / area;
        var v = (bx * (y - az) - bz * (x - ax)) / area;
        if (u < 0 || v < 0 || u + v > 1) return null;
        return t.A.Y + u * (t.B.Y - t.A.Y) + v * (t.C.Y - t.A.Y);
    }
}
