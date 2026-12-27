using Gde.World;
using Godot;

namespace Gde.Game.Nature;

/// <summary>
/// The baked ground of the tiles round the player (<see cref="GroundCover"/>) as one wrapping texture that ground.gdshader
/// reads by world position: no extra draw call, texture or vertex data per tile. Only drawing, so every player has an own one.
/// </summary>
public sealed class GroundCoverWindow
{
    public const string Texture = "gde_ground_cover", Block = "gde_ground_block";

    private readonly string _directory;
    private readonly Dictionary<(int, int), string> _keys;
    private readonly byte[] _cells = GroundCover.EmptyWindow();
    private readonly ImageTexture _texture;
    private readonly HashSet<(int, int)> _placed = [];
    private (int I, int J)? _corner;

    public GroundCoverWindow(string data, BakedManifest manifest)
    {
        _directory = Path.Combine(data, "ground");
        _keys = manifest.Tiles.ToDictionary(t => (t.I, t.J), t => t.Key);
        _texture = ImageTexture.CreateFromImage(Picture());
        RenderingServer.GlobalShaderParameterSet(Texture, _texture);
    }

    private Image Picture() => Image.CreateFromData(GroundCover.Window, GroundCover.Window, false, Image.Format.Rgba8, _cells);

    /// <summary>Keeps the block of tiles round the point in the window.</summary>
    public void Update(double x, double y)
    {
        const int side = GroundCover.WindowTiles;
        double u = (x - 330) / 1000, v = (y - 75) / 1000;
        // the block moves only when the point is well past the middle tiles, so walking a border does not reload
        if (_corner is { } at && Math.Abs(u - at.I - side / 2) < 0.7 && Math.Abs(v - at.J - side / 2) < 0.7) return;
        var corner = ((int)Math.Floor(u + 0.5) - side / 2, (int)Math.Floor(v + 0.5) - side / 2);
        if (corner == _corner) return;
        _corner = corner;
        var (i0, j0) = corner;
        bool Inside((int I, int J) t) => t.I >= i0 && t.I < i0 + side && t.J >= j0 && t.J < j0 + side;
        foreach (var tile in _placed.Where(t => !Inside(t)).ToList())
        {
            GroundCover.Place(_cells, tile.Item1, tile.Item2, null);
            _placed.Remove(tile);
        }
        for (var i = i0; i < i0 + side; i++)
        for (var j = j0; j < j0 + side; j++)
        {
            if (_placed.Contains((i, j)) || !_keys.TryGetValue((i, j), out var key)) continue;
            if (GroundCover.Read(Path.Combine(_directory, key + ".bin")) is not { } cover) continue;
            GroundCover.Place(_cells, i, j, cover);
            _placed.Add((i, j));
        }
        _texture.Update(Picture());
        // the south-west corner of the block in world metres, its side, and whether anything is in it
        RenderingServer.GlobalShaderParameterSet(Block,
            new Vector4(330 + 1000 * i0, 75 + 1000 * j0, 1000 * side, _placed.Count > 0 ? 1 : 0));
    }
}
