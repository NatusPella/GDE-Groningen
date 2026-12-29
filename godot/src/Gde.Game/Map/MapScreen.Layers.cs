using Gde.Game.Ui;
using Gde.Places;
using Gde.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>An area with its state for the player of this map (gebiedenkaart.js).</summary>
public readonly record struct MapTerritory(Area Area, TerritoryState State, double Share);

/// <summary>A farm field: a square of its size, own or a partner's (fieldmaplayer.js).</summary>
public readonly record struct MapField(double X, double Y, double Side, bool Own, bool Ripe);

public sealed partial class MapState
{
    public readonly List<MapTerritory> Territory = [];
    public readonly List<MapField> Fields = [];
    /// <summary>The kart track and its ideal line, filled once.</summary>
    public (double X, double Y)[] KartTrack = [], KartLine = [];
    public double KartWidth;
}

public partial class MapScreen
{
    private readonly int[] _doors = new int[200];

    // four states, each with its own line and not only a colour: none, dashed, solid with a share, thick with a flag
    private void PaintTerritory(MapCanvas canvas, in MapView view)
    {
        foreach (var territory in _state.Territory)
        {
            if (territory.State == TerritoryState.Unseen) continue;
            var centre = view.ToScreen(territory.Area.X, territory.Area.Y);
            if (centre.X < -600 || centre.Y < -600 || centre.X > Size.X + 600 || centre.Y > Size.Y + 600) continue;
            foreach (var ring in territory.Area.Outlines)
            {
                if (ring.Count < 6) continue;
                var points = new Vector2[ring.Count / 2 + 1];
                for (var i = 0; i < ring.Count / 2; i++) points[i] = view.ToScreen(ring[i * 2], ring[i * 2 + 1]);
                points[^1] = points[0];
                switch (territory.State)
                {
                    case TerritoryState.Seen:
                        for (var i = 1; i < points.Length; i++) canvas.DrawDashedLine(points[i - 1], points[i], new Color(MapStyle.Ink, 0.6f), 2, 8);
                        break;
                    case TerritoryState.Busy:
                        canvas.DrawPolyline(points, new Color(1f, 0.78f, 0.1f), 4);
                        break;
                    default:
                        canvas.DrawPolyline(points, MapStyle.Green, 7);
                        break;
                }
            }
            if (territory.State == TerritoryState.Busy)
                canvas.DrawArc(centre, 22, -MathF.PI / 2, -MathF.PI / 2 + MathF.Tau * (float)territory.Share, 32, new Color(1f, 0.78f, 0.1f), 7);
            else if (territory.State == TerritoryState.Conquered) MapIcons.Draw(canvas, centre, "veroverd", 40);
        }
    }

    private void PaintFields(MapCanvas canvas, in MapView view)
    {
        foreach (var field in _state.Fields)
        {
            var at = view.ToScreen(field.X, field.Y);
            var side = (float)field.Side * _scale;
            if (side < 3 || at.X < -side || at.Y < -side || at.X > Size.X + side || at.Y > Size.Y + side) continue;
            var box = new Rect2(at - new Vector2(side, side) / 2, new Vector2(side, side));
            var colour = field.Ripe ? new Color(1f, 0.78f, 0.1f) : field.Own ? MapStyle.Green : new Color(0.25f, 0.45f, 0.75f);
            canvas.DrawRect(box, new Color(colour, 0.3f));
            canvas.DrawRect(box, colour, false, field.Own ? 4 : 2);
        }
    }

    // the kart track with the ideal line on it, up close
    private void PaintKart(MapCanvas canvas, in MapView view)
    {
        if (_scale < 0.5f || _state.KartTrack.Length < 4) return;
        var track = new Vector2[_state.KartTrack.Length + 1];
        var line = new Vector2[_state.KartLine.Length + 1];
        for (var i = 0; i < _state.KartTrack.Length; i++) track[i] = view.ToScreen(_state.KartTrack[i].X, _state.KartTrack[i].Y);
        for (var i = 0; i < _state.KartLine.Length; i++) line[i] = view.ToScreen(_state.KartLine[i].X, _state.KartLine[i].Y);
        track[^1] = track[0];
        line[^1] = line[0];
        canvas.DrawPolyline(track, new Color(MapStyle.Ink, 0.35f), (float)_state.KartWidth * _scale);
        canvas.DrawPolyline(line, new Color(1f, 0.78f, 0.1f), 3);
    }

    // where you can walk in: a small door on every shop, café and public building, only up close
    private void PaintDoors(MapCanvas canvas, in MapView view)
    {
        if (_scale < 0.6f || _state.Sites is not { } sites) return;
        var (x0, y0) = view.ToWorld(Vector2.Zero);
        var (x1, y1) = view.ToWorld(Size);
        var count = sites.Query(Math.Min(x0, x1), Math.Min(y0, y1), Math.Max(x0, x1), Math.Max(y0, y1),
            SiteSet.Of(SiteKind.Shop, SiteKind.Storefront, SiteKind.Eatery, SiteKind.Police, SiteKind.Garage, SiteKind.Hospital), _doors);
        for (var i = 0; i < count; i++)
        {
            var at = view.ToScreen(sites[_doors[i]].X, sites[_doors[i]].Y) + new Vector2(16, -16);
            canvas.DrawRect(new Rect2(at - new Vector2(7, 10), new Vector2(14, 20)), MapStyle.Green);
            canvas.DrawRect(new Rect2(at - new Vector2(7, 10), new Vector2(14, 20)), MapStyle.Halo, false, 2);
            canvas.DrawCircle(at + new Vector2(3, 0), 1.8f, MapStyle.Halo);
        }
    }
}
