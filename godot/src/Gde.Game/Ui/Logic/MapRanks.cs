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
        // your own car is never lost, and a station helps finding the way from far
        MapRank.Work => layer == "car" ? 0 : layer == "trein" ? 1 : 2,
        MapRank.Services => 3,
        _ => 4,
    };

    /// <summary>"Rustige kaart" leaves services and small points out until the map is close by.</summary>
    public static bool Visible(string layer, PinTone tone, int zoom, bool onlyImportant) =>
        zoom >= MinZoom(layer, tone) && (!onlyImportant || zoom >= 3 || Of(layer, tone) <= MapRank.Work);
}

/// <summary>What happens to a sign that wants a spot.</summary>
public enum PinFate { Show, Cluster, Fade, Hide }

/// <summary>
/// Signs ask for their spot in order of rank. A lower one that collides joins the count of the same kind, becomes a
/// small faded sign when only its edge touches, or is left out. People, home, missions and the goal are never left out.
/// </summary>
public sealed class MapDeclutter
{
    private readonly List<(float X, float Y, float Radius, string Kind)> _taken = [];

    public void Clear() => _taken.Clear();

    /// <summary>Holds a spot for something that is drawn anyway (you, the goal, a team mate).</summary>
    public void Reserve(float x, float y, float radius) => _taken.Add((x, y, radius, ""));

    /// <summary><paramref name="winner"/> is the sign that is counted up, in the order of the shown ones and reserved spots.</summary>
    public PinFate Place(float x, float y, float radius, MapRank rank, string kind, out int winner)
    {
        winner = -1;
        var worst = 0f;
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
            worst = Math.Max(worst, overlap);
        }
        if (worst > 0 && rank > MapRank.People) return rank == MapRank.Work && worst < 0.5f ? PinFate.Fade : PinFate.Hide;
        _taken.Add((x, y, radius, kind));
        return PinFate.Show;
    }
}
