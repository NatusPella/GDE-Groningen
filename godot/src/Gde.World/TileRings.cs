namespace Gde.World;

/// <summary>
/// How far round the player the baked tiles are held, in metres. A computer has one set whatever its graphics level.
/// A phone cannot hold that (memory, and the wait at the start): its rings follow the graphics level (issue 2010),
/// from <c>0</c> (Laag, what a phone starts on) to Ultra, which is the set of a computer.
/// </summary>
/// <param name="Load">Near tiles (in full, with walls and street furniture) within this reach.</param>
/// <param name="Unload">And kept until this far.</param>
/// <param name="Detail">A near tile this close also holds its full facades and small parts.</param>
/// <param name="DetailUnload">And keeps them until this far.</param>
/// <param name="Facades">The full facades are drawn to here, the plain ones from here on.</param>
/// <param name="Parts">The small parts of the street are drawn to here.</param>
/// <param name="Trim">The small parts on buildings are drawn to here.</param>
/// <param name="Trees">Trees are drawn in full to here, with a few faces from here on.</param>
/// <param name="Props">Factor on how far street furniture and the plain trees are drawn.</param>
public readonly record struct TileRings(double Load, double Unload, double Detail, double DetailUnload, float Facades, float Parts, float Trim,
    float Trees, float Props)
{
    public static readonly TileRings Desktop = new(1600, 1900, 750, 1000, 450, 500, 300, 260, 1);

    public static TileRings Of(bool phone, int level) => !phone ? Desktop : level switch
    {
        <= 0 => new(600, 850, 300, 450, 220, 250, 150, 110, 0.65f),
        1 => new(900, 1150, 450, 650, 300, 350, 200, 160, 0.8f),
        2 => new(1200, 1500, 600, 800, 380, 420, 250, 200, 0.9f),
        _ => Desktop,
    };
}
