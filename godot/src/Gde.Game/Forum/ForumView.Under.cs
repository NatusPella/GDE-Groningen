using Gde.Forum;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Forum;

/// <summary>
/// What lies under and beside the Forum: the car park with its way in, and the bicycle store under the square. Drawn
/// from <see cref="ForumGarage"/> and <see cref="BikeStall"/>; levels out of sight are hidden. Unlit: no sun, no weather.
/// </summary>
public sealed partial class ForumView
{
    private const double UnderFrom = 130;
    private Node3D? _under, _street;
    private readonly Node3D[] _decks = new Node3D[ForumGarage.Levels];
    private Node3D? _stall;

    public VehicleCatalog? Catalog { get; set; }

    private const uint Concrete = 0x8d8a84, Rough = 0x77736c, Screed = 0xbdbcb8, Bay = 0x6f7072, Ink = 0x1c1d1f, Lamp = 0xfff4d8;

    private void UpdateUnder(Vector3 at, double distance)
    {
        if (distance < UnderFrom && _under is null) BuildUnder();
        if (_under is null) return;
        _under.Position = _street!.Position = at;
        var near = distance < UnderFrom + 20;
        _street.Visible = near;
        var eye = GetViewport().GetCamera3D()?.Position.Y - at.Y ?? 0;
        var below = near && eye < ForumGarage.Under;
        _under.Visible = near;
        for (var l = 1; l <= ForumGarage.Levels; l++) _decks[l - 1].Visible = below || l == 1 && distance < 60;
        _stall!.Visible = below || distance < 80;
    }

    private void BuildUnder()
    {
        var turn = new Vector3(0, (float)-ForumPlan.Angle, 0);
        AddChild(_under = new Node3D { Rotation = turn });
        AddChild(_street = new Node3D { Rotation = turn });
        for (var l = 1; l <= ForumGarage.Levels; l++)
        {
            _under.AddChild(_decks[l - 1] = new Node3D());
            BuildDeck(_decks[l - 1], l);
        }
        _under.AddChild(_stall = new Node3D());
        BuildStall(_stall);
        BuildWayIn(_street);
    }

    private static void Put(Node3D parent, Mesher mesh, Material material)
    {
        if (mesh.Instance(material) is { } instance) parent.AddChild(instance);
    }

    private static void Flatten(Mesher m, double u0, double u1, double v0, double v1, double h, uint colour, bool down = false)
    {
        if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
        m.Quad(P(u0, h, v0), P(u1, h, v0), P(u1, h, v1), P(u0, h, v1), down ? Vector3.Down : Vector3.Up, C(colour));
    }

    // a standing wall along a segment, seen from both sides
    private static void Upright(Mesher m, double au, double av, double bu, double bv, double h0, double h1, uint colour, double b0 = double.NaN)
    {
        var other = double.IsNaN(b0) ? h0 : b0;
        var n = new Vector3((float)-(bv - av), 0, (float)(bu - au)).Normalized();
        m.Quad(P(au, h0, av), P(bu, other, bv), P(bu, other + h1 - h0, bv), P(au, h1, av), n, C(colour));
    }

    private static void Pillar(Mesher m, double u, double h0, double h1, double v, double radius, uint colour)
    {
        for (var i = 0; i < 8; i++)
        {
            double a = i * Math.Tau / 8, b = (i + 1) * Math.Tau / 8;
            var n = new Vector3((float)Math.Cos((a + b) / 2), 0, (float)Math.Sin((a + b) / 2));
            m.Quad(P(u + Math.Cos(a) * radius, h0, v + Math.Sin(a) * radius), P(u + Math.Cos(b) * radius, h0, v + Math.Sin(b) * radius),
                P(u + Math.Cos(b) * radius, h1, v + Math.Sin(b) * radius), P(u + Math.Cos(a) * radius, h1, v + Math.Sin(a) * radius), n, C(colour));
        }
    }

    private static void Disc(Mesher m, double u, double h, double v, double radius, uint colour)
    {
        for (var i = 0; i < 10; i++)
        {
            double a = i * Math.Tau / 10, b = (i + 1) * Math.Tau / 10;
            m.Tri(P(u, h, v), P(u + Math.Cos(a) * radius, h, v + Math.Sin(a) * radius), P(u + Math.Cos(b) * radius, h, v + Math.Sin(b) * radius), Vector3.Down, C(colour));
        }
    }

    private static bool OnRim(double u, double v) => Math.Abs(Math.Pow(u / ForumGarage.VoidU, 4) + Math.Pow(v / ForumGarage.VoidV, 4) - 1) < 0.01;

    private static Label3D Write(Node3D parent, string text, double u, double h, double v, float size, Color colour, float turn = 0)
    {
        var label = new Ui.WorldSign
        {
            Text = text, Position = P(u, h, v), Rotation = new Vector3(0, turn, 0), FontSize = 64, PixelSize = size / 64, Modulate = colour,
            OutlineSize = 0, DoubleSided = false, VisibilityRangeEnd = 60,
        };
        parent.AddChild(label);
        return label;
    }

    private void BuildDeck(Node3D parent, int level)
    {
        Mesher solid = new(true), bright = new(false), glass = new(false);
        var f = ForumGarage.Floor(level);
        var top = f + ForumGarage.Ceiling;
        double west = ForumGarage.West, east = ForumGarage.East, north = ForumGarage.North, south = ForumGarage.South;

        // floor and ceiling round the void; the lowest floor is whole
        for (var u = west; u < east - 0.01; u += 1)
        {
            var mid = Math.Abs(u + 0.5) / ForumGarage.VoidU;
            var gap = mid < 1 ? ForumGarage.VoidV * Math.Pow(1 - mid * mid * mid * mid, 0.25) : 0;
            foreach (var (v0, v1) in gap > 0 ? [(north, -gap), (gap, south)] : new[] { (north, south) })
            {
                Flatten(solid, u, u + 1, v0, v1, f, Screed);
                Flatten(solid, u, u + 1, v0, v1, top, Concrete, true);
            }
            if (gap <= 0) continue;
            // the void ends under the square: without this lid one looks into the sky from below
            if (level == 1) Flatten(solid, u, u + 1, -gap, gap, top, Concrete, true);
            if (level == ForumGarage.Levels) Flatten(solid, u, u + 1, -gap, gap, f, Screed);
            // the edge of the deck above, as seen across the void
            else foreach (var side in (ReadOnlySpan<double>)[-gap, gap]) Upright(solid, u, side, u + 1, side, f - 0.32, f, Concrete);
        }
        if (level == 1)
        {
            Flatten(solid, ForumGarage.LinkWest, ForumGarage.LaneFoot, south, ForumGarage.LaneV + ForumGarage.LaneHalf, f, Screed);
            Flatten(solid, ForumGarage.LinkWest, ForumGarage.LaneFoot, south, ForumGarage.LaneV + ForumGarage.LaneHalf, top, Concrete, true);
        }

        // walls: rough concrete, glass round the void
        foreach (var w in ForumGarage.Walls(level))
        {
            if (Math.Abs(w.Av - w.Bv) < 0.01 && Math.Abs(Math.Abs(w.Au) - 13) < 0.01) continue; // the rails of the ramps
            if (OnRim(w.Au, w.Av) && OnRim(w.Bu, w.Bv))
            {
                Upright(glass, w.Au, w.Av, w.Bu, w.Bv, f + 0.05, f + 1.05, 0xb8d8e4);
                solid.Beam(P(w.Au, f + 1.08, w.Av), P(w.Bu, f + 1.08, w.Bv), 0.05f, C(Ink));
                continue;
            }
            if (level == 1 && w.Av > south + 0.1 && w.Au > ForumGarage.LaneFoot - 0.1) continue; // drawn with the way in
            var length = Math.Sqrt((w.Bu - w.Au) * (w.Bu - w.Au) + (w.Bv - w.Av) * (w.Bv - w.Av));
            var parts = Math.Max(1, (int)(length / 1.8));
            for (var i = 0; i < parts; i++)
            {
                double a = i / (double)parts, b = (i + 1) / (double)parts;
                Upright(solid, w.Au + (w.Bu - w.Au) * a, w.Av + (w.Bv - w.Av) * a, w.Au + (w.Bu - w.Au) * b, w.Av + (w.Bv - w.Av) * b, f - 0.3, top,
                    i % 2 == 0 ? Rough : 0x7f7b73u);
            }
        }
        foreach (var ramp in ForumGarage.Ramps)
        {
            if (Math.Abs(ramp.H0 - f) > 0.1) continue;
            solid.Quad(P(ramp.U0, ramp.H0 + 0.01, ramp.V0 - ramp.Half), P(ramp.U1, ramp.H1 + 0.01, ramp.V0 - ramp.Half),
                P(ramp.U1, ramp.H1 + 0.01, ramp.V0 + ramp.Half), P(ramp.U0, ramp.H0 + 0.01, ramp.V0 + ramp.Half), Vector3.Up, C(0x9a9893));
            foreach (var side in (ReadOnlySpan<double>)[-ramp.Half, ramp.Half])
            {
                double h0 = ramp.HeightAt(Math.Clamp(-13.0, Math.Min(ramp.U0, ramp.U1), Math.Max(ramp.U0, ramp.U1)), ramp.V0) ?? ramp.H0;
                double h1 = ramp.HeightAt(13, ramp.V0) ?? ramp.H1;
                Upright(solid, -13, ramp.V0 + side, 13, ramp.V0 + side, h0, h0 + 0.7, Concrete, h1);
            }
        }

        // places, lines, chargers
        foreach (var bay in ForumGarage.Bays)
        {
            if (bay.Level != level) continue;
            double hu = bay.AlongV ? 1.25 : 2.4, hv = bay.AlongV ? 2.4 : 1.25;
            Flatten(solid, bay.U - hu, bay.U + hu, bay.V - hv, bay.V + hv, f + 0.008, Bay);
            foreach (var side in (ReadOnlySpan<double>)[-1, 1])
                if (bay.AlongV) Flatten(solid, bay.U + side * hu - 0.05, bay.U + side * hu + 0.05, bay.V - hv, bay.V + hv, f + 0.012, 0xe8e8e4);
                else Flatten(solid, bay.U - hu, bay.U + hu, bay.V + side * hv - 0.05, bay.V + side * hv + 0.05, f + 0.012, 0xe8e8e4);
            if (!bay.Charging) continue;
            Flatten(bright, bay.U - 0.5, bay.U + 0.5, bay.V - 0.6, bay.V + 0.6, f + 0.014, 0x2f8a4c);
            bright.Tri(P(bay.U + 0.1, f + 0.018, bay.V - 0.45), P(bay.U - 0.25, f + 0.018, bay.V + 0.08), P(bay.U + 0.06, f + 0.018, bay.V + 0.02), Vector3.Up, C(Lamp));
            bright.Tri(P(bay.U - 0.1, f + 0.018, bay.V + 0.45), P(bay.U + 0.25, f + 0.018, bay.V - 0.08), P(bay.U - 0.06, f + 0.018, bay.V - 0.02), Vector3.Up, C(Lamp));
        }
        // black arrows: east along the north aisle, west along the south one
        foreach (var (v, way) in new[] { (-9.0, 1.0), (10.5, -1.0) })
            for (var u = -24.0; u <= 24; u += 12)
            {
                Flatten(solid, u - 1.1, u + 0.4, v - 0.14, v + 0.14, f + 0.016, Ink);
                var tip = way > 0 ? u + 1.2 : u - 1.9;
                var back = way > 0 ? u + 0.4 : u - 1.1;
                solid.Tri(P(tip, f + 0.016, v), P(back, f + 0.016, v - 0.5), P(back, f + 0.016, v + 0.5), Vector3.Up, C(Ink));
            }

        // columns with their letters and the green walking signs
        var letter = 0;
        foreach (var (u, v) in ForumGarage.Columns)
        {
            Pillar(solid, u, f, f + 1.15, v, 0.43, 0x6a6862);
            Pillar(solid, u, f + 1.15, top, v, 0.42, 0xb3b0a8);
            var name = v < 0 ? "D" : "E";
            var face = v < 0 ? v + 0.46 : v - 0.46;
            Write(parent, name, u, f + 1.9, face, 0.5f, C(Ink), v < 0 ? 0 : Mathf.Pi);
            if (letter++ % 4 != 0) continue;
            solid.Box(u, f + 2.25, face - Math.Sign(face - v) * 0.03, 0.55, 0.3, 0.04, C(0x1f8a50));
            Write(parent, "›", u, f + 2.42, face + Math.Sign(face - v) * 0.001, 0.4f, C(Lamp), v < 0 ? 0 : Mathf.Pi);
        }
        // one line of light down the middle of each aisle and round lamps
        foreach (var v in (ReadOnlySpan<double>)[-9.2, 10.2])
        {
            Flatten(bright, west + 2, east - 2, v - 0.07, v + 0.07, top - 0.02, Lamp, true);
            for (var u = west + 5; u < east - 2; u += 8) Disc(bright, u, top - 0.03, v + (v < 0 ? -3.6 : 4), 0.32, Lamp);
        }
        // the lifts
        foreach (var (u, v, way) in ForumPlan.Lifts)
        {
            solid.Box(u, f, v, ForumPlan.LiftHalfU * 2, ForumGarage.Ceiling, ForumPlan.LiftHalfV * 2, C(0xa7a49d));
            var door = v + (ForumPlan.LiftHalfV + 0.02) * (v > 0 ? -1 : 1);
            bright.Box(u, f, door, 1.6, 2.2, 0.03, C(0x55585e));
            Write(parent, $"P{level}", u, f + 2.45, door + (v > 0 ? -0.03 : 0.03), 0.35f, C(Lamp), v > 0 ? Mathf.Pi : 0);
        }
        // the parked cars, one batch per model
        if (Catalog is { } catalog)
        {
            var ids = new[] { "knakker", "mug", "pienter", "statig" }.Where(id => catalog.TryGet(id, out _)).ToArray();
            var random = new Random(31 * level);
            var places = ForumGarage.Bays.Where(b => b.Level == level && b.Taken).GroupBy(_ => ids.Length == 0 ? "" : ids[random.Next(ids.Length)]);
            foreach (var group in places)
                if (catalog.TryGet(group.Key, out var spec))
                    Stand(parent, spec, [.. group.Select(b => (b.U, f, b.V, b.AlongV ? 0.0 : Math.PI / 2, random.Next()))], 70, cars: true);
        }
        // the ribbon of light, wavy, hanging in the void from the top level down
        if (level == 1)
        {
            var ribbon = new Mesher(false);
            for (var i = 0; i < 90; i++)
            {
                Vector3 At(int k, double drop)
                {
                    var t = k / 90.0 * Math.Tau;
                    return P(10.5 * Math.Cos(t), ForumGarage.Floor(2) + 0.6 + 1.3 * Math.Sin(t * 3) + drop, 4.2 * Math.Sin(t) + 0.8 * Math.Sin(t * 5));
                }
                ribbon.Quad(At(i, 0), At(i + 1, 0), At(i + 1, 0.55), At(i, 0.55), Vector3.Back, Colors.White,
                    new Vector2(i, 0), new Vector2(i + 1, 0), new Vector2(i + 1, 1), new Vector2(i, 1));
                if (i % 9 == 0) solid.Beam(At(i, 0.55), At(i, 0.55) with { Y = (float)top }, 0.02f, C(Ink));
            }
            Put(parent, ribbon, Shaded("forum_ribbon"));
        }
        Put(parent, solid, Under);
        Put(parent, bright, Under);
        Put(parent, glass, Balustrade);
    }

    // parked vehicles as instances of the fleet's own meshes; far meshes beyond a short distance
    private void Stand(Node3D parent, VehicleSpec spec, (double U, double H, double V, double Turn, int Seed)[] places, float visibleTo, bool cars = false)
    {
        if (places.Length == 0) return;
        var middle = new Vector3((float)places.Average(p => p.U), (float)places[0].H, (float)places.Average(p => p.V));
        foreach (var (lod, from, to) in new[] { (VehicleLod.Near, 0f, 28f), (VehicleLod.Far, 28f, visibleTo) })
        {
            var multi = new MultiMesh
            {
                TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours,
                Mesh = Models.Mesh(spec, lod), InstanceCount = places.Length,
            };
            Instancing.Whiten(multi);
            for (var i = 0; i < places.Length; i++)
            {
                var p = places[i];
                multi.SetInstanceTransform(i, new Transform3D(new Basis(Vector3.Up, (float)p.Turn), new Vector3((float)p.U, (float)p.H, (float)p.V) - middle));
                var paint = Color.FromHsv((p.Seed % 97) / 97f, p.Seed % 3 == 0 ? 0.6f : 0.12f, 0.25f + p.Seed % 5 * 0.14f);
                multi.SetInstanceCustomData(i, Models.Pack(paint, VehicleLights.None, 0, 0, 0, 0, 0));
                if (!cars) continue;
                var (wx, wy) = ForumPlan.ToWorld(p.U, p.V);
                _cars.Add(new ParkedCar(CarKey(wx, wy, p.H), wx, wy, p.H, Heading(p.U, p.V, p.Turn), spec.Id, (int)(paint.ToRgba32() >> 8), multi, i,
                    multi.GetInstanceTransform(i)));
            }
            parent.AddChild(new MultiMeshInstance3D { Multimesh = multi, Position = middle, VisibilityRangeBegin = from, VisibilityRangeEnd = to });
        }
    }

    private void BuildStall(Node3D parent)
    {
        Mesher solid = new(true), bright = new(false), glass = new(false);
        double f = BikeStall.Floor, top = f + BikeStall.Ceiling, w = BikeStall.West, e = BikeStall.East, n = BikeStall.North, s = BikeStall.South;
        Flatten(solid, w, e, n, s, f, 0xd2d1cc);
        Flatten(solid, w, e, n, s, top, 0xb9b7b0, true);
        double near = BikeStall.DownV - BikeStall.LaneHalf - 0.15, far = BikeStall.UpV + BikeStall.LaneHalf + 0.15;
        foreach (var (au, av, bu, bv) in new[] { (w, n, e, n), (w, s, e, s), (w, n, w, s), (e, n, e, near), (e, far, e, s) })
            Upright(solid, au, av, bu, bv, f, top, 0xa9a59c);
        // the way down and the way up: ridged belts, glass sides, black handrails
        foreach (var v in (ReadOnlySpan<double>)[BikeStall.DownV, BikeStall.UpV])
        {
            for (var u = e; u < BikeStall.Top - 0.01; u += 0.5)
            {
                double h0 = BikeStall.LaneHeight(u), h1 = BikeStall.LaneHeight(u + 0.5);
                solid.Quad(P(u, h0 + 0.01, v - 0.7), P(u + 0.5, h1 + 0.01, v - 0.7), P(u + 0.5, h1 + 0.01, v + 0.7), P(u, h0 + 0.01, v + 0.7),
                    Vector3.Up, C((int)(u * 2) % 2 == 0 ? 0x77797cu : 0x8a8c8fu));
                foreach (var side in (ReadOnlySpan<double>)[-BikeStall.LaneHalf, BikeStall.LaneHalf])
                    Upright(glass, u, v + side, u + 0.5, v + side, h0 + 0.05, h0 + 0.95, 0xaed4d8, h1 + 0.05);
            }
            foreach (var side in (ReadOnlySpan<double>)[-BikeStall.LaneHalf, BikeStall.LaneHalf])
                solid.Beam(P(e, f + 1, v + side), P(BikeStall.Top, 1, v + side), 0.08f, C(Ink));
        }
        foreach (var side in (ReadOnlySpan<double>)[near, far])
            Upright(solid, e, side, BikeStall.PitWest, side, f, top, 0xa9a59c);
        foreach (var (u, v) in BikeStall.Columns) Pillar(solid, u, f, top, v, 0.3, 0xc4c1b8);
        for (var u = w + 4; u < e; u += 5)
            for (var v = n + 3; v < s; v += 5) Disc(bright, u, top - 0.02, v, 0.36, Lamp);
        // the attendant's booth
        foreach (var (au, av, bu, bv) in new[] { (-42.5, 29.5, -39.0, 29.5), (-42.5, 29.5, -42.5, 33.0) })
        {
            Upright(glass, au, av, bu, bv, f, f + 2.4, 0xc4e0e8);
            solid.Beam(P(au, f + 2.4, av), P(bu, f + 2.4, bv), 0.08f, C(0x3b4046));
        }
        solid.Box(-40.6, f, 31, 2.2, 0.95, 0.7, C(0x8a6a46));
        solid.Box(-40.6, f + 0.95, 31, 0.5, 0.35, 0.08, C(Ink));
        // two tiers of racks, black with red-orange handles
        foreach (var slot in BikeStall.Slots)
        {
            var h = f + slot.Tier * 1.15;
            solid.Box(slot.U, h + 0.02, slot.V, BikeStall.RackDepth, 0.05, 0.12, C(0x232528));
            if (slot.Tier == 0) continue;
            solid.Box(slot.U + BikeStall.RackDepth / 2, h + 0.02, slot.V, 0.07, 0.32, 0.07, C(0xd4472c));
            solid.Beam(P(slot.U + 0.55, h + 0.05, slot.V), P(slot.U + 0.55, h + 0.55, slot.V), 0.03f, C(0x232528));
        }
        foreach (var u in BikeStall.Rows)
            for (var v = BikeStall.RowFrom; v < BikeStall.RowFrom + BikeStall.PerRow * BikeStall.Step; v += 2.6)
            {
                solid.Box(u, f, v - 0.3, 0.09, 1.2, 0.09, C(0x232528));
                solid.Beam(P(u - 0.9, f + 1.15, v - 0.3), P(u + 0.9, f + 1.15, v - 0.3), 0.08f, C(0x232528));
            }
        if (Catalog is { } catalog)
        {
            string[] ids = ["omafiets", "stadsfiets", "herenfiets", "transportfiets"];
            var random = new Random(77);
            foreach (var x in BikeStall.Slots.Where(x => x.Taken))
                _stalls.Add((x.U, f + x.Tier * 1.15 + 0.05, x.V, (random.Next() & 1) == 0 ? Math.PI / 2 : -Math.PI / 2));
        }
        Put(parent, solid, Under);
        Put(parent, bright, Under);
        Put(parent, glass, Balustrade);
    }

    // what is seen at street level: the pit of the car ramp with its portal, and the glass canopy of the bicycle store
    private void BuildWayIn(Node3D parent)
    {
        Mesher solid = new(true), bright = new(false), glass = new(false);
        double v = ForumGarage.LaneV, half = ForumGarage.LaneHalf, top = ForumGarage.LaneTop, pit = ForumGarage.PitWest, foot = ForumGarage.LaneFoot;
        var f = ForumGarage.First;
        double Ramp(double u) => ForumGarage.Entry.HeightAt(u, v) ?? f;
        for (var u = foot; u < top - 0.01; u += 1)
        {
            double h0 = Ramp(u), h1 = Ramp(Math.Min(top, u + 1));
            solid.Quad(P(u, h0 + 0.01, v - half), P(u + 1, h1 + 0.01, v - half), P(u + 1, h1 + 0.01, v + half), P(u, h0 + 0.01, v + half), Vector3.Up, C((int)u % 2 == 0 ? 0x605c58u : 0x6a6660u));
            foreach (var side in (ReadOnlySpan<double>)[v - half, v + half])
                solid.Quad(P(u, f - 0.3, side), P(u + 1, f - 0.3, side), P(u + 1, u < pit ? f + ForumGarage.Ceiling : 0, side), P(u, u < pit ? f + ForumGarage.Ceiling : 0, side), Vector3.Back, C(Rough));
        }
        // the lid over the covered part and the face above the mouth
        Flatten(solid, foot, pit, v - half, v + half, f + ForumGarage.Ceiling, Concrete, true);
        Upright(solid, pit, v - half, pit, v + half, f + ForumGarage.Ceiling, 0, Concrete);
        Upright(solid, foot, v - half, foot, v - half + 0.01, f - 0.3, f + ForumGarage.Ceiling, Rough);
        foreach (var w in ForumGarage.Parapet)
        {
            Upright(glass, w.Au, w.Av, w.Bu, w.Bv, 0.08, 1.05, 0xb8d8e4);
            solid.Beam(P(w.Au, 1.08, w.Av), P(w.Bu, 1.08, w.Bv), 0.06f, C(0x9aa0a6));
            solid.Beam(P(w.Au, 0.04, w.Av), P(w.Bu, 0.04, w.Bv), 0.16f, C(0x8d8a84));
        }
        // the height bar, red and white, and the sign over the way in
        for (var i = 0; i < 10; i++)
            solid.Box(top - 1.5, 2.3, v - half + 0.25 + i * 0.5, 0.12, 0.14, 0.5, C(i % 2 == 0 ? 0xc62f2au : 0xf2f0eau));
        foreach (var side in (ReadOnlySpan<double>)[v - half - 0.2, v + half + 0.2]) solid.Box(top - 1.5, 0, side, 0.16, 3.6, 0.16, C(0x4a4e54));
        bright.Box(top - 1.5, 2.75, v, 0.14, 0.85, half * 2 + 0.4, C(0x1d2b45));
        var east = Mathf.Pi / 2;
        Write(parent, texts[new Gde.Core.TextKey("forum.garage.sign")], top - 1.42, 3.38, v, 0.34f, C(0xffffff), east);
        Write(parent, texts[new Gde.Core.TextKey("forum.garage.free")], top - 1.42, 2.98, v - 0.6, 0.34f, C(0x49e06a), east);
        bright.Tri(P(top - 1.42, 2.98, v + 1.7), P(top - 1.42, 3.16, v + 1.1), P(top - 1.42, 2.8, v + 1.1), Vector3.Right, C(0x49e06a));
        // the P on the facade by the south door: down by the lift inside
        bright.Box(-6, 2.4, 14.6, 0.9, 0.9, 0.06, C(0x1f4e9c));
        Write(parent, "P", -6, 2.85, 14.64, 0.75f, C(0xffffff));

        // the sloped glass hood over the walkways, on blocks of granite
        double west = BikeStall.PitWest - 0.4, far = BikeStall.Top + 0.6, a = BikeStall.DownV - 1.35, b = BikeStall.UpV + 1.35;
        glass.Quad(P(west, 2.9, a), P(far, 4.1, a), P(far, 4.1, b), P(west, 2.9, b), Vector3.Up, C(0xbfe0e4));
        foreach (var side in (ReadOnlySpan<double>)[a, b])
        {
            glass.Quad(P(west, 0, side), P(far, 0, side), P(far, 4.1, side), P(west, 2.9, side), Vector3.Back, C(0xbfe0e4));
            foreach (var u in (ReadOnlySpan<double>)[west, (west + far) / 2, far])
                solid.Beam(P(u, 0, side), P(u, 2.9 + 1.2 * (u - west) / (far - west), side), 0.08f, C(0x8b9298));
            solid.Beam(P(west, 2.9, side), P(far, 4.1, side), 0.1f, C(0x8b9298));
            solid.Box(far, 0, side, 1.1, 1.0, 0.7, C(0x9b9892));
            solid.Box(west, 0, side, 0.7, 1.0, 0.7, C(0x9b9892));
        }
        // dark parasols with tables beside it
        foreach (var (u, pv) in new[] { (-36.0, 33.0), (-31.0, 33.5), (-26.0, 33.0) })
        {
            solid.Box(u, 0, pv, 0.08, 2.5, 0.08, C(0x35373a));
            Disc(solid, u, 2.45, pv, 1.6, 0x2c2f33);
            solid.Box(u, 0.7, pv, 0.9, 0.05, 0.9, C(0x77797c));
            foreach (var seat in (ReadOnlySpan<double>)[-0.8, 0.8]) solid.Box(u + seat, 0, pv, 0.45, 0.46, 0.45, C(0x35373a));
        }
        Put(parent, solid, Under);
        Put(parent, bright, Under);
        Put(parent, glass, Balustrade);
    }
}
