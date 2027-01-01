using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The inside of a bus as the one aboard sees it: floor, walls with the windows open so the street shows, ceiling, the
/// chairs where <see cref="BusInterior"/> has them, poles and the desk. x runs towards the nose, z to the right.
/// </summary>
internal static class BusInsideMesh
{
    public static Node3D Build(BusLayout bus, bool roof = true)
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        Color floor = new("34383f"), aisle = new("4a4f57"), wall = new("d9d7cf"), ceiling = new("eceae3"), seat = new("26406e"), back = new("1c3052"),
            pole = new("e5b800"), desk = new("2a2e35"), frame = new("22252b"), rubber = new("17181a");
        const double ground = BusInterior.FloorY, sill = 1.28, head = 2.3, top = 2.56, seatTop = BusInterior.SeatTop;
        var half = bus.Length / 2;
        var side = bus.HalfWidth - 0.06;
        void Box(double x, double y, double z, double sx, double sy, double sz, Color colour)
        {
            var box = new BoxMesh { Size = new Vector3((float)sx, (float)sy, (float)sz) }.GetMeshArrays();
            var points = box[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = box[(int)Mesh.ArrayType.Normal].AsVector3Array();
            var offset = new Vector3((float)x, (float)y, (float)z);
            foreach (var i in box[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                // a little shading by hand, the material takes no light
                var n = normals[i];
                tool.SetColor(colour * new Color(1, 1, 1) * (n.Y > 0.5f ? 1f : n.Y < -0.5f ? 0.72f : Math.Abs(n.X) > 0.5f ? 0.82f : 0.9f));
                tool.AddVertex(points[i] + offset);
            }
        }
        // from one end to the other along a wall
        void Along(double from, double to, double y0, double y1, double z, Color colour)
        {
            if (to - from > 0.01) Box((from + to) / 2, (y0 + y1) / 2, z, to - from, y1 - y0, 0.05, colour);
        }

        Box(0, ground - 0.05, 0, bus.Length, 0.1, side * 2, floor);
        Box(0, ground + 0.005, 0, bus.Length - 0.4, 0.01, bus.Aisle * 2, aisle);
        if (roof) Box(0, top + 0.03, 0, bus.Length, 0.06, side * 2, ceiling);
        foreach (var way in (ReadOnlySpan<int>)[-1, 1])
        {
            var z = way * side;
            var from = -half;
            foreach (var door in way > 0 ? bus.Doors.Append(new BusDoorway(half, half)) : [new BusDoorway(half, half)])
            {
                Along(from, door.From, ground, sill, z, wall);
                Along(from, door.From, head, top, z, wall);
                for (var x = from; x < door.From - 0.05; x += 1.35) Box(x + 0.035, (sill + head) / 2, z, 0.07, head - sill, 0.07, frame);
                if (door.From >= half) break;
                // two leaves with their glass open to the street
                Along(door.From, door.To, head, top, z, pole);
                Along(door.From, door.To, ground, ground + 0.12, z, frame);
                foreach (var x in (ReadOnlySpan<double>)[door.From, door.Middle, door.To]) Box(x, (ground + head) / 2, z, 0.07, head - ground, 0.07, rubber);
                Along(door.From, door.To, 1.05, 1.1, z, rubber);
                from = door.To;
            }
        }
        // the back with its window, the nose with the windscreen
        Box(-half + 0.03, (ground + sill) / 2, 0, 0.06, sill - ground, side * 2, wall);
        Box(-half + 0.03, (head + top) / 2, 0, 0.06, top - head, side * 2, wall);
        Box(half - 0.06, (ground + 1.1) / 2, 0, 0.06, 1.1 - ground, side * 2, wall);
        Box(half - 0.06, top - 0.1, 0, 0.06, 0.2, side * 2, wall);
        foreach (var z in (ReadOnlySpan<double>)[-side, 0, side]) Box(half - 0.06, (1.1 + top) / 2, z, 0.06, top - 1.1, 0.07, frame);

        foreach (var chair in bus.Chairs.Skip(bus.HasDriver ? 1 : 0))
        {
            Box(chair.X, (ground + seatTop - 0.1) / 2, chair.Z, 0.3, seatTop - 0.1 - ground, 0.08, desk);
            Box(chair.X, seatTop - 0.05, chair.Z, 0.44, 0.1, 0.42, seat);
            Box(chair.X - 0.22, seatTop + 0.31, chair.Z, 0.09, 0.62, 0.38, seat);
            // a grip on the back of the chair to hold on to
            Box(chair.X - 0.22, seatTop + 0.65, chair.Z, 0.06, 0.05, 0.28, back);
        }
        if (bus.HasDriver)
        {
            var driver = bus.Chairs[0];
            var lift = driver.Hip - 0.1;
            Box(driver.X, lift - 0.05, driver.Z, 0.46, 0.1, 0.48, desk);
            Box(driver.X - 0.25, lift + 0.32, driver.Z, 0.1, 0.66, 0.46, desk);
            Box(driver.X, (ground + lift - 0.1) / 2, driver.Z, 0.12, lift - 0.1 - ground, 0.12, frame);
            Box(half - 0.4, 1.02, driver.Z, 0.55, 0.28, 1.0, desk);
            Box(half - 0.4, 0.72, driver.Z, 0.5, 0.4, 0.9, frame);
            // the wheel, lying back towards the driver
            for (var k = 0; k < 12; k++)
            {
                var a = Math.Tau * k / 12;
                Box(half - 0.75 + Math.Cos(a) * 0.1, 1.28 + Math.Cos(a) * 0.08, driver.Z + Math.Sin(a) * 0.23, 0.06, 0.05, 0.12, rubber);
            }
        }
        foreach (var door in bus.Doors)
            foreach (var x in (ReadOnlySpan<double>)[door.From - 0.08, door.To + 0.08])
                Box(x, (ground + top) / 2, side - 0.45, 0.04, top - ground, 0.04, pole);
        foreach (var way in (ReadOnlySpan<int>)[-1, 1]) Box(0, head - 0.1, way * (bus.Aisle + 0.06), bus.Length - 3, 0.03, 0.03, pole);
        for (var x = -half + 1.2; roof && x < half - 1; x += 2.4) Box(x, top - 0.01, 0, 1.2, 0.03, 0.22, new Color("fff4d6"));
        var node = new Node3D();
        node.AddChild(new MeshInstance3D
        {
            Mesh = tool.Commit(),
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            MaterialOverride = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled },
        });
        return node;
    }
}
