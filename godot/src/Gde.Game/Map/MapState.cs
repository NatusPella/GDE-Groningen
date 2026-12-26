using Gde.Core;
using Gde.World;

namespace Gde.Game.Map;

/// <summary>What the map views show about the local player this frame.</summary>
public sealed class MapState
{
    public PlayerId Me;
    public Gde.World.Point At;
    public double Heading, CameraYaw, Speed;
    public TravelMode Mode;
    public bool Wanted;
    public IReadOnlyList<Player> Players = [];
    public WorldPos? Waypoint;
    public RouteTracker? Tracker;
    public MapData? Map;
    public ProvinceImages? Images;
    /// <summary>Explored map of the local player; null shows everything.</summary>
    public FogMask? Fog;
}
