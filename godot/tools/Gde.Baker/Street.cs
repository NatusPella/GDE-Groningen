using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>Street detail, clutter and the works along the roads of one tile, laid out by street_export.mjs.</summary>
internal sealed partial class TileBaker
{
    private static readonly uint Screen = Style.Rgb(0x6f7d68), GantryBlue = Style.Rgb(0x1f4e9a), Table = Style.Rgb(0x8a5a4a);

    private void Street()
    {
        var tile = Heroes.Tile(originX + 500, originY + 500);
        foreach (var piece in scenery.Street[tile])
        {
            var at = Local(new Point(piece.X, piece.Y));
            Instance(piece.Kind, at, Standing(at) + piece.Height, piece.Scale, piece.Yaw);
        }
        foreach (var work in scenery.Works[tile]) Build(work);
    }

    private void Build(Work work)
    {
        if (Monuments.At(work.X, work.Y)?.Drops(work.Kind) == true) return;
        var at = Local(new Point(work.X, work.Y));
        var along = new Vector2(MathF.Cos(work.Angle), MathF.Sin(work.Angle));
        var across = new Vector2(-along.Y, along.X);
        var cell = Cell(at);
        var ground = Standing(at);
        Vector2 a = at - along * (work.Length / 2), b = at + along * (work.Length / 2);
        switch (work.Kind)
        {
            case "guardrail":
            {
                Pieces(InstanceKind.GuardRail, a, b);
                break;
            }
            case "noise":
            {
                var mesh = Mesh(cell, MeshKind.Detail);
                Geometry.Wall(mesh, a, b, ground, ground, ground + work.Height, ground + work.Height, across, Screen);
                Geometry.Wall(mesh, a, b, ground, ground, ground + work.Height, ground + work.Height, -across, Screen);
                Geometry.Box(mesh, a, ground, ground + work.Height + 0.15f, 0.12f, 0.12f, work.Angle, Steel);
                Pieces(InstanceKind.NoiseWall, a, b);
                break;
            }
            // a crossing seen in a street picture that the map does not know; Zebra skips one that is painted already
            case "zebra":
            {
                Zebra(at);
                break;
            }
            case "speedbump":
            {
                if (NearestRoad(at, 1) is not { } near) return;
                var mesh = Mesh(cell, MeshKind.Detail);
                var side = across * (work.Length / 2);
                float low = near.Height + 0.072f, high = near.Height + 0.15f;
                Vector2 ramp = along * 1.4f, top = along * 0.8f;
                foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
                    Geometry.Slope(mesh, Geometry.At(at + ramp * sign - side, low), Geometry.At(at + ramp * sign + side, low), Geometry.At(at + top * sign + side, high), Table);
                foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
                    Geometry.Slope(mesh, Geometry.At(at + ramp * sign - side, low), Geometry.At(at + top * sign + side, high), Geometry.At(at + top * sign - side, high), Table);
                Geometry.Quad(mesh, Geometry.At(at - top - side, high), Geometry.At(at + top - side, high), Geometry.At(at + top + side, high), Geometry.At(at - top + side, high), Vector3.UnitY, Table);
                // white teeth up both ramps
                var unit = across;
                foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
                    for (var s = 0.3f - work.Length / 2; s + 0.6f <= work.Length / 2; s += 1.1f)
                    {
                        var foot = at + ramp * sign;
                        var tip = Vector2.Lerp(foot, at + top * sign, 0.85f) + unit * (s + 0.3f);
                        Geometry.Slope(mesh, Geometry.At(foot + unit * s, low + 0.006f), Geometry.At(foot + unit * (s + 0.6f), low + 0.006f), Geometry.At(tip, float.Lerp(low, high, 0.85f) + 0.006f), Paint);
                    }
                break;
            }
            case "gantry":
            {
                if (RealGantryNear(work.X, work.Y)) return;
                var mesh = Mesh(cell, MeshKind.Detail);
                var top = ground + work.Height;
                foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
                {
                    Geometry.Box(mesh, at + across * (work.Length / 2 * sign), ground, top + 1.6f, 0.15f, 0.15f, work.Angle, Steel);
                    Instance(InstanceKind.GantryPost, at + across * (work.Length / 2 * sign), ground, 1, 0);
                }
                Geometry.Box(mesh, at, top + 1.45f, top + 1.6f, 0.1f, work.Length / 2, work.Angle, Steel);
                // the panels face the traffic that drives along the angle; the exit is on the right
                var facing = -along;
                var width = MathF.Min(4.2f, work.Length / 2 - 0.3f);
                for (var i = 0; i < work.Text.Length && i < 2; i++)
                {
                    var centre = at + across * ((i == 0 ? -1 : 1) * (width / 2 + 0.15f)) - along * 0.2f;
                    Rectangle(mesh, centre, top + 0.75f, facing, 0, 0, 0, width / 2, 0.65f, GantryBlue);
                    Text(cell, centre + facing * 0.03f, top + 0.75f, facing, 0.4f, width - 0.3f, SignWhite, work.Text[i]);
                }
                break;
            }
            case "hectometer":
            {
                Instance(InstanceKind.Hectometer, at, ground, 1, -work.Angle);
                if (work.Text.Length > 0) Text(cell, at - along * 0.04f, ground + 1.05f, -along, 0.13f, 0.3f, SignWhite, work.Text[0]);
                break;
            }
        }
    }
}
