using Godot;

namespace Gde.Game.Map;

/// <summary>A piece of a street with a name, relative to the tile origin.</summary>
public readonly record struct StreetPiece(string Name, Vector2 A, Vector2 B);

public sealed partial class MapData
{
    private const double StreetReach = 30;

    public sealed partial class Tile
    {
        internal List<StreetPiece> Streets { get; } = [];
        /// <summary>Per street of this tile the longest piece: where its name is written on the map.</summary>
        public StreetPiece[] Labels { get; private set; } = [];

        private void NameStreets()
        {
            var longest = new Dictionary<string, StreetPiece>();
            foreach (var piece in Streets)
                if (!longest.TryGetValue(piece.Name, out var other) || piece.A.DistanceSquaredTo(piece.B) > other.A.DistanceSquaredTo(other.B))
                    longest[piece.Name] = piece;
            Labels = [.. longest.Values];
            Streets.TrimExcess();
        }
    }

    private static void Street(Tile tile, string name, Vector2[] line)
    {
        if (name.Length == 0) return;
        for (var i = 0; i + 1 < line.Length; i++) tile.Streets.Add(new StreetPiece(name, line[i], line[i + 1]));
    }

    /// <summary>The name of the street under a point, or "". City tiles only; no allocations.</summary>
    public string StreetAt(double x, double y)
    {
        var name = "";
        var best = StreetReach * StreetReach;
        foreach (var tile in Tiles)
        {
            if (x < tile.X - StreetReach || x > tile.X + 1000 + StreetReach || y < tile.Y - StreetReach || y > tile.Y + 1000 + StreetReach) continue;
            var at = new Vector2((float)(x - tile.X), (float)(y - tile.Y));
            foreach (var piece in tile.Streets)
            {
                var far = at.DistanceSquaredTo(Geometry2D.GetClosestPointToSegment(at, piece.A, piece.B));
                if (far < best) (name, best) = (piece.Name, far);
            }
        }
        return name;
    }
}
