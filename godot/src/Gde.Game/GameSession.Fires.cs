using Gde.Breakables;
using Gde.Core;
using Gde.Countryside;
using Gde.Gathering;
using Gde.World;

namespace Gde.Game;

/// <summary>A fire basket at its place in the world.</summary>
public sealed record FireSpot(long Key, double X, double Y, double Z, FireSpotKind Kind);

public sealed partial class GameSession
{
    private FireSpots? _fires;

    /// <summary>The fire baskets near the players; the same for everyone, and solid to walk and drive into.</summary>
    public FireSpots Fires => _fires ??= new FireSpots(this);

    /// <summary>Finds the fire baskets as players come near: terraces from the tiles, farms from the countryside map.</summary>
    public sealed class FireSpots(GameSession session)
    {
        private const double TileSize = 1000, OriginX = 330, OriginY = 75, ResolveReach = 250;

        private sealed class Tile
        {
            public readonly List<(Point At, long Key, FireSpotKind Kind)> Open = [];
            public bool Terraces, Farms;
            public Task<List<Point>>? Farming;
        }

        private readonly Dictionary<(int, int), Tile> _tiles = [];
        private readonly Dictionary<long, FireSpot> _spots = [];
        private readonly List<Prop> _near = [];

        public void Around(double x, double y)
        {
            if (session.World.Terrain is null) return;
            // the tables of the terraces come from the tiles; a guest runs no simulation that would read them
            session.Breakables.Field.Want(x, y);
            session.Breakables.Field.Collect();
            var i0 = (int)Math.Floor((x - ResolveReach - OriginX) / TileSize);
            var i1 = (int)Math.Floor((x + ResolveReach - OriginX) / TileSize);
            var j0 = (int)Math.Floor((y - ResolveReach - OriginY) / TileSize);
            var j1 = (int)Math.Floor((y + ResolveReach - OriginY) / TileSize);
            for (var i = i0; i <= i1; i++)
            for (var j = j0; j <= j1; j++)
                Resolve(Plan(i, j), x, y);
        }

        private Tile Plan(int i, int j)
        {
            if (!_tiles.TryGetValue((i, j), out var tile)) _tiles[(i, j)] = tile = new Tile();
            if (!tile.Terraces && session.Breakables.Field.Furniture((i, j)) is { } furniture)
            {
                tile.Terraces = true;
                Add(tile, FirePlan.Terraces(furniture), FireSpotKind.Terrace);
            }
            // off the game thread: reading a tile and searching its buildings takes up to a tenth of a second
            if (!tile.Farms && session.CountrysideMap is { } map)
            {
                tile.Farming ??= FindFarms(map, i, j);
                if (tile.Farming.IsCompleted)
                {
                    tile.Farms = true;
                    if (tile.Farming.IsCompletedSuccessfully) Add(tile, tile.Farming.Result, FireSpotKind.Farm);
                    tile.Farming = null;
                }
            }
            return tile;
        }

        private static Task<List<Point>> FindFarms(ICountrysideMap map, int i, int j) =>
            Task.Run(() => map.Read(i, j) is { } country ? FirePlan.Farms(country.Buildings) : []);

        private static void Add(Tile tile, List<Point> anchors, FireSpotKind kind)
        {
            foreach (var at in anchors)
            {
                var key = FirePlan.KeyOf(at.X, at.Y);
                if (FirePlan.Has(key, kind)) tile.Open.Add((at, key, kind));
            }
        }

        // an anchor becomes a basket once the walls and roads round it are known
        private void Resolve(Tile tile, double x, double y)
        {
            for (var n = tile.Open.Count - 1; n >= 0; n--)
            {
                var (at, key, kind) = tile.Open[n];
                if (Math.Abs(at.X - x) > ResolveReach || Math.Abs(at.Y - y) > ResolveReach) continue;
                // only with everything round it read: then every computer finds the same place, however late it joined
                if (!session.World.Terrain!.Ready(at.X, at.Y) || !session.Breakables.Field.Loaded(at.X, at.Y, 30)) continue;
                tile.Open.RemoveAt(n);
                foreach (var spot in FirePlan.Tries(at, key, kind))
                {
                    if (!Room(spot)) continue;
                    var made = new FireSpot(key, spot.X, spot.Y, session.World.Terrain!.GroundHeight(spot.X, spot.Y), kind);
                    _spots[key] = made;
                    session.Breakables.Field.Add(PropField.Made(InstanceKind.Kiosk, PropTable.FireBasket, made.X, made.Y, made.Z, 0));
                    break;
                }
            }
        }

        // room for the basket and the people round it: no wall, water or carriageway, nothing standing there
        private bool Room(Point spot)
        {
            var terrain = session.World.Terrain!;
            for (var k = -1; k < 8; k++)
            {
                double x = spot.X, y = spot.Y;
                if (k >= 0) (x, y) = (x + Math.Cos(k * Math.PI / 4) * 2.3, y + Math.Sin(k * Math.PI / 4) * 2.3);
                if (terrain.InBuilding(x, y) || terrain.IsWater(x, y) || terrain.KindAt(x, y) == Gde.Terrain.GroundKind.Asphalt) return false;
            }
            _near.Clear();
            session.Breakables.Field.BakedNear(spot.X, spot.Y, 2.2, _near);
            foreach (var p in _near)
                if ((p.X - spot.X) * (p.X - spot.X) + (p.Y - spot.Y) * (p.Y - spot.Y) < 2.2 * 2.2) return false;
            return true;
        }

        public void Near(double x, double y, double reach, List<FireSpot> into)
        {
            into.Clear();
            foreach (var spot in _spots.Values)
                if ((spot.X - x) * (spot.X - x) + (spot.Y - y) * (spot.Y - y) < reach * reach) into.Add(spot);
        }
    }

    /// <summary>Puts the baskets near every player among the solid things, so that nobody drives through one.</summary>
    private sealed class FireProps(GameSession session) : ISystem
    {
        public string Key => "fire.props";

        private const int CheckTicks = 60;

        public void Tick(SimContext context)
        {
            if (context.Tick % CheckTicks != 0) return;
            var players = context.Players;
            for (var i = 0; i < players.Count; i++)
                if (players[i].Connected) session.Fires.Around(players[i].Position.X, players[i].Position.Y);
        }
    }
}
