using Gde.Core;
using Gde.Interiors;

namespace Gde.Game.Interiors;

/// <summary>
/// The staff and visitors of one floor (interiorwander.js): visitors browse, cross the hall and sit down at a chair,
/// staff move along their counter and talk now and then. Pure and seeded; presentation only, nobody is solid.
/// </summary>
public sealed class InteriorWalkers
{
    public const double Speed = 1.1, Sidestep = 0.7;

    public sealed class Walker
    {
        public required Person Person { get; init; }
        public double U, V, Du, Dv, Wait, Moving;
        public bool Sitting, Talking;
        internal Queue<(double U, double V)> Path = new();
    }

    private static readonly HashSet<string> Browsers = ["klant", "gast", "reiziger", "bezoeker", "lezer", "museumbezoeker", "filmbezoeker", "leerling", "hotelgast"];

    private readonly WalkGrid _grid;
    private readonly Layout _layout;
    private readonly DeterministicRandom _random;

    public IReadOnlyList<Walker> All { get; }

    /// <param name="crowd">How busy it is, see <see cref="Crowd"/>; 1 is everybody.</param>
    public InteriorWalkers(Layout layout, ulong seed, double crowd = 1)
    {
        (_layout, _random, _grid) = (layout, new DeterministicRandom(seed ^ 0x2545f4914f6cdd1d), layout.Grid());
        All = [.. layout.People.Where((p, i) => Crowd.Present(p, seed, i, crowd)).Select(p =>
        {
            var (du, dv) = p.Face switch { Face.Door => (0.0, -1.0), Face.Back => (0.0, 1.0), Face.East => (1.0, 0.0), _ => (-1.0, 0.0) };
            var chair = p.Staff ? null : layout.Items.FirstOrDefault(i => i.Type == "chair" && Math.Abs(i.U - p.U) < 0.7 && Math.Abs(i.V - p.V) < 0.7);
            return new Walker { Person = p, U = chair?.U ?? p.U, V = chair?.V ?? p.V, Du = du, Dv = dv, Sitting = chair is not null, Wait = 1 + _random.NextDouble() * 5 };
        })];
    }

    public void Step(double seconds)
    {
        foreach (var w in All)
        {
            w.Moving = 0;
            if (w.Sitting) continue;
            if (w.Wait > 0)
            {
                w.Wait -= seconds;
                continue;
            }
            w.Talking = false;
            if (w.Path.Count == 0)
            {
                if (w.Person.Staff) Shuffle(w);
                else if (Browsers.Contains(w.Person.Role)) Roam(w);
                else (w.Talking, w.Wait) = (_random.Below(3) == 0, 3 + _random.NextDouble() * 6);
                if (w.Path.Count == 0 && w.Wait <= 0) w.Wait = 2 + _random.NextDouble() * 3;
                continue;
            }
            var left = Speed * seconds;
            while (left > 1e-9 && w.Path.TryPeek(out var next))
            {
                double du = next.U - w.U, dv = next.V - w.V, length = Math.Sqrt(du * du + dv * dv);
                if (length < 1e-6)
                {
                    w.Path.Dequeue();
                    continue;
                }
                var step = Math.Min(left, length);
                (w.Du, w.Dv) = (du / length, dv / length);
                (w.U, w.V, w.Moving, left) = (w.U + w.Du * step, w.V + w.Dv * step, Speed, left - step);
                if (step >= length - 1e-9) w.Path.Dequeue();
            }
            if (w.Path.Count > 0) continue;
            w.Wait = 2 + _random.NextDouble() * 6;
            if (!w.Person.Staff) continue;
            // back at the till: face the customers again
            (w.Du, w.Dv) = w.Person.Face switch { Face.Door => (0.0, -1.0), Face.Back => (0.0, 1.0), Face.East => (1.0, 0.0), _ => (-1.0, 0.0) };
            w.Talking = _random.Below(3) == 0;
        }
    }

    // staff step aside along the counter and back
    private void Shuffle(Walker w)
    {
        var across = w.Person.Face is Face.Door or Face.Back;
        var offset = (_random.NextDouble() * 2 - 1) * Sidestep;
        var (u, v) = (w.Person.U + (across ? offset : 0), w.Person.V + (across ? 0 : offset));
        var hall = _layout.Hall;
        if (u <= hall.U0 + 0.2 || u >= hall.U1 - 0.2 || v <= hall.V0 + 0.2 || v >= hall.V1 - 0.2 || !_layout.Sees(w.U, w.V, u, v)) return;
        w.Path.Enqueue((u, v));
    }

    // a reachable spot 2 to 9 metres off, along the grid
    private void Roam(Walker w)
    {
        var from = Cell(w.U, w.V);
        if (from < 0) return;
        for (var tries = 0; tries < 8; tries++)
        {
            double angle = _random.NextDouble() * Math.Tau, distance = 2 + _random.NextDouble() * 7;
            var goal = Cell(w.U + Math.Cos(angle) * distance, w.V + Math.Sin(angle) * distance);
            if (goal < 0 || goal == from || !_grid.Reached[goal] || Path(from, goal) is not { } path) continue;
            w.Path = path;
            return;
        }
    }

    private int Cell(double u, double v)
    {
        var i = (int)Math.Floor((u - _layout.Hall.U0) / Layout.Cell);
        var k = (int)Math.Floor((v - _layout.Hall.V0) / Layout.Cell);
        return i < 0 || k < 0 || i >= _grid.Nu || k >= _grid.Nv ? -1 : k * _grid.Nu + i;
    }

    // breadth first over the free cells, keeping the corners only
    private Queue<(double U, double V)>? Path(int from, int to)
    {
        var came = new Dictionary<int, int> { [from] = from };
        var open = new Queue<int>([from]);
        Span<int> beside = stackalloc int[4];
        while (open.TryDequeue(out var c) && c != to)
        {
            int i = c % _grid.Nu, k = c / _grid.Nu;
            beside[0] = i + 1 < _grid.Nu ? c + 1 : -1;
            beside[1] = i > 0 ? c - 1 : -1;
            beside[2] = k + 1 < _grid.Nv ? c + _grid.Nu : -1;
            beside[3] = k > 0 ? c - _grid.Nu : -1;
            foreach (var n in beside)
                if (n >= 0 && _grid.Reached[n] && came.TryAdd(n, c)) open.Enqueue(n);
        }
        if (!came.ContainsKey(to)) return null;
        var cells = new List<int>();
        for (var c = to; c != from; c = came[c]) cells.Add(c);
        cells.Add(from);
        cells.Reverse();
        var path = new Queue<(double, double)>();
        for (var n = 1; n < cells.Count; n++)
            if (n == cells.Count - 1 || cells[n] - cells[n - 1] != cells[n + 1] - cells[n])
                path.Enqueue((_grid.U(cells[n] % _grid.Nu), _grid.V(cells[n] / _grid.Nu)));
        return path;
    }
}
