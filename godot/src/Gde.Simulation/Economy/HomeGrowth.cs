namespace Gde.Economy;

/// <summary>How far home has grown; the farm is an extra home next to it, not a stage.</summary>
public enum HomeStage { Bare, DoneUp, Museum }

/// <summary>A thing of the story in the flat, in flat metres. OnWall things hang at Height; the others stand on the floor.</summary>
public readonly record struct GrowthPiece(string Kind, double X, double Z, double Height, bool OnWall);

/// <summary>
/// Home grows along with the story (#1372; game/js/homegrowth.js): bare, done up after M03, the key of the farm after A1
/// and a collection after F5. Pure rules on the story of one player: nothing to save and nothing over the net, a visitor
/// sees the stage of whoever lives there.
/// </summary>
public sealed record HomeGrowth(HomeStage Stage, IReadOnlyList<GrowthPiece> Pieces)
{
    /// <summary>The wall paint of a flat that was done up, or null for the plain one.</summary>
    public int? Paint => Stage == HomeStage.Bare ? null : 0xe9d8b8;

    /// <summary>The moving boxes go once the flat is done up.</summary>
    public bool Unpacked => Stage != HomeStage.Bare;

    private static readonly (string After, GrowthPiece Piece)[] All =
    [
        ("M03", new("cabinet", 0.3, 4.75, 0, false)),
        ("N3", new("photo", 2.2, 5.12, 1.35, true)),
        ("A1", new("photo", 3.55, 5.12, 1.35, true)),
        ("A1", new("key", 4.3, 5.12, 1.35, true)),
        ("F5", new("photo", 0.075, 2.2, 1.65, true)),
        ("F5", new("photo", 0.075, 2.9, 1.45, true)),
        ("F5", new("poster", 0.075, 3.6, 1.35, true)),
        ("F5", new("chair", 5.0, 2.7, 0, false)),
        ("F5", new("chair", 5.0, 3.3, 0, false)),
    ];

    /// <param name="reached">Whether this step, or a later one of the story, is done.</param>
    public static HomeGrowth Of(Func<string, bool> reached) => new(
        reached("F5") ? HomeStage.Museum : reached("M03") ? HomeStage.DoneUp : HomeStage.Bare,
        [.. All.Where(p => reached(p.After)).Select(p => p.Piece)]);

    /// <summary>The floor a standing piece takes, so that nobody walks through it; null for what hangs on a wall.</summary>
    public static FloorBox? Box(GrowthPiece piece) => piece.OnWall ? null
        : piece.Kind == "cabinet" ? new(piece.X - 0.22, piece.Z - 0.3, piece.X + 0.22, piece.Z + 0.3)
        : new(piece.X - 0.22, piece.Z - 0.22, piece.X + 0.22, piece.Z + 0.22);
}
