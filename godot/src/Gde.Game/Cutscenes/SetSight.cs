using Gde.Rooms;

namespace Gde.Cutscenes;

/// <summary>
/// The walls, pillars and furniture of the built rooms as something that can hide a face (#1659): the same meshes the
/// picture draws, in the metres of a film (F, S along the floor, H up). Glass is looked through.
/// </summary>
public sealed class SetSight
{
    private const double Cell = 1;
    // a face may touch what is behind it: a head against a wall is not hidden by it
    private const double From = 0.02, To = 0.93;

    private readonly List<(Point A, Point B, Point C)> _triangles = [];
    private readonly Dictionary<(int, int), List<int>> _cells = [];

    private SetSight(FlatVertex[][] parts, double offF, double offS)
    {
        foreach (var part in parts)
            for (var i = 0; i + 2 < part.Length; i += 3)
            {
                if (part[i].A < 200) continue;
                Point P(FlatVertex v) => new(v.X - offF, v.Z - offS, v.Y);
                var (a, b, c) = (P(part[i]), P(part[i + 1]), P(part[i + 2]));
                // the floor hides nothing
                if (Math.Max(a.H, Math.Max(b.H, c.H)) < 0.1) continue;
                var index = _triangles.Count;
                _triangles.Add((a, b, c));
                for (var f = At(Math.Min(a.F, Math.Min(b.F, c.F))); f <= At(Math.Max(a.F, Math.Max(b.F, c.F))); f++)
                    for (var s = At(Math.Min(a.S, Math.Min(b.S, c.S))); s <= At(Math.Max(a.S, Math.Max(b.S, c.S))); s++)
                    {
                        if (!_cells.TryGetValue((f, s), out var cell)) _cells[(f, s)] = cell = [];
                        cell.Add(index);
                    }
            }
    }

    private static int At(double metres) => (int)Math.Floor(metres / Cell);

    /// <summary>The rooms by the name the films use, from the data directory of the game (BakedSet draws the same).</summary>
    public static IReadOnlyDictionary<string, SetSight> Load(string data)
    {
        var sets = new Dictionary<string, SetSight>();
        var rooms = Path.Combine(data, "cutscenes", "sets.bin.gz");
        if (File.Exists(rooms))
            foreach (var (name, vertices) in FlatModel.Load(rooms)) sets[name] = new SetSight([vertices], 0, 0);
        var flat = Path.Combine(data, "home", "flat.bin.gz");
        // the films of the flat stand at this spot of it (BakedSet); its walls drop when they are in the way
        if (File.Exists(flat)) sets["flat"] = new SetSight([.. FlatModel.Load(flat).Values], 3.4, 2.8);
        return sets;
    }

    /// <summary>Does something of the room stand between the camera and this point?</summary>
    public bool Hides(Point eye, Point face)
    {
        for (var f = At(Math.Min(eye.F, face.F)); f <= At(Math.Max(eye.F, face.F)); f++)
            for (var s = At(Math.Min(eye.S, face.S)); s <= At(Math.Max(eye.S, face.S)); s++)
                if (_cells.TryGetValue((f, s), out var cell))
                    foreach (var i in cell)
                        if (Cuts(eye, face, _triangles[i])) return true;
        return false;
    }

    // Moller and Trumbore
    private static bool Cuts(Point eye, Point face, (Point A, Point B, Point C) t)
    {
        double df = face.F - eye.F, ds = face.S - eye.S, dh = face.H - eye.H;
        double uf = t.B.F - t.A.F, us = t.B.S - t.A.S, uh = t.B.H - t.A.H;
        double vf = t.C.F - t.A.F, vs = t.C.S - t.A.S, vh = t.C.H - t.A.H;
        double pf = ds * vh - dh * vs, ps = dh * vf - df * vh, ph = df * vs - ds * vf;
        var det = uf * pf + us * ps + uh * ph;
        if (Math.Abs(det) < 1e-9) return false;
        double wf = eye.F - t.A.F, ws = eye.S - t.A.S, wh = eye.H - t.A.H;
        var u = (wf * pf + ws * ps + wh * ph) / det;
        if (u < 0 || u > 1) return false;
        double qf = ws * uh - wh * us, qs = wh * uf - wf * uh, qh = wf * us - ws * uf;
        var v = (df * qf + ds * qs + dh * qh) / det;
        if (v < 0 || u + v > 1) return false;
        var along = (vf * qf + vs * qs + vh * qh) / det;
        return along > From && along < To;
    }
}
