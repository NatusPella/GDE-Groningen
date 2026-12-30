using Gde.Interiors;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>
/// The spiral stair and the floors above and below the deck (MuseumInside): the corridors under water with their
/// portholes, a gallery under each pavilion and the room in the tower. Colours and shapes of our own.
/// </summary>
internal sealed partial class Museum
{
    private const float Storey = (float)MuseumInside.Storey;

    private Vector2 StairAt => Local(MuseumInside.Stair.X, MuseumInside.Stair.Y);

    private (Vector2, float, bool, bool) Well(bool floor, bool ceiling) => (StairAt, (float)MuseumInside.Outer, floor, ceiling);

    private bool InWell(Vector2 p) => p.DistanceTo(StairAt) < MuseumInside.Outer + 0.8;

    private void Floors(Kit kit)
    {
        // under water: deep blue walls, pale floors
        kit.Place = new Transform3D(Basis.Identity, new Vector3(0, -Storey, 0));
        Shell(kit, MuseumInside.Lower, r => r.Name switch
        {
            "Waterzaal" => (0xb9c4c2, 0x2f6c7a, 0xdfe6e4),
            "Paviljoenzaal" => (0x8a6a4c, 0xe9bcb6, 0xe8e4da),
            _ => (0xd8d2c4, 0x3f7f93, 0xcfe0e0),
        }, _ => false, Well(floor: false, ceiling: true));
        foreach (var room in MuseumInside.Lower)
        {
            switch (room.Name)
            {
                case "Waterzaal": Hang(kit, room, -Storey, 5, 2.4); break;
                case "Paviljoenzaal": Hang(kit, room, -Storey, 7, 2.4); break;
                case "Gang west" or "Gang oost":
                    kit.Place = new Transform3D(Basis.Identity, new Vector3(0, -Storey, 0));
                    Portholes(kit, room);
                    break;
            }
        }

        kit.Place = new Transform3D(Basis.Identity, new Vector3(0, Storey, 0));
        Shell(kit, MuseumInside.Upper, _ => (0x9b7650, 0xd7a83c, 0xf4f2ee), _ => false, Well(floor: true, ceiling: false));
        foreach (var room in MuseumInside.Upper) Hang(kit, room, Storey, 9, 0, bench: false);

        kit.Place = Transform3D.Identity;
        Spiral(kit);
    }

    // a gallery turned with its room, on its own floor
    private void Hang(Kit kit, HallRoom room, float level, int seed, double doorway, bool bench = true)
    {
        var (at, u, _) = Frame(room);
        var centre = new Vector3(at.X, 0, at.Y);
        var turn = new Basis(Vector3.Up, -Mathf.Atan2(u.Y, u.X));
        kit.Place = new Transform3D(turn, centre - turn * centre + new Vector3(0, level, 0));
        Gallery(kit, at, room, seed, doorway, bench);
    }

    // round windows onto the canal, and a lamp between every two
    private void Portholes(Kit kit, HallRoom room)
    {
        var (at, u, v) = Frame(room);
        float hl = (float)room.HalfLength, hw = (float)room.HalfWidth;
        foreach (var side in new[] { -1f, 1f })
        {
            var from = at - u * hl + v * (side * (hw - 0.04f));
            var face = Kit.Face.Of(from, from + u * (hl * 2), -v * side);
            for (var s = 4.0; s < face.Length - 3; s += 5)
            {
                Round(kit, face.At(s, 1.6), face, 0.75, 0xc9a24a);
                Round(kit, face.At(s, 1.6, 0.01), face, 0.62, 0x2a7f86);
                Round(kit, face.At(s - 0.2, 1.8, 0.02), face, 0.12, 0x9fe0d8);
                var lamp = face.At(s + 2.5, 0, 0.1);
                kit.Box(lamp.X - 0.12, 2.3, lamp.Z - 0.08, lamp.X + 0.12, 2.5, lamp.Z + 0.08, 0xfff2cf, Skin.Lamp);
            }
        }
    }

    // two turns round a golden post, from under water to the tower; the railing is open where one steps off
    private void Spiral(Kit kit)
    {
        var axis = StairAt;
        const int treads = 40;
        const double step = Math.Tau / treads;
        const float inner = (float)MuseumInside.Inner - 0.35f, outer = (float)MuseumInside.Outer;
        kit.Shaft(axis.X, axis.Y, -Storey, Storey + 1.1, inner, inner, 10, Gold, Skin.Metal);
        // the spot at an angle from the mouth, going down, as MuseumInside measures it
        Vector3 P(double turn, double radius, double up)
        {
            var (x, y) = MuseumInside.At(-Math.Cos(turn) * radius, -Math.Sin(turn) * radius);
            var p = Local(x, y);
            return Kit.V(p.X, up, p.Y);
        }
        double H(double turn) => -turn / Math.Tau * Storey;
        for (var i = -treads; i < treads; i++)
        {
            double a = i * step, b = a + step, y = H((a + b) / 2) + 0.02;
            kit.Quad(P(a, inner, y), P(a, outer, y), P(b, outer, y), P(b, inner, y), Vector3.Up, Confetti[(i + treads) % 7]);
            kit.Quad(P(a, inner, y - 0.12), P(a, outer, y - 0.12), P(b, outer, y - 0.12), P(b, inner, y - 0.12), Vector3.Down, White);
            // at the mouth on every floor no railing
            var mouth = Math.Abs(Math.IEEERemainder(a, Math.Tau)) < 0.6;
            if (mouth) continue;
            kit.Beam(P(a, outer - 0.06, H(a)), P(a, outer - 0.06, H(a) + 1.0), 0.05, 0x55585c, Skin.Metal);
            kit.Beam(P(a, outer - 0.06, H(a) + 1.0), P(b, outer - 0.06, H(b) + 1.0), 0.07, White);
        }
        // the well between the floors: round walls where no room is
        foreach (var (from, to) in new (double, double)[] { (-Storey + MuseumInside.LowerHeight, 0), (MuseumInside.Entrance.Height, Storey) })
            for (var i = 0; i < 24; i++)
            {
                double a = i * Math.Tau / 24, b = a + Math.Tau / 24;
                var inward = P(0, 0, 0) - P(a + Math.Tau / 48, outer, 0);
                kit.Quad(P(a, outer, from), P(b, outer, from), P(b, outer, to), P(a, outer, to), inward, 0x3f7f93);
            }
    }
}
