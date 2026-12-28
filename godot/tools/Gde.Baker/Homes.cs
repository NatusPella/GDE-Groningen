using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The own look of the buildings around the two homes of Tammo and Tessa (game/js/thuis3d.js): the orange brick towers
/// with cemented bands and a crown in Paddepoel, the gallery flats a few streets north, the shop of Bakkie Prut across
/// the service road, and Bouma's red terraces in the Korenbloemstraat.
/// </summary>
internal sealed partial class TileBaker
{
    private enum HomeKind { Tower, Gallery, Station, Terrace }

    private const double TowerX = -1289, TowerY = -1083, AtlasX = -1296.56, AtlasY = -1041.67, ShopX = -1347.69, ShopY = -1042.86;
    private const double GalleryX = -1486.21, GalleryY = -1369.81, TerraceReach = 21;
    private const int Cement = 0xe8d9b8, HomeConcrete = 0xdcd8ce, StationGreen = 0x0f7a3a, StationLime = 0x9cc53a;
    private readonly List<(Vector2 A, Vector2 B)> _terraceStreet = [];

    private HomeKind? HomeAt(Vector2 centre, double wx, double wy, string type, string name)
    {
        bool Near(double x, double y, double reach) => (wx - x) * (wx - x) + (wy - y) * (wy - y) < reach * reach;
        if (Near(TowerX, TowerY, 14) || name == "Atlas" && Near(AtlasX, AtlasY, 40)) return HomeKind.Tower;
        if (name is "Polluxflat" or "Castorflat" or "Morgensterflat" && Near(GalleryX, GalleryY, 200)) return HomeKind.Gallery;
        if (Near(ShopX, ShopY, 9)) return HomeKind.Station;
        if (type != "house") return null;
        foreach (var (a, b) in _terraceStreet)
        {
            var along = b - a;
            var t = Math.Clamp(Vector2.Dot(centre - a, along) / MathF.Max(0.001f, along.LengthSquared()), 0, 1);
            if (Vector2.Distance(centre, a + along * t) <= TerraceReach) return HomeKind.Terrace;
        }
        return null;
    }

    private static BuildingProfile HomeColours(BuildingProfile p, HomeKind kind) => kind switch
    {
        HomeKind.Tower => p with { Wall = 0xd39b55, Frame = 0x3e3832, Roof = 0x77736c },
        HomeKind.Gallery => p with { Wall = 0xb59a72, Frame = 0xeeece6, Roof = 0x5d5f62 },
        HomeKind.Station => p with { Wall = 0xf1f2ee, Frame = 0x22262a, Roof = 0x6c6e6c },
        _ => p with { Wall = 0xa84c34, Frame = 0xefeae0, Roof = 0xa04a30 },
    };

    // the bands and crowns over the plain walls, a little proud of them
    private static void HomeTrim(House h, HomeKind kind)
    {
        void Band(Edge e, float low, float high, float out_, int colour, bool far)
        {
            var (a, b) = (e.At(0, out_), e.At(e.Length, out_));
            var paint = Paint3(colour);
            Geometry.Wall(h.Near, a, b, h.Ground + low, h.Ground + low, h.Ground + high, h.Ground + high, e.N, paint);
            if (far && h.Far is not null) Geometry.Wall(h.Far, a, b, h.Ground + low, h.Ground + low, h.Ground + high, h.Ground + high, e.N, paint);
        }
        foreach (var e in h.Open)
        {
            if (e.Length < 1.6f) continue;
            switch (kind)
            {
                case HomeKind.Tower:
                    Band(e, 0, 0.45f, 0.06f, 0x8c6a48, false);
                    Band(e, Storey - 0.25f, Storey + 0.05f, 0.14f, Cement, false);
                    Band(e, h.Depth - 2 * Storey - 0.3f, h.Depth - 2 * Storey + 0.15f, 0.22f, Cement, true);
                    Band(e, h.Depth, h.Depth + 1, 0.05f, Cement, true);
                    // the open piers of the crown, taller on the corners
                    var piers = Math.Max(1, (int)MathF.Round(e.Length / 2.9f));
                    for (var i = 0; i <= piers; i++)
                    {
                        var corner = i == 0 || i == piers;
                        var at = e.At(Math.Clamp(i * e.Length / piers, 0.4f, e.Length - 0.4f), -0.4f);
                        var half = corner ? 0.55f : 0.25f;
                        var top = h.Ground + h.Depth + (corner ? 3.6f : 2.4f);
                        var yaw = MathF.Atan2(e.T.Y, e.T.X);
                        Geometry.Box(h.Near, at, h.Ground + h.Depth, top, half, half, yaw, Paint3(Cement));
                        if (h.Far is not null && corner) Geometry.Box(h.Far, at, h.Ground + h.Depth, top, half, half, yaw, Paint3(Cement));
                    }
                    break;
                case HomeKind.Gallery:
                    for (var y = Storey; y < h.Depth; y += Storey) Band(e, y - 0.2f, y, 0.25f, HomeConcrete, false);
                    Band(e, h.Depth - 0.45f, h.Depth + 0.03f, 0.27f, HomeConcrete, true);
                    break;
                case HomeKind.Station:
                    Band(e, h.Depth - 0.95f, h.Depth - 0.85f, 0.14f, StationLime, false);
                    Band(e, h.Depth - 0.85f, h.Depth, 0.13f, StationGreen, true);
                    break;
                default:
                    Band(e, 0, 0.55f, 0.05f, 0x4f2d24, false);
                    Band(e, 2.55f, 2.83f, 0.05f, 0xc9a06a, false);
                    Band(e, MathF.Min(h.Depth, 5.5f) - 0.3f, MathF.Min(h.Depth, 5.5f), 0.3f, 0xefeae0, false);
                    break;
            }
        }
    }
}
