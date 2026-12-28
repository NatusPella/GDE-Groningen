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
        internal int Order;
    }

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

    public void Add(Vector2 at, string layer, bool mini, int zoom, PinTone tone = PinTone.Plain, string? label = null)
    {
        var rank = MapRanks.Of(layer, tone);
        _asked.Add(new Sign(at, layer, tone, label) { Rank = rank, Size = MapRanks.Size(rank, mini, zoom), Alpha = 1, Count = 1, Order = _asked.Count });
    }

    /// <summary>Places and draws; <paramref name="most"/> limits the signs below the second rank.</summary>
    public void Draw(CanvasItem canvas, int most = int.MaxValue)
    {
        // by rank, then as they came (what the game knows goes before the places of the map)
        _asked.Sort(static (a, b) => a.Rank != b.Rank ? a.Rank.CompareTo(b.Rank) : a.Order.CompareTo(b.Order));
        var others = 0;
        foreach (var sign in _asked)
        {
            if (sign.Rank > MapRank.People && others >= most) break;
            switch (_declutter.Place(sign.At.X, sign.At.Y, sign.Size / 2, sign.Rank, sign.Layer, out var winner))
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
            MapIcons.Draw(canvas, sign.At, sign.Layer, sign.Size, sign.Tone, sign.Alpha);
            if (sign.Count < 2 || !MapRanks.Counted(sign.Rank)) continue;
            var corner = sign.At + new Vector2(sign.Size, -sign.Size) * 0.4f;
            var plate = Math.Max(24, sign.Size * 0.5f);
            MapIcons.Disc(canvas, corner, plate, MapStyle.Paper);
            MapPainter.Name(canvas, Ui.UiTheme.Condensed, corner, sign.Count.ToString(System.Globalization.CultureInfo.InvariantCulture), (int)(plate * 0.66f), MapStyle.Ink, MapStyle.Paper);
        }
    }
}
