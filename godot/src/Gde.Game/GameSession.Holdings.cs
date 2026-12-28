using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Places;
using Gde.Story;

namespace Gde.Game;

/// <summary>
/// All property of the province for sale (game/js/bezit_index.js): every parcel registered at once, buildings looked up
/// when asked, and what may never be bought (businessexclusion.js).
/// </summary>
public sealed partial class GameSession
{
    private static readonly SiteSet Care = SiteSet.Of(SiteKind.Hospital, SiteKind.GpPost);
    private static readonly SiteSet Emergency = SiteSet.Of(SiteKind.Ambulance, SiteKind.Police, SiteKind.Fire);
    private static readonly SiteSet Travel = SiteSet.Of(SiteKind.BusStation);

    private (double X, double Y, string Step)[] _missionSpots = [];
    private readonly Dictionary<string, FieldSpot> _holdingSpots = new(StringComparer.Ordinal);

    public Holdings Holdings { get; private set; } = Holdings.Empty;

    private void RegisterHoldings(string dataDirectory)
    {
        Holdings = Holdings.Load(WorldDirectory);
        var soils = Economy.Catalog.Rules.Parcels.Soil;
        foreach (var p in Holdings.Parcels)
        {
            var district = StreekAt(p.X, p.Y);
            Economy.Property.AddParcel(new ParcelDef(p.Id, p.Kind, p.Ha, p.Access, district,
                Holdings.Soil(p.Id, soils.GetValueOrDefault(district, 0.6))));
            _holdingSpots[p.Id] = new FieldSpot(p.X, p.Y, p.Ha);
        }

        _missionSpots =
        [
            .. StoryWorldData.Load(dataDirectory).Tasks.SelectMany(task =>
            {
                var step = task.Key.Split(':')[0];
                var spots = task.Value.Spots.Select(s => (s.X, s.Y, step));
                return task.Value.Warp is { } warp ? spots.Append((warp.X, warp.Y, step)) : spots;
            }),
        ];

        Business.Premises.Source = IndexedBuilding;
        Business.Premises.Forbidden = ForbiddenFor;
    }

    private const double LandReach = 3000, BuildingReach = 1000;
    private const int MostNear = 60;

    /// <summary>The land and business buildings around a spot that this player can buy.</summary>
    public List<SaleItem> HoldingsForSale(PlayerId player, double x, double y)
    {
        var items = new List<SaleItem>();
        var leaseRate = Economy.Catalog.Rules.Parcels.LeaseRate;
        double From(double ox, double oy) => Math.Sqrt((ox - x) * (ox - x) + (oy - y) * (oy - y));
        foreach (var p in Holdings.ParcelsNear(x, y, LandReach, MostNear))
        {
            if (Economy.Property.OwnsParcel(player, p.Id) || Economy.Property.ParcelPrice(player, p.Id) is not (> 0 and var price)) continue;
            items.Add(new SaleItem(SaleKind.Land, p.Id, new TextKey($"eco.sale.parcel.{p.Kind}"), null, p.X, p.Y, price,
                EconomyMath.Round5(price * leaseRate), p.Ha, From(p.X, p.Y)));
        }
        foreach (var b in Holdings.BuildingsNear(x, y, BuildingReach, MostNear))
        {
            if (Business.Premises.Find(player, b.Osm) is not null || Business.Premises.PriceFor(player, b.Osm) is not (> 0 and var price)) continue;
            items.Add(new SaleItem(SaleKind.Building, b.Osm.ToString(System.Globalization.CultureInfo.InvariantCulture),
                new TextKey("eco.sale.premises"), null, b.X, b.Y, price, 0, 0, From(b.X, b.Y)));
        }
        return items;
    }

    /// <summary>Whether any player owns the land this countryside parcel is; the decor of the wild parcels then goes.</summary>
    public bool ParcelBought(Gde.Countryside.Parcel parcel)
    {
        var (x, y) = (parcel.CentreX, parcel.CentreY);
        var reach = Math.Sqrt(Math.Max(parcel.MaxX - parcel.MinX, parcel.MaxY - parcel.MinY) * Math.Max(parcel.MaxX - parcel.MinX, parcel.MaxY - parcel.MinY) * 2);
        foreach (var p in Holdings.ParcelsNear(x, y, reach, MostNear))
            if (parcel.Contains(p.X, p.Y) && Owned(p.Id)) return true;
        foreach (var p in PlaceCatalog.Parcels)
            if (parcel.Contains(p.X, p.Y) && Owned(p.Id)) return true;
        return false;

        bool Owned(string id)
        {
            foreach (var player in Simulation.Players)
                if (Economy.Property.OwnsParcel(player.Id, id)) return true;
            return false;
        }
    }

    // the real shape of a parcel comes out of its tile, read once; never a made up rectangle (parceloutline.js)
    private readonly Dictionary<string, Gde.World.Point[]?> _parcelRings = new(StringComparer.Ordinal);

    private Gde.World.Point[]? RingAt(double x, double y)
    {
        // tiles are 1000 m with their origin at (330 + 1000 i, 75 + 1000 j)
        var tile = CountrysideMap?.Read((int)Math.Floor((x - 330) / 1000), (int)Math.Floor((y - 75) / 1000));
        return tile?.Parcels.Find(p => p.Contains(x, y))?.Ring;
    }

    /// <summary>The borders of the land of everyone in the game, for the maps.</summary>
    public void CopyParcelOutlines(PlayerId me, List<(Gde.World.Point[] Ring, bool Own)> into)
    {
        into.Clear();
        foreach (var player in Simulation.Players)
        foreach (var id in Economy.Property.ParcelsOf(player.Id))
        {
            if (!_parcelRings.TryGetValue(id, out var ring))
            {
                if (HoldingSpot(id) is not { } spot) continue;
                _parcelRings[id] = ring = RingAt(spot.X, spot.Y);
            }
            if (ring is not null) into.Add((ring, player.Id == me));
        }
    }

    public FieldSpot? HoldingSpot(string parcel) => _holdingSpots.TryGetValue(parcel, out var spot) ? spot : null;

    private long SponsorPremises(PlayerId player, string sort, (double X, double Y) park, IReadOnlyList<long> taken)
    {
        foreach (var reach in Gde.Football.SponsorSites.Radii)
        {
            var found = Gde.Football.SponsorSites.Pick(sort, park.X, park.Y, Holdings.BuildingsNear(park.X, park.Y, reach, int.MaxValue),
                osm => !taken.Contains(osm) && (Business.Premises.Find(player, osm) is not null || Business.Premises.PriceFor(player, osm) > 0));
            if (found != 0) return found;
        }
        return 0;
    }

    private BuildingDef? IndexedBuilding(long osm)
    {
        if (Holdings.Building(osm) is not { } b) return null;
        var place = Holdings.PlaceNear(b.X, b.Y);
        return new BuildingDef(b.Osm, b.Type, b.M2, b.Height > 0 ? b.Height : 6, place?.Name ?? "", place?.Homes ?? 0,
            Landmark: b.Landmark, X: b.X, Y: b.Y);
    }

    private TextKey? ForbiddenFor(PlayerId player, BuildingDef b)
    {
        if (!double.IsFinite(b.X) || !double.IsFinite(b.Y)) return null;
        var reach = NotForSale.FacilityReach(b.M2);
        if (PlaceCatalog.Sites.Nearest(Care, b.X, b.Y, reach) >= 0) return NotForSale.Care;
        if (PlaceCatalog.Sites.Nearest(Emergency, b.X, b.Y, reach) >= 0) return NotForSale.Emergency;
        if (PlaceCatalog.Sites.Nearest(Travel, b.X, b.Y, reach) >= 0) return NotForSale.Travel;
        if (Near(b, HomeStart.DoorX, HomeStart.DoorY, NotForSale.HomeRadius)) return NotForSale.Home;
        foreach (var house in PlaceCatalog.Safehouses)
            if (Economy.Property.OwnsHouse(player, house.Area) && Near(b, house.X, house.Y, NotForSale.HomeRadius)) return NotForSale.Home;
        foreach (var (x, y, step) in _missionSpots)
            if (Near(b, x, y, NotForSale.MissionRadius) && !Story.IsDone(player, step)) return NotForSale.Mission;
        return null;
    }

    private static bool Near(BuildingDef b, double x, double y, double radius) =>
        (b.X - x) * (b.X - x) + (b.Y - y) * (b.Y - y) <= radius * radius;
}
