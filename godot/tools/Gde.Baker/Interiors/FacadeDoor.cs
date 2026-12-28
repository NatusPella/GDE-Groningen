namespace Gde.Baker.Interiors;

/// <summary>
/// b.entrance as the facade builder leaves it (game/js/models3d_buildings.js, buildBuildingMeshRaw and buildDetailGeometry, only what
/// decides the door and the windows). The interior bake of the JavaScript game runs the builder without a map and without the list of
/// five thousand, so no party walls, no street side and no typologies are taken into account here either.
/// </summary>
internal static class FacadeDoor
{
    private const double LevelHeight = 3.1, DoorMinH = 2.05, CityCentreR = 650;
    private const int FrameWhite = 0xece8de, FrameGreen = 0x2f4a3a, WallCream = 0xd6cab0;
    private const int UseWoon = 1, UseWinkel = 2, UseBijeenkomst = 64;
    private const long WiebelwerkGid = 20095387;
    private const int PaneHome = 0, PaneGround = 1;

    private static readonly int[] FamilyFrames = [FrameWhite, FrameWhite, FrameGreen, FrameWhite, WallCream];
    private static readonly int[] HistoricFrames = [0xf2efe6, 0x2f5a3a];
    private static readonly int[] DoorColors = [0x2f4a3a, 0x6b2a24, 0x1f2a3a, 0x4a3322, 0x232323, 0x3a5a6a];

    // heritagearea.js: the areas with a facade of their own (only Bourtange bans shop signs)
    private static readonly (double X, double Y, double Radius, bool NoShopSigns)[] Areas = [(42470, 22800, 235, true), (19305, -11609, 150, false), (-50, 257, 80, false)];

    // the weights in the order JavaScript walks integer keys: ascending
    private static readonly Dictionary<int, (int Color, double Weight)[]> Frames = new()
    {
        [0] = [(0xece8de, 1)],
        [1] = [(0x2f4a3a, 0.3), (0x6b2a24, 0.15), (0xd6cab0, 0.1), (0xece8de, 0.45)],
        [2] = [(0x1f2a3a, 0.1), (0x2f4a3a, 0.25), (0x6b2a24, 0.15), (0xece8de, 0.5)],
        [3] = [(0x1f2a3a, 0.15), (0x2f4a3a, 0.2), (0xece8de, 0.65)],
        [4] = [(0x232323, 0.15), (0x4a3322, 0.55), (0xece8de, 0.3)],
        [5] = [(0x232323, 0.15), (0x3a3c3e, 0.45), (0xece8de, 0.4)],
    };

    private static readonly Dictionary<int, (int Color, double Weight)[]> Doors = new()
    {
        [1] = [(0x1f2a3a, 0.2), (0x232323, 0.2), (0x2f4a3a, 0.35), (0x6b2a24, 0.25)],
        [2] = [(0x1f2a3a, 0.25), (0x2f4a3a, 0.3), (0x4a3322, 0.2), (0x6b2a24, 0.25)],
        [3] = [(0x1f2a3a, 0.25), (0x2f4a3a, 0.25), (0x3a5a6a, 0.3), (0x6b2a24, 0.2)],
        [4] = [(0x2f4a3a, 0.25), (0x4a3322, 0.55), (0x6b2a24, 0.2)],
        [5] = [(0x1f2a3a, 0.15), (0x232323, 0.25), (0x3a3c3e, 0.45), (0x3a5a6a, 0.15)],
    };

    private sealed record Style(double W, double Bay, double HRatio);

    private sealed class Wall
    {
        public double Ax, Ay, Bx, By, Len, Tx, Ty, Nx, Ny;
    }

    // --- the row --------------------------------------------------------------------------------------------------------

    /// <summary>buildingcap.js: the height the footprint and kind can carry; the planner reads the trimmed row too.</summary>
    public static Building Cap(Building b)
    {
        if (b.Pts.Count < 3 || b.Hsrc is "osm_height" or "osm_levels") return b;
        var type = string.IsNullOrEmpty(b.Type) ? "yes" : b.Type;
        if (type is "tower" or "chimney" or "silo" or "storage_tank" or "mast" or "windmill" or "church" or "chapel" or "cathedral" or "water_tower" or "lighthouse" or "castle" or "apartments") return b;
        var area = RingArea(b.Pts);
        var named = type == "yes" && !string.IsNullOrEmpty(b.Name);
        double h, hm;
        if (area < 30)
        {
            if (b.Hsrc != "3dbag") (h, hm) = (1, 3.2);
            else if (b.Hm <= 12) return b;
            else if (b.Hm / Math.Sqrt(area) <= 8) (h, hm) = (4, 12);
            else return b;
        }
        else if (type is "industrial" or "warehouse" or "retail" or "commercial" or "shed" or "service" or "storage" or "yes" or "sports_hall" or "garage" or "garages" && area >= 1000 && !named) (h, hm) = (3, 16);
        else if (type is "house" or "detached" or "bungalow" or "farm" or "farmhouse" or "farm_auxiliary" or "barn" or "stable" or "cowshed" or "livestock" or "outbuilding" or "yes" && area >= 500 && !named) (h, hm) = (2, 12);
        else if (type is "house" or "detached" or "semidetached_house" or "terrace" or "bungalow" or "residential" or "farm" or "farmhouse" or "farm_auxiliary" or "barn" or "stable" or "cowshed" or "livestock" or "outbuilding" && area < 500) (h, hm) = (4, 14);
        else return b;
        double levels = b.H > h ? h : b.H, top = b.Hm > hm ? hm : b.Hm;
        if (b.HasHm && top < levels * LevelHeight) top = Js.Round(levels * LevelHeight * 10) / 10;
        return b with { H = levels, Hm = top };
    }

    private static double RingArea(IReadOnlyList<Pt> pts)
    {
        double a = 0;
        for (var i = 0; i < pts.Count; i++)
        {
            Pt p = pts[i], q = pts[(i + 1) % pts.Count];
            a += p.X * q.Y - q.X * p.Y;
        }
        return Math.Abs(a / 2);
    }

    // --- the footprint --------------------------------------------------------------------------------------------------

    private static double DistSq(Pt a, Pt b)
    {
        double dx = a.X - b.X, dy = a.Y - b.Y;
        return dx * dx + dy * dy;
    }

    internal static List<Pt> Sanitize(IReadOnlyList<Pt> pts)
    {
        const double eps = 0.02 * 0.02;
        var open = pts.ToList();
        if (pts.Count > 1 && DistSq(pts[0], pts[^1]) <= eps) open.RemoveAt(open.Count - 1);
        var deduped = new List<Pt>();
        foreach (var p in open)
            if (deduped.Count == 0 || DistSq(deduped[^1], p) > eps) deduped.Add(p);
        while (deduped.Count > 1 && DistSq(deduped[0], deduped[^1]) <= eps) deduped.RemoveAt(deduped.Count - 1);
        var ring = Collapse(deduped);
        if (ring.Count >= 3 && !SelfIntersects(ring)) return ring;
        var source = deduped.Count >= 3 ? deduped : open.Count >= 3 ? open : ring;
        var hull = Collapse(Hull(source));
        if (hull.Count >= 3) return hull;
        var c = hull.Count > 0 ? hull[0] : open.Count > 0 ? open[0] : pts[0];
        const double e = 0.5;
        return [new(c.X - e, c.Y - e), new(c.X + e, c.Y - e), new(c.X + e, c.Y + e), new(c.X - e, c.Y + e)];
    }

    private static List<Pt> Collapse(List<Pt> ring)
    {
        var cur = ring;
        for (var pass = 0; pass < 4; pass++)
        {
            var n = cur.Count;
            if (n < 4) break;
            var next = new List<Pt>();
            var changed = false;
            for (var i = 0; i < n; i++)
            {
                Pt prev = cur[(i - 1 + n) % n], p = cur[i], nxt = cur[(i + 1) % n];
                double ex = nxt.X - prev.X, ey = nxt.Y - prev.Y;
                var length = Js.Hypot(ex, ey);
                if (length > 1e-9 && Math.Abs((p.X - prev.X) * ey - (p.Y - prev.Y) * ex) / length < 0.02)
                {
                    changed = true;
                    continue;
                }
                next.Add(p);
            }
            if (next.Count < 3) break;
            cur = next;
            if (!changed) break;
        }
        return cur;
    }

    private static bool Cross(Pt a, Pt b, Pt c, Pt d)
    {
        double d1x = b.X - a.X, d1y = b.Y - a.Y, d2x = d.X - c.X, d2y = d.Y - c.Y;
        var denom = d1x * d2y - d1y * d2x;
        if (Math.Abs(denom) < 1e-12) return false;
        var t = ((c.X - a.X) * d2y - (c.Y - a.Y) * d2x) / denom;
        var u = ((c.X - a.X) * d1y - (c.Y - a.Y) * d1x) / denom;
        return t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7;
    }

    private static bool SelfIntersects(List<Pt> ring)
    {
        var n = ring.Count;
        if (n < 4) return false;
        for (var i = 0; i < n; i++)
            for (var j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1) continue;
                if (Cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n])) return true;
            }
        return false;
    }

    private static List<Pt> Hull(List<Pt> points)
    {
        var pts = points.OrderBy(p => p.X).ThenBy(p => p.Y).ToList();
        var n = pts.Count;
        if (n < 3) return pts;
        static double CrossZ(Pt o, Pt a, Pt b) => (a.X - o.X) * (b.Y - o.Y) - (a.Y - o.Y) * (b.X - o.X);
        List<Pt> Half(IEnumerable<Pt> order)
        {
            var half = new List<Pt>();
            foreach (var p in order)
            {
                while (half.Count >= 2 && CrossZ(half[^2], half[^1], p) <= 0) half.RemoveAt(half.Count - 1);
                half.Add(p);
            }
            half.RemoveAt(half.Count - 1);
            return half;
        }
        var hull = Half(pts);
        hull.AddRange(Half(Enumerable.Reverse(pts)));
        return hull.Count >= 3 ? hull : pts.Take(3).ToList();
    }

    private static List<Wall> EdgesOf(List<Pt> ring)
    {
        double area2 = 0;
        for (var i = 0; i < ring.Count; i++)
        {
            Pt a = ring[i], c = ring[(i + 1) % ring.Count];
            area2 += a.X * c.Y - c.X * a.Y;
        }
        var sign = area2 >= 0 ? 1 : -1;
        var edges = new List<Wall>();
        for (var i = 0; i < ring.Count; i++)
        {
            Pt a = ring[i], c = ring[(i + 1) % ring.Count];
            double dx = c.X - a.X, dy = c.Y - a.Y, len = Js.Hypot(dx, dy);
            if (len < 0.05) continue;
            edges.Add(new Wall { Ax = a.X, Ay = a.Y, Bx = c.X, By = c.Y, Len = len, Tx = dx / len, Ty = dy / len, Nx = sign * dy / len, Ny = -sign * dx / len });
        }
        return edges;
    }

    // --- the profile (buildingprofile.js, as far as the door reads it) --------------------------------------------------

    private static double Unit(string key, int k)
    {
        var h = 2166136261u;
        foreach (var c in key + "#" + k) h = unchecked((h ^ c) * 16777619u);
        h ^= h >> 15;
        h = unchecked(h * 2246822519u);
        h ^= h >> 13;
        return h % 100000 / 100000.0;
    }

    private static int Weighted((int Color, double Weight)[] weights, double u)
    {
        double total = 0;
        foreach (var w in weights) total += w.Weight;
        double acc = 0;
        foreach (var (color, weight) in weights)
        {
            acc += weight / total;
            if (u < acc) return color;
        }
        return weights[^1].Color;
    }

    private static string Base36(double v)
    {
        var n = (long)Math.Abs(v);
        var text = "";
        do
        {
            text = "0123456789abcdefghijklmnopqrstuvwxyz"[(int)(n % 36)] + text;
            n /= 36;
        } while (n > 0);
        return (v < 0 ? "-" : "") + text;
    }

    private static string KindOf(Building b)
    {
        var t = string.IsNullOrEmpty(b.Type) ? "yes" : b.Type;
        return t switch
        {
            "windmill" => "molen",
            "church" or "cathedral" or "chapel" => "kerk",
            "farm" or "farmhouse" => "boerderij",
            "barn" or "farm_auxiliary" or "cowshed" or "stable" or "shed" => "schuur",
            "garage" or "garages" or "carport" => "garage",
            "houseboat" => "woonboot",
            "greenhouse" => "kas",
            "terrace" => "rijtjeshuis",
            "semidetached_house" => "twee-onder-een-kap",
            "detached" or "bungalow" => "vrijstaand",
            "house" or "residential" => "woning",
            "apartments" or "dormitory" => b.Bk == "tower" || b.H >= 9 ? "hoogbouw" : b.Bk == "gallery" ? "galerijflat" : "portiekflat",
            "retail" or "commercial" or "supermarket" => (b.Ug & UseWoon) != 0 ? "winkelpand" : "winkel",
            "office" => b.H >= 7 ? "kantoortoren" : "kantoor",
            "industrial" or "warehouse" or "service" or "storage_tank" => "loods",
            "school" or "university" or "kindergarten" => "school",
            "hospital" => "zorg",
            "hotel" or "civic" or "public" or "sports_centre" or "train_station" => "publiek",
            "construction" => "bouwplaats",
            _ => "overig",
        };
    }

    private sealed record Prof(int? Frame, int? Door, Style? Rhythm, bool? Shopfront);

    private static Prof ProfileOf(Building b, double cx, double cy)
    {
        var kind = KindOf(b);
        var flat = kind is "portiekflat" or "galerijflat" or "hoogbouw";
        var year = Profile.EraOf(b.Year);
        var style = b.Mon || (b.Her && b.Year < 1945) ? "historisch"
            : flat && b.Year >= 1960 && b.Year < 1986 ? "systeembouw"
            : year switch { 0 => "onbekend", 1 => "historisch", 2 => "vooroorlogs", 3 => "wederopbouw", 4 => "jaren70", _ => "nieuwbouw" };
        var era = b.Mon ? 1 : year;
        var key = $"b{Base36(Js.Round(cx / 0.5))}_{Base36(Js.Round(cy / 0.5))}";
        var rhythm = style switch
        {
            "historisch" => new Style(0.95, 2.2, 0.6),
            "vooroorlogs" => new Style(1.1, 2.4, 0.55),
            "wederopbouw" => new Style(1.5, 3.0, 0.5),
            "systeembouw" => new Style(1.6, 3.6, 0.45),
            "jaren70" => new Style(1.2, 2.4, 0.42),
            "nieuwbouw" => new Style(1.4, 2.8, 0.56),
            _ => null,
        };
        int? frame = style != "onbekend" ? Weighted(Frames[era], Unit(key, 5)) : null;
        int? door = Doors.TryGetValue(era, out var doors) ? Weighted(doors, Unit(key, 6)) : null;
        bool? shopfront = b.Ug is { } ug ? (ug & (flat ? UseWinkel : UseWinkel | UseBijeenkomst)) != 0 : null;
        return new Prof(frame, door, rhythm, shopfront);
    }

    // --- the door -------------------------------------------------------------------------------------------------------

    internal static string ArchetypeOf(Building b) => (string.IsNullOrEmpty(b.Type) ? "yes" : b.Type) switch
    {
        "house" or "detached" or "terrace" or "semidetached_house" => "house",
        "apartments" or "residential" or "dormitory" or "school" or "hospital" or "civic" or "public" or "hotel" or "sports_centre" => "apartments",
        "retail" or "commercial" or "office" => "retail",
        "industrial" or "shed" or "garage" or "garages" or "service" or "construction" or "carport" or "guardhouse" or "static_caravan" or "water_tower" or "roof" => "industrial",
        "houseboat" => "houseboat",
        "church" or "cathedral" => "church",
        "yes" when b.H >= 5 => "retail",
        _ => "generic",
    };

    private static double DistanceTo(Wall e, Pt p)
    {
        var t = Math.Max(0, Math.Min(e.Len, (p.X - e.Ax) * e.Tx + (p.Y - e.Ay) * e.Ty));
        return Js.Hypot(p.X - (e.Ax + e.Tx * t), p.Y - (e.Ay + e.Ty * t));
    }

    /// <summary>
    /// The front door and the windows of the facade. Drawn is false when the builder never comes to it (a landmark, or a building with a
    /// model of its own: <paramref name="ownModel"/>); Entrance is null when it drew no door. <paramref name="b"/> is the capped row.
    /// </summary>
    /// <param name="shopFront">b.shopFront.type as the builder leaves it, which the planner reads: what the row had when the
    /// builder does not come that far.</param>
    public static (bool Drawn, Entrance? Entrance) Of(Building b, Spots spots, bool ownModel, out string? shopFront)
    {
        shopFront = b.ShopFrontType;
        if (ownModel || !string.IsNullOrEmpty(b.Landmark)) return (false, null);
        double minX = b.Pts.Min(p => p.X), maxX = b.Pts.Max(p => p.X), minY = b.Pts.Min(p => p.Y), maxY = b.Pts.Max(p => p.Y);
        double boxW = maxX - minX, boxD = maxY - minY, cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        var (sx, sy) = b.Sd is { } sd ? (sd.X, sd.Y) : (cx, cy);
        var edges = EdgesOf(Sanitize(b.Pts));
        var archetype = ArchetypeOf(b);
        var fine = Js.Hash2(sx, sy);
        var fine2 = Js.Hash2(sx * 1.7 + 3.1, sy * 1.3 - 2.7);
        var houseboat = archetype == "houseboat";
        var industrial = archetype == "industrial";
        var depth = houseboat ? Math.Min(4.2, Math.Max(2.6, b.H * LevelHeight))
            : b.Type == "construction" && RingArea(b.Pts) > 1500 ? 0.35 + b.Lift
            : Math.Max(2.4, b.H * LevelHeight) + b.Lift;

        if (archetype == "church") return (true, ChurchEntrance(edges, minX, minY, cx, cy, boxW, boxD, depth));

        (double, double, double, bool)? area = null;
        foreach (var a in Areas)
            if (Js.Hypot(cx - a.X, cy - a.Y) <= a.Radius)
            {
                area = a;
                break;
            }
        var hist = area is not null || b.Mon;
        var prof = ProfileOf(b, cx, cy);

        // the frame colour of pickColors
        int famFrame;
        if (!houseboat && hist) famFrame = HistoricFrames[(int)Math.Floor(fine * 7.7) % HistoricFrames.Length];
        else if (industrial) famFrame = 0x4a4d50;
        else if (houseboat) famFrame = FrameWhite;
        else
        {
            var family = FamilyFrames[(int)Math.Floor(Js.Hash2(Js.Round(sx / 20) * 20, Js.Round(sy / 20) * 20) * FamilyFrames.Length)];
            famFrame = b.HasTint ? family : prof.Frame ?? family;
        }

        var seed = fine * 1000 + fine2 * 37;
        double R(int k) => Js.Hash2(seed + k * 13.37, fine2 * 91 + k * 3.3);
        var centre = Js.Hypot(cx - 100.63, cy - 76.18) < CityCentreR;
        var frameColor = industrial ? 0x4a4d50 : R(1) < 0.8 ? famFrame : FrameWhite;
        var doorColor = prof.Door ?? DoorColors[(int)Math.Floor(R(2) * DoorColors.Length)];
        var shopFrame = R(5) < 0.5 ? 0x2a2b2d : FrameWhite;
        var era = Profile.EraOf(b.Year);

        var floorCount = houseboat ? 1 : (int)Math.Min(14, Math.Max(1, Js.Round(depth / 3)));
        if (!houseboat && floorCount > 1 && depth / floorCount < 2.6) floorCount = (int)Math.Max(1, Math.Floor(depth / 2.6));
        var floorH = depth / floorCount;
        var open = edges.Where(e => e.Len >= 1.6).ToList();
        var longest = (open.Count > 0 ? open : edges).OrderByDescending(e => e.Len).ToList();
        var pick = R(8) < 0.75 || open.Count < 2 ? 0 : 1;
        var mainEdge = pick < longest.Count ? longest[pick] : null;
        var ring = edges.Select(e => new Pt(e.Ax, e.Ay)).ToArray();
        var placePt = houseboat ? null : spots.PlacePointFor(ring);
        if (placePt is { } spot && open.Count > 1 && !(mainEdge is not null && DistanceTo(mainEdge, spot) <= 5))
        {
            Wall? nearest = null;
            var best = double.PositiveInfinity;
            foreach (var e in open)
            {
                var d = DistanceTo(e, spot);
                if (d < best) (best, nearest) = (d, e);
            }
            mainEdge = nearest ?? mainEdge;
        }
        double? placeC = placePt is { } at && mainEdge is not null
            ? Math.Max(0, Math.Min(mainEdge.Len, (at.X - mainEdge.Ax) * mainEdge.Tx + (at.Y - mainEdge.Ay) * mainEdge.Ty)) : null;

        var tallHistoric = centre && R(9) < 0.5;
        var style = industrial ? new Style(1.6, 4.5, 0.35)
            : archetype == "apartments" ? new Style(1.3 + R(10) * 0.3, 2.7 + R(11) * 0.5, 0.52)
            : houseboat ? new Style(1.0, 1.7, 0.42)
            : new Style(tallHistoric ? 1.05 : 1.0 + R(10) * 0.3, 2.1 + R(11) * 0.5, tallHistoric ? 0.6 : 0.5);
        if (prof.Rhythm is { } rhythm && !industrial && !houseboat) style = new Style(rhythm.W + R(10) * 0.2, rhythm.Bay + R(11) * 0.4, rhythm.HRatio);
        if (hist && !houseboat) style = new Style(0.95, 2.3, 0.5);

        Wall? shopEdge = null;
        string? poiType = null;
        if (!industrial && !houseboat && mainEdge is not null && mainEdge.Len >= 3.5 && floorH >= 2.6)
        {
            poiType = spots.ShopTypeFor(ring, (new Pt(mainEdge.Ax, mainEdge.Ay), new Pt(mainEdge.Bx, mainEdge.By)));
            var wantShop = prof.Shopfront is { } front ? front || archetype == "retail" : archetype == "retail" || (centre && R(12) < 0.55);
            if (poiType is not null || wantShop) shopEdge = mainEdge;
            if (area is { } heritage && heritage.Item4) shopEdge = null;
            if (b.Gid == WiebelwerkGid) (shopEdge, poiType) = (mainEdge, "elektronica");
        }
        var shopTop = Math.Min(3.2, Math.Max(floorH - 0.35, Math.Min(2.6, floorH - 0.05)));

        var windows = 0;
        var winList = new List<FacadeWindow>();
        (Wall Edge, double C, double W, double H, bool Shop)? entrance = null;
        PaneKey? look = null;
        double wanted = 0;
        foreach (var e in open) wanted += Math.Max(1, Math.Floor((e.Len - 0.4) / style.Bay)) * floorCount;
        var maxWindows = Math.Min(1300, Math.Max(420, Math.Ceiling(wanted * 1.05)));
        var glassHall = !hist && !industrial && !houseboat && archetype is "generic" or "retail" && RingArea(b.Pts) > 2500;
        var doorWide = archetype is "apartments" or "retail";
        // a block of the rebuilding years (gevelextras.js): blind head walls and columns of stairs
        double longestOpen = 0;
        foreach (var e in open) longestOpen = Math.Max(longestOpen, e.Len);
        var rebuilt = era == 3 && archetype == "apartments" && !hist && floorCount >= 3 && longestOpen >= 10;
        const double columnEvery = 14, columnW = 0.5;

        foreach (var e in open)
        {
            if (rebuilt && e != mainEdge && e.Len < longestOpen * 0.6) continue;
            var glassWall = glassHall && e.Len >= 20;
            var bayW = glassWall ? 3.6 : style.Bay;
            var n = (int)Math.Max(1, Math.Floor((e.Len - 0.4) / bayW));
            var bw = e.Len / n;
            var w = Math.Min(glassWall ? 1.7 : style.W, bw - 0.55);
            if (w < 0.45) continue;
            var doorHere = e == mainEdge && shopEdge is null && !houseboat;
            var doorBay = e == mainEdge && placeC is { } pc ? (int)Math.Max(0, Math.Min(n - 1, Math.Floor(pc / bw))) : doorWide ? n / 2 : R(13) < 0.5 ? 0 : n - 1;
            var erkerBay = e == mainEdge && shopEdge is null && !houseboat && !industrial ? ErkerBay(era, archetype, hist, n, doorBay, bw, w, floorH, floorCount, R(45)) : -1;
            var columns = new List<double>();
            if (rebuilt && e != shopEdge && e.Len >= columnEvery * 0.8)
            {
                var count = Math.Max(1, Js.Round(e.Len / columnEvery));
                for (var i = 0; i < count; i++)
                {
                    var k = e.Len * (i + 0.5) / count;
                    if (!(doorHere && Math.Abs(k - (doorBay + 0.5) * bw) < columnW / 2 + 1.2)) columns.Add(k);
                }
            }
            for (var f = 0; f < floorCount; f++)
            {
                if (f == 0 && e == shopEdge) continue;
                if (industrial && f < floorCount - 1 && floorCount > 1) continue;
                var winH = Math.Min(glassWall ? 2.3 : 1.9, Math.Max(0.8, floorH * (glassWall ? 0.66 : style.HRatio)));
                var y0 = f * floorH + Math.Max(0.55, (floorH - winH) * 0.55);
                var y1 = Math.Min(y0 + winH, (f + 1) * floorH - 0.3);
                if (y1 - y0 < 0.6) continue;
                for (var i = 0; i < n; i++)
                {
                    var c = (i + 0.5) * bw;
                    if (f == 0 && doorHere && i == doorBay)
                    {
                        if (industrial && e.Len <= 4) continue;
                        var dw = doorWide ? Math.Min(1.7, bw - 0.4) : Math.Min(1.0, bw - 0.4);
                        if (dw > 0.7) entrance = (e, c, dw, Math.Min(2.25, Math.Max(DoorMinH, floorH - 0.65)), false);
                        continue;
                    }
                    if (columns.Any(k => Math.Abs(k - c) < columnW / 2 + w / 2 + 0.2)) continue;
                    if (f == 0 && i == erkerBay)
                    {
                        windows++;
                        continue;
                    }
                    if (windows >= maxWindows) continue;
                    if (!industrial && f == 0 && e == mainEdge)
                    {
                        var windowSeed = seed + i * 7.7 + f * 3.1 + e.Ax;
                        look ??= Pane(Js.Hash2(windowSeed * 1.31, y0 * 7.7 + c), y0 < 2 ? PaneGround : PaneHome, w, y1 - y0);
                        winList.Add(new FacadeWindow(c, w, y0, y1));
                    }
                    windows++;
                }
            }
            if (industrial && e == mainEdge && e.Len <= 4)
            {
                var dw = Math.Min(1, e.Len - 0.6);
                if (dw > 0.7) entrance = (e, e.Len / 2, dw, Math.Max(Math.Min(DoorMinH, depth - 0.2), Math.Min(2.1, depth - 0.3)), false);
            }
        }

        shopFront = null;
        if (shopEdge is not null)
        {
            var type = poiType is null ? -1 : Array.IndexOf(ShopKinds, poiType);
            shopFront = ShopKinds[Level(type, seed) % ShopKinds.Length];
        }

        var panes = new List<FacadeWindow>();
        if (shopEdge is not null && ShopFront(panes, 0.15, shopEdge.Len - 0.15, shopTop, seed, poiType, placeC) is { } door)
            entrance = (shopEdge, door.C, 1.1, door.H, true);
        if (entrance is not { } en) return (true, null);
        return (true, new Entrance
        {
            Edge = new Edge(en.Edge.Ax, en.Edge.Ay, en.Edge.Tx, en.Edge.Ty, en.Edge.Nx, en.Edge.Ny, en.Edge.Len),
            C = en.C, W = en.W, H = en.H, Shop = en.Shop, FloorH = floorH, Floors = floorCount, Depth = depth, Look = look, Archetype = archetype,
            DoorColor = doorColor, FrameColor = en.Shop ? shopFrame : frameColor, Windows = en.Shop ? panes : winList,
        });
    }

    private static PaneKey Pane(double rank, int kind, double w, double h)
    {
        var r = Math.Min(0.999, Math.Max(0, rank));
        return new PaneKey(Math.Floor(r * 256), kind, (int)Math.Min(63, Math.Max(1, Js.Round(w * 10))), (int)Math.Min(63, Math.Max(1, Js.Round(h * 10))));
    }

    // the bay of the bay window in the street wall of an old home, or -1
    private static int ErkerBay(int era, string archetype, bool hist, int n, int doorBay, double bw, double w, double floorH, int floorCount, double r)
    {
        if (n < 3 || floorH < 2.6 || floorCount > 3 || archetype is not ("house" or "apartments")) return -1;
        if (!(hist || era is 1 or 2) || r > (hist ? 0.5 : 0.35)) return -1;
        var bay = -1;
        var best = double.PositiveInfinity;
        for (var i = 0; i < n; i++)
        {
            if (i == doorBay) continue;
            var d = Math.Abs(i - (n - 1) / 2.0);
            if (d < best) (best, bay) = (d, i);
        }
        return bay >= 0 && Math.Min(1.3, bw / 2 - 0.12) >= w / 2 + 0.2 ? bay : -1;
    }

    // the glass of a shop front in the order it is drawn, and its door; a fair stall ('kermiskraam') has neither for the interior
    private static (double C, double H)? ShopFront(List<FacadeWindow> panes, double s0, double s1, double top, double seed, string? poiType, double? wantC)
    {
        var span = s1 - s0;
        var n = (int)Math.Max(1, Js.Round(span / 1.9));
        var bw = span / n;
        var doorBay = wantC is { } wanted ? (int)Math.Max(0, Math.Min(n - 1, Math.Floor((wanted - s0) / bw))) : (int)Math.Floor(Js.Hash2(seed, 2.2) * n);
        var doorH = Math.Min(2.3, Math.Max(top - 0.55, Math.Min(DoorMinH, top - 0.3)));
        void Glass(double a, double b, double y0, double y1) => panes.Add(new FacadeWindow((a + b) / 2, b - a, y0, y1));
        for (var i = 0; i < n; i++)
        {
            double a = s0 + i * bw + 0.07, b = s0 + (i + 1) * bw - 0.07;
            if (i == doorBay && bw > 1.1)
            {
                var dc = (a + b) / 2;
                Glass(dc - 0.5, dc + 0.5, 0.05, doorH);
                Glass(dc - 0.5, dc + 0.5, doorH + 0.07, top - 0.07);
                Glass(a, dc - 0.57, 0.47, top - 0.07);
                Glass(dc + 0.57, b, 0.47, top - 0.07);
            }
            else Glass(a, b, 0.47, top - 0.07);
        }
        if (IsFairStall(poiType, seed))
        {
            panes.Clear();
            return null;
        }
        return bw > 1.1 ? (s0 + (doorBay + 0.5) * bw, doorH) : null;
    }

    // the shop type of the sign (winkelkit.js): 32 levels walk the 13 types, of which the fair stall is the last
    private static int Level(int type, double seed)
    {
        const int levels = 32;
        double rank;
        if (type >= 0)
        {
            var own = Enumerable.Range(0, levels).Where(l => l % ShopKinds.Length == type).ToList();
            rank = (own[(int)Math.Floor(Js.Hash2(seed, 8.8) * own.Count) % own.Count] + 0.5) / levels;
        }
        else rank = Js.Hash2(seed, 5.5);
        return (int)Math.Floor(Math.Min(0.999, Math.Max(0, rank)) * levels);
    }

    private static bool IsFairStall(string? poiType, double seed) =>
        Level(poiType is null ? -1 : Array.IndexOf(ShopKinds, poiType), seed) % ShopKinds.Length == ShopKinds.Length - 1;

    private static readonly string[] ShopKinds =
        ["supermarkt", "bakker", "slager", "snackbar", "kleding", "fietsen", "bloemist", "kapper", "elektronica", "tweedehands", "souvenir", "kiosk", "kermiskraam"];

    private static Entrance? ChurchEntrance(List<Wall> edges, double minX, double minY, double cx, double cy, double w, double d, double depth)
    {
        var longX = w >= d;
        var sw = Math.Min(Math.Min(w, d) * 0.55, 6);
        double tx = longX ? minX + sw * 0.7 : cx, ty = longX ? cy : minY + sw * 0.7;
        var ends = edges.Where(e => e.Len >= 4).OrderBy(e => e.Len).Take(2).OrderBy(e => Js.Hypot((e.Ax + e.Bx) / 2 - tx, (e.Ay + e.By) / 2 - ty)).ToList();
        if (ends.Count == 0) return null;
        var e = ends[0];
        return new Entrance
        {
            Edge = new Edge(e.Ax, e.Ay, e.Tx, e.Ty, e.Nx, e.Ny, e.Len), C = e.Len / 2, W = 1.6, H = Math.Min(3.0, depth - 0.5), Shop = false, FloorH = depth, Floors = 1,
            Depth = depth, Look = null, Archetype = "church", DoorColor = 0x4a3322, FrameColor = 0x3a2a1c, Windows = [],
        };
    }
}
