using Gde.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// The badges of one picture of a map: collected, placed by rank and drawn with the most important on top. The
/// lists are kept, so a picture that is drawn every frame makes nothing new.
/// </summary>
public sealed class MapBadges
{
    public record struct Sign(Vector2 At, string Layer, PinTone Tone, string? Label)
    {
        public MapRank Rank;
        public float Size, Alpha;
        public int Count;
        /// <summary>Where it belongs, when it was moved aside.</summary>
        public Vector2 From;
        internal int Order;
    }

    // on the whole province the badges are smaller, or they cover the places they stand for
    private const float ProvinceShare = 0.62f, RoomShare = 0.72f;
    private readonly List<Sign> _asked = [], _shown = [];
    private readonly MapDeclutter _declutter = new();
    private readonly List<int> _spots = [];

    /// <summary>The signs that got a spot, after <see cref="Draw"/>.</summary>
    public IReadOnlyList<Sign> Shown => _shown;

    public void Clear()
    {
        _asked.Clear();
        _shown.Clear();
        _spots.Clear();
        _declutter.Clear();
    }

    /// <summary>A spot that something else draws on: no lower sign comes there.</summary>
    public void Reserve(Vector2 at, float size)
    {
        _declutter.Reserve(at.X, at.Y, size / 2);
        _spots.Add(-1);
    }

    /// <summary>Holds the spot of the goal or the destination: work moves aside for it.</summary>
    public void ReserveGoal(Vector2 at, float size)
    {
        _declutter.ReserveGoal(at.X, at.Y, size / 2);
        _spots.Add(-1);
    }

    /// <summary>A free spot near <paramref name="at"/> for something drawn on top (a team mate), held for it.</summary>
    public Vector2 Spread(Vector2 at, float size)
    {
        var (x, y) = _declutter.Fan(at.X, at.Y, size * 0.65f);
        var spot = new Vector2(x, y);
        Reserve(spot, size);
        Reserve(spot + new Vector2(0, size * 0.8f), size * 0.75f); // the name under it
        return spot;
    }

    /// <summary>A thin line back to where a moved sign belongs.</summary>
    public static void Leader(CanvasItem canvas, Vector2 from, Vector2 to, float size)
    {
        if (from.DistanceTo(to) < size * 0.4f) return;
        canvas.DrawLine(from, to, MapStyle.Paper, 5, true);
        canvas.DrawLine(from, to, MapStyle.Ink, 2, true);
        canvas.DrawCircle(from, 4, MapStyle.Ink, true, -1, true);
    }

    public void Add(Vector2 at, string layer, bool mini, int zoom, PinTone tone = PinTone.Plain, string? label = null)
    {
        var rank = MapRanks.Of(layer, tone);
        _asked.Add(new Sign(at, layer, tone, label) { Rank = rank, Size = MapRanks.Size(rank, mini, zoom) * (!mini && zoom == 0 ? ProvinceShare : 1), Alpha = 1, Count = 1, From = at, Order = _asked.Count });
    }

    /// <summary>Places and draws; <paramref name="most"/> limits the signs below the second rank.</summary>
    public void Draw(CanvasItem canvas, int most = int.MaxValue)
    {
        // by rank, then as they came (what the game knows goes before the places of the map)
        _asked.Sort(static (a, b) => a.Rank != b.Rank ? a.Rank.CompareTo(b.Rank) : a.Order.CompareTo(b.Order));
        var others = 0;
        foreach (var asked in _asked)
        {
            var sign = asked;
            if (sign.Rank > MapRank.People && others >= most) break;
            var radius = sign.Size / 2;
            // people fan out instead of piling up, and work steps aside for the goal
            if ((sign.Rank == MapRank.People || sign.Rank == MapRank.Work && _declutter.UnderGoal(sign.At.X, sign.At.Y, radius))
                && !_declutter.Kin(sign.At.X, sign.At.Y, radius, sign.Layer))
            {
                var (x, y) = _declutter.Fan(sign.At.X, sign.At.Y, radius);
                sign.At = new Vector2(x, y);
                // no room beside the goal: left out, never half under the drop
                if (sign.Rank == MapRank.Work && (_declutter.UnderGoal(x, y, radius) || sign.From.DistanceTo(sign.At) > sign.Size * 1.5f)) continue;
            }
            // shops and small points ask room around them, so a busy square stays readable
            var room = sign.Rank >= MapRank.Services ? sign.Size * RoomShare : sign.Size / 2;
            switch (_declutter.Place(sign.At.X, sign.At.Y, room, sign.Rank, sign.Layer, out var winner))
            {
                case PinFate.Show:
                    _spots.Add(_shown.Count);
                    _shown.Add(sign);
                    if (sign.Rank > MapRank.People) others++;
                    break;
                case PinFate.Cluster when _spots[winner] is >= 0 and var i:
                    _shown[i] = _shown[i] with { Count = _shown[i].Count + 1 };
                    break;
                case PinFate.Fade:
                    _shown.Add(sign with { Size = sign.Size * 0.6f, Alpha = 0.55f, Label = null });
                    break;
            }
        }
        for (var i = _shown.Count - 1; i >= 0; i--)
        {
            var sign = _shown[i];
            Leader(canvas, sign.From, sign.At, sign.Size);
            MapIcons.Draw(canvas, sign.At, sign.Layer, sign.Size, sign.Tone, sign.Alpha);
            if (sign.Count < 2 || !MapRanks.Counted(sign.Rank)) continue;
            var corner = sign.At + new Vector2(sign.Size, -sign.Size) * 0.4f;
            var plate = Math.Max(24, sign.Size * 0.5f);
            MapIcons.Disc(canvas, corner, plate, MapStyle.Paper);
            MapPainter.Name(canvas, Ui.UiTheme.Condensed, corner, sign.Count.ToString(System.Globalization.CultureInfo.InvariantCulture), (int)(plate * 0.66f), MapStyle.Ink, MapStyle.Paper);
        }
    }
}
