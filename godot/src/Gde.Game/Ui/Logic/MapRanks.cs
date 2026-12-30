namespace Gde.Ui;

/// <summary>Who a pin belongs to; the shape of the badge says it too.</summary>
public enum PinTone { Plain, Own, Sale, Taken, Ready }

/// <summary>
/// How much a sign on the map matters: the goal first, then people, home and missions, then work and own vehicles,
/// then shops and services, last the small points (docs/GODOT-KAARTICONEN.md).
/// </summary>
public enum MapRank { Goal = 1, People = 2, Work = 3, Services = 4, Minor = 5 }

/// <summary>Rank, size and first zoom level of every sign. Zoom levels: 0 province to 4 street.</summary>
public static class MapRanks
{
    /// <summary>Sizes in design units on the big map and on the minimap, rank 1 to 5.</summary>
    private static readonly float[] Big = [96, 72, 56, 42, 30], Small = [62, 50, 40, 32, 26];

    public const string MissionPrefix = "missie:";

    public static float Size(MapRank rank, bool mini = false) => (mini ? Small : Big)[(int)rank - 1];

    /// <summary>Far out, work and vehicles step back so that the goal and the missions stay the loudest.</summary>
    public static float Size(MapRank rank, bool mini, int zoom) => Size(rank, mini) * (rank == MapRank.Work && zoom < 3 ? 0.78f : 1);

    /// <summary>Only what matters says how many lie together; shops and small points stay quiet.</summary>
    public static bool Counted(MapRank rank) => rank <= MapRank.Work;

    public static MapRank Of(string layer, PinTone tone = PinTone.Plain)
    {
        // an open mission says Ready; a played one is history
        if (layer.StartsWith(MissionPrefix, StringComparison.Ordinal)) return tone == PinTone.Ready ? MapRank.People : MapRank.Services;
        return layer switch
        {
            "home" or "safehuis" or "companion" or "zijmissie" or "seintje" => MapRank.People,
            "woningen" => tone == PinTone.Own ? MapRank.People : MapRank.Services,
            "klussen" => tone == PinTone.Ready ? MapRank.People : MapRank.Services,
            "bijbaandoel" => MapRank.People,
            "bijbaan" or "padel" or "car" or "trein" => MapRank.Work,
            "standplaats" => tone switch { PinTone.Own => MapRank.Work, PinTone.Taken => MapRank.Minor, _ => MapRank.Services },
            "percelen" => tone switch { PinTone.Own or PinTone.Ready => MapRank.Work, PinTone.Taken => MapRank.Minor, _ => MapRank.Services },
            "tekoop" or "veroverd" or "water" or "sport" or "shops" or "shopsVoertuigen" or "shopsWapens" or "horeca" or "brandstof"
                or "garage" or "zorg" or "politiebureau" => MapRank.Services,
            _ => MapRank.Minor,
        };
    }

    public static int MinZoom(string layer, PinTone tone = PinTone.Plain) => Of(layer, tone) switch
    {
        MapRank.Goal or MapRank.People => 0,
        // your own car is never lost, a station helps finding the way from far, the many games wait until close by
        MapRank.Work => layer switch { "car" => 0, "trein" => 1, "padel" => 3, _ => 2 },
        MapRank.Services => 3,
        _ => 4,
    };

    /// <summary>"Rustige kaart" leaves services and small points out until the map is close by.</summary>
    public static bool Visible(string layer, PinTone tone, int zoom, bool onlyImportant) =>
        zoom >= MinZoom(layer, tone) && (!onlyImportant || zoom >= 3 || Of(layer, tone) <= MapRank.Work);
}

/// <summary>What happens to a sign that wants a spot.</summary>
public enum PinFate { Show, Cluster, Hide }

/// <summary>
/// Signs ask for their spot in order of rank, and no two below the second rank end up on top of each other: work that
/// collides joins the count of the sign in the way, a shop or small point joins its own kind or is left out. People,
/// home, missions and the goal are never left out.
/// </summary>
public sealed class MapDeclutter
{
    private readonly List<(float X, float Y, float Radius, string Kind)> _taken = [];

    public void Clear() => _taken.Clear();

    /// <summary>Holds a spot for something that is drawn anyway (you, the goal, a team mate).</summary>
    public void Reserve(float x, float y, float radius) => _taken.Add((x, y, radius, ""));

    /// <summary>Holds the spot of the goal or destination: work moves aside instead of hiding under it.</summary>
    public void ReserveGoal(float x, float y, float radius) => _taken.Add((x, y, radius, Goal));

    private const string Goal = "doel";
    private static readonly float[] Turns = [0, 0.8f, -0.8f, 1.6f, -1.6f, 2.4f, -2.4f, MathF.PI];

    private static float Overlap(float x, float y, float radius, (float X, float Y, float Radius, string Kind) other)
    {
        var (dx, dy) = (other.X - x, other.Y - y);
        return 1 - MathF.Sqrt(dx * dx + dy * dy) / ((radius + other.Radius) * 0.9f);
    }

    private bool Free(float x, float y, float radius)
    {
        foreach (var other in _taken)
            if (Overlap(x, y, radius, other) > 0) return false;
        return true;
    }

    public bool UnderGoal(float x, float y, float radius)
    {
        foreach (var other in _taken)
            if (other.Kind == Goal && Overlap(x, y, radius, other) > 0) return true;
        return false;
    }

    /// <summary>Whether a sign of this kind already stands here, so that they are counted and not spread.</summary>
    public bool Kin(float x, float y, float radius, string kind)
    {
        foreach (var other in _taken)
            if (other.Kind == kind && Overlap(x, y, radius, other) > 0) return true;
        return false;
    }

    /// <summary>
    /// The nearest free spot around a place that is covered, first away from what covers it: a pile of you, home and
    /// team mates fans out. The place itself when it is free or there is no room.
    /// </summary>
    public (float X, float Y) Fan(float x, float y, float radius)
    {
        var away = float.NaN;
        foreach (var other in _taken)
            if (Overlap(x, y, radius, other) > 0)
            {
                // on exactly the same spot there is no direction: to the left
                away = MathF.Abs(x - other.X) + MathF.Abs(y - other.Y) < 1 ? MathF.PI : MathF.Atan2(y - other.Y, x - other.X);
                break;
            }
        if (float.IsNaN(away)) return (x, y);
        for (var ring = 1; ring <= 4; ring++)
            foreach (var turn in Turns)
            {
                var (sin, cos) = MathF.SinCos(away + turn);
                var (fx, fy) = (x + cos * radius * ring, y + sin * radius * ring);
                if (Free(fx, fy, radius)) return (fx, fy);
            }
        return (x, y);
    }

    /// <summary><paramref name="winner"/> is the sign that is counted up, in the order of the shown ones and reserved spots.</summary>
    public PinFate Place(float x, float y, float radius, MapRank rank, string kind, out int winner)
    {
        winner = -1;
        var (worst, over) = (0f, -1);
        for (var i = 0; i < _taken.Count; i++)
        {
            var other = _taken[i];
            var reach = (radius + other.Radius) * 0.9f;
            var (dx, dy) = (other.X - x, other.Y - y);
            var overlap = 1 - MathF.Sqrt(dx * dx + dy * dy) / reach;
            if (overlap <= 0) continue;
            if (other.Kind == kind)
            {
                winner = i;
                return PinFate.Cluster;
            }
            if (overlap > worst) (worst, over) = (overlap, i);
        }
        if (over >= 0 && rank > MapRank.People)
        {
            if (rank != MapRank.Work) return PinFate.Hide;
            winner = over;
            return PinFate.Cluster;
        }
        _taken.Add((x, y, radius, kind));
        return PinFate.Show;
    }
}
