using Gde.Core;
using Gde.Places;
using Godot;

namespace Gde.Game.City;

/// <summary>
/// An accepted sponsor gets a building: a shop near the ground of the own club carries the invented name
/// (game/js/sponsorpanden.js). The same choice on every computer, from the shared places.
/// </summary>
public partial class SponsorSigns(GameSession session, PlayerId me, Func<TextKey, string> texts) : Node3D
{
    private readonly Dictionary<int, (Label3D Sign, double X, double Y)> _signs = [];
    private double _wait;

    public void Update(double delta, double originX, double originY)
    {
        if ((_wait -= delta) <= 0)
        {
            _wait = 2;
            Refresh();
        }
        foreach (var (sign, x, y) in _signs.Values)
            sign.Position = new Vector3((float)(x - originX), (float)session.World.Terrain!.TerrainHeight(x, y) + 5.5f, (float)(y - originY));
    }

    private void Refresh()
    {
        var career = session.Football.Career(me);
        var park = career is null ? null : session.Football.Data.Find(career.Club)?.Park;
        for (var slot = 0; slot < (career?.Sponsors.Count ?? 0); slot++)
        {
            var sponsor = career!.Sponsors[slot];
            if (!sponsor.Accepted || _signs.ContainsKey(slot)) continue;
            // each slot looks a little further along, so that two names do not share a front
            var found = session.PlaceCatalog.Sites.Nearest(SiteSet.Of(SiteKind.Shop, SiteKind.Storefront), (park?.X ?? 0) + slot * 180, park?.Y ?? 0, 4000);
            if (found < 0) continue;
            var site = session.PlaceCatalog.Sites[found];
            var sign = new Label3D
            {
                Text = $"{texts(new TextKey($"football.sponsor.{sponsor.Sort}.a{sponsor.First}"))} {texts(new TextKey($"football.sponsor.{sponsor.Sort}.b{sponsor.Second}"))}",
                FontSize = 64, PixelSize = 0.012f, OutlineSize = 16, Billboard = BaseMaterial3D.BillboardModeEnum.FixedY,
            };
            AddChild(sign);
            _signs[slot] = (sign, site.X, site.Y);
        }
        // a new season or club starts with an empty front
        foreach (var slot in _signs.Keys.Where(k => k >= (career?.Sponsors.Count ?? 0) || !career!.Sponsors[k].Accepted).ToList())
        {
            _signs[slot].Sign.QueueFree();
            _signs.Remove(slot);
        }
    }
}
