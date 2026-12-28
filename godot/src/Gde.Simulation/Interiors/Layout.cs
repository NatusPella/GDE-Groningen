namespace Gde.Interiors;

/// <summary>Which way an item's front looks: to the door, to the back wall, east (+u) or west.</summary>
public enum Face { Door, Back, East, West }

public sealed record Item(string Type, double U, double V, double W, double D, double H, double Y0, Face Face, bool Solid, bool Essential)
{
    /// <summary>The baked furniture shape, 0 for a room the port planned itself.</summary>
    public ulong Shape { get; init; }

    public Rect Rect => Face is Face.Door or Face.Back
        ? new Rect(U - W / 2, U + W / 2, V - D / 2, V + D / 2)
        : new Rect(U - D / 2, U + D / 2, V - W / 2, V + W / 2);
}

public sealed record Room(string Id, Rect Area);

public sealed record Person(string Role, double U, double V, Face Face, bool Staff);

public sealed record UseSpot(string Id, double U, double V, double Reach)
{
    /// <summary>The number and the family name of a front door on the gallery of a flat.</summary>
    public int Number { get; init; }
    public string Name { get; init; } = "";
}

public sealed class Layout
{
    public const double Cell = 0.25, Radius = 0.3, PartitionT = 0.12, DoorDepth = 1.6, DoorW = 1.2;

    public required Rect Hall { get; init; }
    public required double Height { get; init; }
    public required Palette Palette { get; init; }
    /// <summary>Set for a baked room.</summary>
    public LevelLook? Look { get; init; }
    /// <summary>Per wall of <see cref="Walls"/>, for a baked room.</summary>
    public List<double> WallHeights { get; } = [];
    public List<Item> Items { get; } = [];
    public List<Rect> Walls { get; } = [];
    public List<Room> Rooms { get; } = [];
    public List<Person> People { get; } = [];
    public List<UseSpot> Use { get; } = [];
    public List<(double U, double V)> Lamps { get; } = [];

    /// <summary>A circle of the player's size fits here: inside the hall (or the doorway) and clear of walls and solid items.</summary>
    public bool Free(double u, double v)
    {
        var doorway = v < Hall.V0 + Radius && Math.Abs(u) <= DoorW / 2 - Radius * 0.5;
        if (!doorway && !InHall(u, v)) return false;
        foreach (var w in Walls)
            if (w.Distance(u, v) < Radius - 1e-9) return false;
        foreach (var it in Items)
            if (it.Solid && it.Rect.Distance(u, v) < Radius - 1e-9) return false;
        return true;
    }

    public bool InHall(double u, double v) =>
        u >= Hall.U0 + Radius - 1e-6 && u <= Hall.U1 - Radius + 1e-6 && v >= Hall.V0 + Radius - 1e-6 && v <= Hall.V1 - Radius + 1e-6;

    /// <summary>No partition wall between the two points.</summary>
    public bool Sees(double au, double av, double bu, double bv)
    {
        var steps = (int)(Math.Sqrt((bu - au) * (bu - au) + (bv - av) * (bv - av)) / 0.1) + 1;
        for (var i = 0; i <= steps; i++)
        {
            double t = (double)i / steps, u = au + (bu - au) * t, v = av + (bv - av) * t;
            foreach (var w in Walls)
                if (u >= w.U0 && u <= w.U1 && v >= w.V0 && v <= w.V1) return false;
        }
        return true;
    }

    public WalkGrid Grid((double U, double V)? from = null) => new(this, from);
}

/// <summary>Walkable cells of a hall and what is reachable on foot from the door.</summary>
public sealed class WalkGrid
{
    public readonly int Nu, Nv;
    public readonly bool[] Free, Reached;
    private readonly Rect _hall;

    public WalkGrid(Layout layout, (double U, double V)? from = null)
    {
        _hall = layout.Hall;
        Nu = (int)Math.Ceiling(_hall.Width / Layout.Cell);
        Nv = (int)Math.Ceiling(_hall.Depth / Layout.Cell);
        Free = new bool[Nu * Nv];
        Reached = new bool[Nu * Nv];
        // the hall itself first, then each wall and solid item stamps out the cells around it
        for (var k = 0; k < Nv; k++)
        for (var i = 0; i < Nu; i++)
            Free[k * Nu + i] = layout.InHall(U(i), V(k));
        foreach (var wall in layout.Walls) Block(wall);
        foreach (var item in layout.Items)
            if (item.Solid) Block(item.Rect);
        var middle = Math.Clamp((int)Math.Floor(-_hall.U0 / Layout.Cell), 0, Nu - 1);
        var open = new Stack<int>();
        // an apartment is entered from the gallery, not from the street: the nearest free cell to that spot
        if (from is { } at)
        {
            var nearest = -1;
            var best = double.MaxValue;
            for (var c = 0; c < Free.Length; c++)
                if (Free[c] && (U(c % Nu) - at.U) * (U(c % Nu) - at.U) + (V(c / Nu) - at.V) * (V(c / Nu) - at.V) is var d && d < best) (nearest, best) = (c, d);
            if (nearest >= 0) Visit(nearest, open);
        }
        for (var k = 0; k < Math.Min(Nv, 4) && open.Count == 0; k++)
            foreach (var i in (ReadOnlySpan<int>)[middle, middle - 1, middle + 1])
                if (i >= 0 && i < Nu && Free[k * Nu + i] && open.Count == 0) Visit(k * Nu + i, open);
        while (open.TryPop(out var c))
        {
            int i = c % Nu, k = c / Nu;
            if (i + 1 < Nu) Visit(c + 1, open);
            if (i > 0) Visit(c - 1, open);
            if (k + 1 < Nv) Visit(c + Nu, open);
            if (k > 0) Visit(c - Nu, open);
        }
    }

    private void Visit(int cell, Stack<int> open)
    {
        if (!Free[cell] || Reached[cell]) return;
        Reached[cell] = true;
        open.Push(cell);
    }

    private void Block(Rect r)
    {
        var (i0, i1) = Span(r.U0 - Layout.Radius, r.U1 + Layout.Radius, _hall.U0, Nu);
        var (k0, k1) = Span(r.V0 - Layout.Radius, r.V1 + Layout.Radius, _hall.V0, Nv);
        for (var k = k0; k <= k1; k++)
        for (var i = i0; i <= i1; i++)
            if (r.Distance(U(i), V(k)) < Layout.Radius - 1e-9) Free[k * Nu + i] = false;
    }

    private static (int From, int To) Span(double from, double to, double origin, int count) =>
        (Math.Max(0, (int)((from - origin) / Layout.Cell) - 1), Math.Min(count - 1, (int)((to - origin) / Layout.Cell) + 1));

    public double U(int i) => _hall.U0 + (i + 0.5) * Layout.Cell;
    public double V(int k) => _hall.V0 + (k + 0.5) * Layout.Cell;

    public bool ReachableNear(double u, double v, double r)
    {
        var (i0, i1) = Span(u - r, u + r, _hall.U0, Nu);
        var (k0, k1) = Span(v - r, v + r, _hall.V0, Nv);
        for (var k = k0; k <= k1; k++)
        for (var i = i0; i <= i1; i++)
            if (Reached[k * Nu + i] && (U(i) - u) * (U(i) - u) + (V(k) - v) * (V(k) - v) <= r * r) return true;
        return false;
    }

    /// <summary>Spots on reachable floor, at least 1.2 m apart and away from the door.</summary>
    public List<(double U, double V)> Spots(int count, Gde.Core.DeterministicRandom random)
    {
        var cells = new List<(double U, double V)>();
        for (var k = 0; k < Nv; k++)
        for (var i = 0; i < Nu; i++)
            if (Reached[k * Nu + i] && V(k) >= _hall.V0 + Layout.DoorDepth) cells.Add((U(i), V(k)));
        var found = new List<(double U, double V)>();
        for (var tries = 0; found.Count < count && cells.Count > 0 && tries < 200; tries++)
        {
            var c = cells[random.Below(cells.Count)];
            var gap = tries < 100 ? 1.2 : 0.4;
            if (found.All(f => Math.Sqrt((f.U - c.U) * (f.U - c.U) + (f.V - c.V) * (f.V - c.V)) >= gap)) found.Add(c);
        }
        return found;
    }
}
