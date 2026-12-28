namespace Gde.Baker.Interiors;

/// <summary>A point of a footprint in the frame of the world.</summary>
internal readonly record struct Pt(double X, double Y);

/// <summary>What the planner reads of a building row (the tile section BUILDINGS). Pts closes itself, as in the data.</summary>
internal sealed record Building
{
    public required IReadOnlyList<Pt> Pts { get; init; }
    public string? Type { get; init; }
    public string? Name { get; init; }
    public string? Landmark { get; init; }
    public string? ShopFrontType { get; init; }
    public double H { get; init; }
    public double Hm { get; init; }
    public double Lv { get; init; }
    public double Year { get; init; }
    public double Vo { get; init; }
    public string? Bk { get; init; }
    public bool Mon { get; init; }
    public long Gid { get; init; }
    public Pt? Sd { get; init; }
    public string? Hsrc { get; init; }
    public bool HasHm { get; init; }
    /// <summary>The BAG use as a bit mask, null without BAG.</summary>
    public int? Ug { get; init; }
    public double Lift { get; init; }
    public bool Her { get; init; }
    public bool HasTint { get; init; }
    /// <summary>The row brings rooms of its own (a hand-made interior): no planned one.</summary>
    public bool HandMade { get; init; }
}

/// <summary>An edge of a ring with its outward normal.</summary>
internal readonly record struct Edge(double Ax, double Ay, double Tx, double Ty, double Nx, double Ny, double Len);

/// <summary>A window on the facade: c along the edge, w wide, from y0 to y1.</summary>
internal readonly record struct FacadeWindow(double C, double W, double Y0, double Y1);

/// <summary>b.entrance: the front door as the facade builder (or synthEntrance) puts it.</summary>
internal sealed record Entrance
{
    public required Edge Edge { get; init; }
    public required double C { get; init; }
    public required double W { get; init; }
    public required double H { get; init; }
    public bool Shop { get; init; }
    public double FloorH { get; init; }
    public int Floors { get; init; }
    public double Depth { get; init; }
    public string? Archetype { get; init; }
    public int DoorColor { get; init; }
    public int FrameColor { get; init; }
    public IReadOnlyList<FacadeWindow> Windows { get; init; } = [];
    public bool Synth { get; init; }
    public PaneKey? Look { get; init; }
}

/// <summary>The frame of a door: u along the facade, v into the building (interiorframe.js).</summary>
internal readonly record struct Frame(double Ox, double Oy, double Tx, double Ty, double Nx, double Ny)
{
    public static Frame Of(Edge e, double c) => new(e.Ax + e.Tx * c, e.Ay + e.Ty * c, e.Tx, e.Ty, e.Nx, e.Ny);
    public Pt ToWorld(double u, double v) => new(Ox + Tx * u - Nx * v, Oy + Ty * u - Ny * v);
    public (double U, double V) ToLocal(double x, double y) => ((x - Ox) * Tx + (y - Oy) * Ty, -((x - Ox) * Nx + (y - Oy) * Ny));
}

/// <summary>A rectangle in the door frame.</summary>
internal readonly record struct Box(double U0, double U1, double V0, double V1);
