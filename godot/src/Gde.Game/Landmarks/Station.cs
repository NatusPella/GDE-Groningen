using Gde.Interiors;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>
/// Groningen Hoofdstation (1896), on the proportions of its BAG outline: the long red brick front to the city with its
/// gabled central hall, the two tall end pavilions and the lower wings, sandstone bands, arched windows, slate roofs, and
/// an awning on the platform side. Local frame: x along the building, -z the city, +z the platforms.
/// </summary>
internal sealed class Station : Landmark
{
    public override double X => -46.94;
    public override double Y => 952.82;
    public override double Angle => -0.068;
    public override string Hall => "hoofdstation";

    private const uint Brick = 0xa14c36, Slate = 0x454a55, Sand = 0xd9cba6, Iron = 0x2f4a45, Copper = 0x5f9e8a;
    private const double Back = 10.45;

    private enum Kind { Annex, Pavilion, Wing, Inner, Hall }

    private readonly record struct Block(double X0, double X1, double Front, double Eave, Kind Kind);

    // west to east, after the outline of the pand
    private static readonly Block[] Blocks =
    [
        new(-60.75, -57.85, 5.2, 5, Kind.Annex),
        new(-57.85, -40.5, -8.2, 12, Kind.Pavilion),
        new(-40.5, -16.8, -2.1, 9.2, Kind.Wing),
        new(-16.8, -10.5, -7.6, 11, Kind.Inner),
        new(-10.5, 10.5, -10.65, 15.5, Kind.Hall),
        new(10.5, 16.8, -7.75, 11, Kind.Inner),
        new(16.8, 40.7, -2.6, 9.2, Kind.Wing),
        new(40.7, 57.8, -8.4, 12, Kind.Pavilion),
        new(57.8, 60.75, 3.1, 5, Kind.Annex),
    ];

    public override void Far(Kit kit)
    {
        foreach (var b in Blocks)
        {
            kit.Box(b.X0, 0, b.Front, b.X1, b.Eave, Back, Brick);
            kit.Roof(b.X0, b.X1, b.Front, Back, b.Eave, Rise(b.Kind), b.Kind != Kind.Hall, b.Kind == Kind.Pavilion ? 0.8 : 0, Slate, Brick);
        }
        kit.Shaft(0, 0, 21, 32, 1.4, 0, 6, Copper);
    }

    private static double Rise(Kind kind) => kind switch { Kind.Annex => 2, Kind.Pavilion => 8, Kind.Wing => 4.5, Kind.Inner => 4.5, _ => 6.5 };

    public override void Near(Kit kit, Kit fine, IReadOnlyList<HallRoom> rooms)
    {
        for (var i = 0; i < Blocks.Length; i++)
        {
            var b = Blocks[i];
            var front = Kit.Face.Of(new((float)b.X0, (float)b.Front), new((float)b.X1, (float)b.Front), Vector2.Up);
            var back = Kit.Face.Of(new((float)b.X0, (float)Back), new((float)b.X1, (float)Back), Vector2.Down);
            Facade(kit, fine, front, b, rooms, true);
            Facade(kit, fine, back, b, rooms, false);
            Side(kit, fine, b, i > 0 ? Blocks[i - 1] : null, b.X0, -1);
            Side(kit, fine, b, i < Blocks.Length - 1 ? Blocks[i + 1] : null, b.X1, 1);
            Top(kit, fine, b, front, back);
        }
        Spire(kit, fine);
        Awning(kit, fine);
    }

    private void Facade(Kit kit, Kit fine, Kit.Face face, Block b, IReadOnlyList<HallRoom> rooms, bool city)
    {
        var length = face.Length;
        var ways = Ways(face, rooms);
        var doors = new List<Hole>();
        var windows = new List<Hole>();
        if (b.Kind == Kind.Hall)
        {
            var middle = length / 2;
            // the middle arch stands open into the hall, a door at either side of it
            var way = ways.Count > 0 ? ways[0] : new Hole(middle - 2.5, middle + 2.5, 0, 3.6);
            ways = [new Hole(way.S0, way.S1, 0, 4.9, true)];
            foreach (var s in new[] { middle - 6.6, middle + 6.6 }) doors.Add(new(s - 1.2, s + 1.2, 0, 4.2, true));
            foreach (var s in new[] { middle - 6.6, middle, middle + 6.6 }) windows.Add(new(s - 2.1, s + 2.1, 6.6, 13.4, true));
        }
        else
        {
            var bays = Math.Max(1, (int)((length - 1) / 3.3));
            var pitch = length / bays;
            for (var k = 0; k < bays; k++)
            {
                var s = pitch * (k + 0.5);
                var w = b.Kind == Kind.Annex ? 0.6 : 0.85;
                var ground = new Hole(s - w, s + w, 1.3, 4.3, true);
                if (ways.Any(h => ground.S1 > h.S0 - 0.4 && ground.S0 < h.S1 + 0.4)) continue;
                if (b.Kind == Kind.Wing && k % 4 == 1) doors.Add(new(s - 0.9, s + 0.9, 0, 3.8, true));
                else if (b.Kind != Kind.Annex || pitch > 2) windows.Add(ground);
                if (b.Eave > 7) windows.Add(new(s - w, s + w, 5.6, 8.3, true));
                if (b.Eave > 11.5)
                {
                    windows.Add(new(s - 0.75, s - 0.1, 9.6, 11.2, true));
                    windows.Add(new(s + 0.1, s + 0.75, 9.6, 11.2, true));
                }
            }
        }
        kit.Wall(face, 0, b.Eave, Brick, Skin.Brick, [.. windows, .. doors, .. ways]);
        foreach (var h in windows) kit.Window(face, h, true, Brick, Sand);
        foreach (var h in doors) kit.Door(face, h, Brick);
        foreach (var h in ways)
        {
            kit.Reveal(face, h, 0.5, Sand, Skin.Stone);
            kit.Head(face, h, 0.45, 0.16, Sand);
            foreach (var s in new[] { h.S0 - 0.35, h.S1 }) kit.On(face, s, s + 0.35, 0, h.Y1 - (h.S1 - h.S0) / 2, 0, 0.16, Sand, Skin.Stone);
        }
        // plinth, the sandstone bands and the cornice; they break at the doors
        Band(kit, face, 0, 0.9, 0.12, 0x8f887a, [.. doors, .. ways]);
        Band(kit, face, 4.6, 4.85, 0.07, Sand, b.Kind == Kind.Hall ? [.. doors, .. ways] : []);
        if (b.Eave > 8) Band(kit, face, 5.2, 5.4, 0.07, Sand, []);
        kit.On(face, -0.1, length + 0.1, b.Eave - 0.5, b.Eave - 0.15, 0, 0.18, Sand, Skin.Stone);
        kit.On(face, -0.2, length + 0.2, b.Eave - 0.15, b.Eave + 0.05, 0, 0.32, Sand, Skin.Stone);
        // little corbels under the cornice and piers between the bays
        for (var s = 0.3; s < length - 0.3; s += 0.55) fine.On(face, s, s + 0.18, b.Eave - 0.78, b.Eave - 0.5, 0, 0.12, Sand);
        if (b.Kind is Kind.Hall or Kind.Pavilion)
        {
            var piers = b.Kind == Kind.Hall ? new[] { 0.35, length / 2 - 3.3, length / 2 + 3.3, length - 0.35 } : [0.35, length - 0.35];
            foreach (var s in piers)
            {
                kit.On(face, s - 0.35, s + 0.35, 0.9, b.Eave - 0.5, 0, 0.22, Brick, Skin.Brick);
                for (var y = 2.0; y < b.Eave - 1.5; y += 2.6) fine.On(face, s - 0.38, s + 0.38, y, y + 0.28, 0, 0.26, Sand);
                kit.Shaft(face.At(s, 0, 0.1).X, face.At(s, 0, 0.1).Z, b.Eave, b.Eave + 1.6, 0.3, 0.3, 8, Sand, Skin.Stone);
                kit.Shaft(face.At(s, 0, 0.1).X, face.At(s, 0, 0.1).Z, b.Eave + 1.6, b.Eave + 3.2, 0.42, 0, 8, Slate, Skin.Slate);
            }
        }
    }

    private static void Band(Kit kit, Kit.Face face, double y0, double y1, double proud, uint colour, IReadOnlyList<Hole> breaks)
    {
        var from = 0.0;
        foreach (var h in breaks.OrderBy(h => h.S0))
        {
            if (h.S0 > from) kit.On(face, from, h.S0 - 0.3, y0, y1, 0, proud, colour, Skin.Stone);
            from = h.S1 + 0.3;
        }
        if (face.Length > from) kit.On(face, from, face.Length, y0, y1, 0, proud, colour, Skin.Stone);
    }

    // the end of a block: what its neighbour does not cover
    private static void Side(Kit kit, Kit fine, Block b, Block? next, double x, int out_)
    {
        var outward = new Vector2(out_, 0);
        void Part(double z0, double z1, double y0, double y1)
        {
            if (z1 - z0 < 0.1 || y1 - y0 < 0.1) return;
            var face = Kit.Face.Of(new((float)x, (float)z0), new((float)x, (float)z1), outward);
            var holes = new List<Hole>();
            for (var s = 1.8; s < face.Length - 1.5; s += 3.2)
                foreach (var (a, c) in new[] { (1.3, 4.3), (5.6, 8.3) })
                    if (a >= y0 && c <= y1 - 0.4) holes.Add(new(s - 0.75, s + 0.75, a, c, true));
            kit.Wall(face, y0, y1, Brick, Skin.Brick, holes);
            foreach (var h in holes) kit.Window(face, h, true, Brick, Sand);
            kit.On(face, 0, face.Length, y1 - 0.5, y1, 0, 0.2, Sand, Skin.Stone);
            if (y0 < 0.1) kit.On(face, 0, face.Length, 0, 0.9, 0, 0.12, 0x8f887a, Skin.Stone);
        }
        if (next is not { } n)
        {
            Part(b.Front, Back, 0, b.Eave);
            return;
        }
        Part(b.Front, Math.Min(Back, n.Front), 0, b.Eave);
        Part(Math.Max(b.Front, n.Front), Back, n.Eave, b.Eave);
    }

    private static void Top(Kit kit, Kit fine, Block b, Kit.Face front, Kit.Face back)
    {
        var rise = Rise(b.Kind);
        double mx = (b.X0 + b.X1) / 2, mz = (b.Front + Back) / 2;
        switch (b.Kind)
        {
            case Kind.Hall:
                kit.Roof(b.X0 + 0.3, b.X1 - 0.3, b.Front + 0.3, Back - 0.3, b.Eave, rise, false, 0, Slate, Brick, 0.1);
                foreach (var face in new[] { front, back })
                {
                    kit.StepGable(face, face.Length / 2, 16.5, b.Eave, 7.8, 5, Brick);
                    kit.Clock(face, face.Length / 2, b.Eave + 3, 1.5, 0.06);
                    foreach (var s in new[] { -4.2, 4.2 })
                    {
                        var h = new Hole(face.Length / 2 + s - 0.6, face.Length / 2 + s + 0.6, b.Eave + 0.7, b.Eave + 2.9, true);
                        kit.Fill(face, h, -0.03, 0x24323c, Skin.Glass);
                        kit.Head(face, h, 0.2, 0.1, Sand);
                    }
                }
                break;
            case Kind.Pavilion:
                kit.Roof(b.X0, b.X1, b.Front, Back, b.Eave, rise, true, 0.75, Slate);
                kit.StepGable(front, front.Length / 2, 8, b.Eave, 5.2, 4, Brick);
                kit.StepGable(back, back.Length / 2, 7, b.Eave, 4.4, 3, Brick);
                foreach (var face in new[] { front, back })
                {
                    var h = new Hole(face.Length / 2 - 0.8, face.Length / 2 + 0.8, b.Eave + 0.6, b.Eave + 2.8, true);
                    kit.Fill(face, h, -0.03, 0x24323c, Skin.Glass);
                    kit.Head(face, h, 0.22, 0.1, Sand);
                }
                // iron cresting on the ridge
                var run = 0.75 * (Back - b.Front) / 2;
                for (var x = b.X0 + run; x <= b.X1 - run; x += 0.4) fine.Box(x - 0.03, b.Eave + rise, mz - 0.03, x + 0.03, b.Eave + rise + 0.55, mz + 0.03, Iron, Skin.Metal);
                foreach (var x in new[] { b.X0 + run, b.X1 - run }) kit.Shaft(x, mz, b.Eave + rise, b.Eave + rise + 2.2, 0.16, 0, 6, Iron, Skin.Metal);
                break;
            case Kind.Annex:
                kit.Roof(b.X0, b.X1, b.Front, Back, b.Eave, rise, true, 0, Slate, Brick, 0.2);
                break;
            default:
                kit.Roof(b.X0, b.X1, b.Front, Back, b.Eave, rise, true, 0, Slate, Brick, 0.35);
                // dormers on both slopes and chimneys through the ridge
                for (var x = b.X0 + 2.5; x < b.X1 - 1.5; x += 5.2)
                    foreach (var (z, out_) in new[] { (b.Front + 1.0, -1), (Back - 1.0, 1) })
                    {
                        kit.Box(x - 0.6, b.Eave, z - 0.5, x + 0.6, b.Eave + 1.9, z + 0.5, Sand, Skin.Stone);
                        kit.Box(x - 0.35, b.Eave + 0.6, z + out_ * 0.5 - 0.02, x + 0.35, b.Eave + 1.6, z + out_ * 0.5 + 0.02, 0x24323c, Skin.Glass);
                        kit.Roof(x - 0.8, x + 0.8, z - 0.65, z + 0.65, b.Eave + 1.9, 0.8, false, 0, Slate, Sand, 0.05);
                    }
                for (var x = b.X0 + 4.5; x < b.X1 - 2; x += 9)
                {
                    kit.Box(x - 0.45, b.Eave + rise - 1.2, mz - 0.35, x + 0.45, b.Eave + rise + 1.3, mz + 0.35, Brick, Skin.Brick);
                    kit.Box(x - 0.55, b.Eave + rise + 1.3, mz - 0.45, x + 0.55, b.Eave + rise + 1.5, mz + 0.45, Sand, Skin.Stone);
                }
                break;
        }
    }

    private static void Spire(Kit kit, Kit fine)
    {
        kit.Shaft(0, 0, 21, 23.4, 1.5, 1.4, 8, Sand, Skin.Stone, Math.PI / 8);
        for (var i = 0; i < 8; i++)
        {
            var a = i * Math.Tau / 8;
            fine.Box(Math.Cos(a) * 1.4 - 0.18, 21.5, Math.Sin(a) * 1.4 - 0.18, Math.Cos(a) * 1.4 + 0.18, 22.9, Math.Sin(a) * 1.4 + 0.18, 0x30383c);
        }
        kit.Shaft(0, 0, 23.4, 23.8, 1.9, 1.9, 8, Copper, Skin.Metal, Math.PI / 8);
        kit.Shaft(0, 0, 23.8, 31, 1.5, 0.12, 8, Copper, Skin.Metal, Math.PI / 8);
        kit.Beam(Kit.V(0, 31, 0), Kit.V(0, 32.6, 0), 0.1, 0xc9a24a, Skin.Metal);
    }

    // a glazed iron awning along the platform side, on brackets from the wall
    private static void Awning(Kit kit, Kit fine)
    {
        foreach (var (x0, x1) in new[] { (-40.0, -3.5), (3.5, 40.0) })
        {
            kit.Box(x0, 4.45, Back, x1, 4.6, Back + 3.2, Iron, Skin.Metal);
            kit.Box(x0 + 0.2, 4.6, Back + 0.2, x1 - 0.2, 4.68, Back + 3.0, 0x9fb8bd, Skin.Glass);
            for (var x = x0 + 0.5; x <= x1; x += 4.4)
            {
                kit.Beam(Kit.V(x, 3.1, Back), Kit.V(x, 4.45, Back + 2.4), 0.14, Iron, Skin.Metal);
                fine.Beam(Kit.V(x, 4.4, Back), Kit.V(x, 4.4, Back + 3.2), 0.16, Iron, Skin.Metal);
            }
            for (var x = x0; x < x1; x += 0.6) fine.Box(x, 4.2, Back + 3.15, x + 0.4, 4.45, Back + 3.22, Sand);
        }
    }

    public override IEnumerable<Sign> Signs()
    {
        // clear of the stonework and posts that stuck through the letters (#1973)
        yield return new(Kit.V(0, 5.85, -10.65 - 0.65), Mathf.Pi, "STATION GRONINGEN", 0.85f);
        yield return new(Kit.V(0, 5.85, Back + 0.2), 0, "GRONINGEN", 0.85f);
    }

    // ----- the hall -----

    public override void Inside(Kit kit, IReadOnlyList<HallRoom> rooms)
    {
        Shell(kit, rooms, r => r.Name switch
        {
            "Stationshal" => (0xa98d6b, 0xb26a48, 0x6e3f2a),
            "Wachtruimte" => (0x8e8478, 0xc9b896, 0x7a5236),
            "Kioskengang" => (0x948a7c, 0xc08a5a, 0x7a5236),
            _ => (0x8a7f70, 0xc7b58f, 0x5a3a28),
        }, p => p.Y > Back - 0.3 && Math.Abs(p.X) < 4 || p.Y < -10.3);
        foreach (var room in rooms)
        {
            var (at, _, _) = Frame(room);
            double x0 = at.X - room.HalfLength, x1 = at.X + room.HalfLength, z0 = at.Y - room.HalfWidth, z1 = at.Y + room.HalfWidth;
            if (room.Name == "Stationshal") Hall_(kit, x0, x1, z0, z1, room.Height);
            else if (room.Name == "Wachtruimte") Waiting(kit, x0, x1, z0, z1);
            else if (room.Name == "Kioskengang") Kiosks(kit, x0, x1, z0, z1);
        }
    }

    private static void Hall_(Kit kit, double x0, double x1, double z0, double z1, double h)
    {
        // the painted wooden ceiling: a grid of beams with gilded bosses, after the neo-gothic hall
        double nx = 6, nz = 4;
        for (var i = 0; i <= nx; i++)
        {
            var x = x0 + 0.15 + i * (x1 - x0 - 0.3) / nx;
            kit.Box(x - 0.14, h - 0.55, z0, x + 0.14, h - 0.05, z1, 0x3d2418);
        }
        for (var k = 0; k <= nz; k++)
        {
            var z = z0 + 0.15 + k * (z1 - z0 - 0.3) / nz;
            kit.Box(x0, h - 0.4, z - 0.11, x1, h - 0.05, z + 0.11, 0x3d2418);
        }
        for (var i = 0; i < nx; i++)
        for (var k = 0; k < nz; k++)
        {
            double cx = x0 + (i + 0.5) * (x1 - x0) / nx, cz = z0 + (k + 0.5) * (z1 - z0) / nz, w = (x1 - x0) / nx / 2 - 0.45, d = (z1 - z0) / nz / 2 - 0.45;
            kit.Box(cx - w, h - 0.14, cz - d, cx + w, h - 0.09, cz + d, (i + k) % 2 == 0 ? 0x2d5a6eu : 0x8c3b2eu);
            kit.Box(cx - w * 0.55, h - 0.17, cz - d * 0.55, cx + w * 0.55, h - 0.14, cz + d * 0.55, (i + k) % 2 == 0 ? 0x3f7a86u : 0xa95a38u);
            kit.Shaft(cx, cz, h - 0.3, h - 0.17, 0.16, 0.34, 8, 0xd9ad4a);
        }
        // two long walls: tiled dado, sandstone bands, a row of arches high up
        foreach (var (z, facing) in new[] { (z0 + 0.03, 1f), (z1 - 0.03, -1f) })
        {
            var face = Kit.Face.Of(new((float)x0, (float)z), new((float)x1, (float)z), new Vector2(0, facing));
            var middle = face.Length / 2;
            foreach (var (a, b) in new[] { (0.0, middle - 2.7), (middle + 2.7, face.Length) })
            {
                kit.On(face, a, b, 0, 1.3, 0, 0.05, 0x4f6b52);
                for (var s = a + 0.5; s < b - 0.3; s += 1.0) kit.On(face, s - 0.02, s + 0.02, 0.1, 1.2, 0.05, 0.06, 0x2f4434);
                kit.On(face, a, b, 1.3, 1.45, 0, 0.09, Sand);
            }
            kit.On(face, 0, face.Length, 5.1, 5.35, 0, 0.12, Sand);
            kit.On(face, 0, face.Length, 5.35, 5.55, 0, 0.05, 0x2d5a6e);
            for (var s = 2.0; s < face.Length - 1; s += 3.6)
            {
                var arch = new Hole(s - 1.2, s + 1.2, 5.9, 8.2, true);
                kit.Fill(face, arch, -0.04, 0xf1dfae, Skin.Lamp);
                kit.Head(face, arch, 0.28, 0.14, Sand);
                kit.On(face, s - 0.04, s + 0.04, 5.9, 7.9, 0.05, 0.08, 0x3d2418);
                kit.On(face, s - 1.2, s + 1.2, 6.9, 6.97, 0.05, 0.08, 0x3d2418);
                kit.On(face, s + 1.65, s + 1.95, 1.45, 5.1, 0, 0.14, 0x8c4a32);
            }
            // on the platform side the clock hangs higher and in front of the band, clear of the sign to the trains
            if (facing > 0) kit.Clock(face, middle, 4.4, 0.55, 0.1);
            else kit.Clock(face, middle, 4.75, 0.45, 0.14);
        }
        // the floor's border and star
        foreach (var (a, b, c, d) in new[] { (x0 + 1, z0 + 1, x1 - 1, z0 + 1.3), (x0 + 1, z1 - 1.3, x1 - 1, z1 - 1), (x0 + 1, z0 + 1.3, x0 + 1.3, z1 - 1.3), (x1 - 1.3, z0 + 1.3, x1 - 1, z1 - 1.3) })
            kit.Box(a, 0.04, b, c, 0.052, d, 0x6e4632, Skin.Paving);
        kit.Shaft(0, 0.8, 0.04, 0.056, 2.2, 2.2, 8, 0x6e4632, Skin.Paving, Math.PI / 8);
        kit.Shaft(0, 0.8, 0.04, 0.062, 1.5, 1.5, 4, 0xd9cba6, Skin.Paving);
        // lamps on chains
        foreach (var x in new[] { -8.0, 0, 8 })
        {
            kit.Beam(Kit.V(x, h - 0.5, 1), Kit.V(x, 6.2, 1), 0.04, 0x222222);
            kit.Shaft(x, 1, 6.05, 6.2, 0.85, 0.85, 8, 0x8a6a2c);
            for (var i = 0; i < 6; i++)
                kit.Shaft(x + Math.Cos(i * Math.Tau / 6) * 0.75, 1 + Math.Sin(i * Math.Tau / 6) * 0.75, 6.2, 6.45, 0.13, 0.13, 8, 0xffe6ae, Skin.Lamp);
        }
        // the ticket counter, a departure board, benches, two pillars and a planter
        kit.Box(-10.5, 0, 4.4, -3.5, 1.05, 5.4, 0x5a3a28);
        kit.Box(-10.6, 1.05, 4.3, -3.4, 1.15, 5.5, Sand, Skin.Stone);
        for (var x = -10.4; x < -3.6; x += 1.7)
        {
            kit.Box(x, 1.15, 4.9, x + 0.08, 2.5, 4.98, 0x8a6a2c, Skin.Metal);
            kit.Box(x + 0.4, 1.15, 4.6, x + 1.0, 1.55, 4.9, 0x20282e, Skin.Glass);
        }
        kit.Box(-10.5, 2.5, 4.85, -3.5, 2.95, 5.02, 0x1f2f4a);
        kit.Box(3.5, 3.1, z1 - 0.3, 9.5, 5.0, z1 - 0.18, 0x10181f);
        for (var row = 0; row < 5; row++)
        {
            kit.Box(3.8, 4.55 - row * 0.3, z1 - 0.33, 4.5, 4.68 - row * 0.3, z1 - 0.3, 0xf2c23a, Skin.Lamp);
            kit.Box(4.8, 4.55 - row * 0.3, z1 - 0.33, 6.4 + (row * 7 % 5) * 0.3, 4.68 - row * 0.3, z1 - 0.3, 0xe9e6da, Skin.Lamp);
            kit.Box(8.6, 4.55 - row * 0.3, z1 - 0.33, 9.1, 4.68 - row * 0.3, z1 - 0.3, 0xf2c23a, Skin.Lamp);
        }
        foreach (var x in new[] { 8.0, 11.0 }) Bench(kit, x, -3);
        foreach (var (x, z) in new[] { (-10.0, -5.0), (10.0, 5.0) })
        {
            kit.Shaft(x, z, 0, 0.5, 0.62, 0.62, 8, Sand, Skin.Stone);
            kit.Shaft(x, z, 0.5, h - 1, 0.36, 0.34, 8, 0x8c4a32);
            kit.Shaft(x, z, h - 1, h - 0.5, 0.36, 0.62, 8, Sand, Skin.Stone);
        }
        kit.Box(-0.6, 0, -0.6, 0.6, 0.55, 0.6, 0x5a3a28);
        kit.Shaft(0, 0, 0.55, 1.9, 0.7, 0.1, 7, 0x4c7a3a);
        kit.Shaft(0, 0, 0.55, 1.2, 0.3, 0.75, 7, 0x3f6a34);
    }

    private static void Bench(Kit kit, double x, double z)
    {
        kit.Box(x - 1.2, 0.42, z - 0.28, x + 1.2, 0.52, z + 0.28, 0x8a5a32);
        kit.Box(x - 1.2, 0.62, z - 0.34, x + 1.2, 1.02, z - 0.26, 0x8a5a32);
        foreach (var dx in new[] { -1.05, 0, 1.05 }) kit.Box(x + dx - 0.05, 0, z - 0.3, x + dx + 0.05, 0.42, z + 0.26, 0x2f2f33, Skin.Metal);
    }

    private static void Waiting(Kit kit, double x0, double x1, double z0, double z1)
    {
        var mz = (z0 + z1) / 2;
        for (var x = x0 + 3; x < x1 - 2; x += 5)
        {
            Bench(kit, x, mz - 0.6);
            Bench(kit, x, mz + 1.8);
            kit.Box(x - 0.5, 4.75, mz - 0.5, x + 0.5, 4.9, mz + 0.5, 0xfff0c8, Skin.Lamp);
        }
        for (var x = x0; x < x1; x += 3) kit.Box(x, 4.6, z0, x + 0.2, 4.95, z1, 0x4a2f1d);
        kit.Box(x0 + 0.05, 0, z0 + 0.05, x1 - 0.05, 1.1, z0 + 0.12, 0x6e4632);
        kit.Box(x0 + 1, 0, z1 - 1, x0 + 2, 1.9, z1 - 0.2, 0x2d5a6e);
        kit.Box(x0 + 1.1, 0.9, z1 - 1.05, x0 + 1.9, 1.75, z1 - 1, 0xbfe0ea, Skin.Lamp);
    }

    private static void Kiosks(Kit kit, double x0, double x1, double z0, double z1)
    {
        var colours = new uint[] { 0xd9812b, 0x3d6fa5, 0x5f8f4a };
        var mx = (x0 + x1) / 2;
        for (var i = 0; i < 3; i++)
        {
            var x = mx - 5 + i * 5;
            var z = z0 + 1.2;
            kit.Box(x - 1.6, 0, z, x + 1.6, 1.0, z + 0.9, colours[i]);
            kit.Box(x - 1.7, 1.0, z - 0.05, x + 1.7, 1.1, z + 1.0, 0xe9e4d6);
            foreach (var dx in new[] { -1.6, 1.52 }) kit.Box(x + dx, 1.1, z + 0.8, x + dx + 0.08, 2.5, z + 0.88, 0x3d2418);
            for (var k = 0; k < 8; k++) kit.Box(x - 1.7 + k * 0.425, 2.5, z - 0.2, x - 1.7 + (k + 1) * 0.425, 2.72, z + 1.2, k % 2 == 0 ? colours[i] : 0xf1ead8);
            for (var k = 0; k < 6; k++) kit.Box(x - 1.3 + k * 0.45, 1.1, z + 0.3, x - 1.0 + k * 0.45, 1.3 + k % 3 * 0.07, z + 0.6, k % 2 == 0 ? 0xc98a3cu : 0xa9463au);
        }
        kit.Shaft(mx, z1 - 2, 0, 1.0, 0.1, 0.1, 8, 0x2f2f33, Skin.Metal);
        kit.Shaft(mx, z1 - 2, 1.0, 1.08, 0.8, 0.8, 12, 0x8a5a32);
    }

    public override IEnumerable<Sign> InsideSigns(IReadOnlyList<HallRoom> rooms)
    {
        yield return new(Kit.V(-7, 2.72, 4.82), Mathf.Pi, "LOKET", 0.3f);
        yield return new(Kit.V(0, 5.9, -6.85), 0, "Uitgang stadszijde", 0.34f, 0x3d2418);
        yield return new(Kit.V(0, 4.0, 8.86), Mathf.Pi, "landmarks.sign.trains", 0.34f);
        yield return new(Kit.V(6.5, 5.25, 8.6), Mathf.Pi, "VERTREK", 0.3f);
        yield return new(Kit.V(-22, 3.6, 0.16), 0, "Wachtruimte", 0.45f, 0x3d2418);
        yield return new(Kit.V(22, 3.6, 0.16), 0, "Broodjes van Wiebelwerk", 0.45f, 0x3d2418);
    }
}
