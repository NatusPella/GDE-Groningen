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
    /// <summary>The goal of the story or job, followed when there is no waypoint.</summary>
    public Gde.World.Point? Goal { get; set; }
    /// <summary>Places of other systems (side jobs), with their Dutch names.</summary>
    public readonly List<(WorldPos Where, string Label)> Markers = [];
    public RouteTracker? Tracker;
    public MapData? Map;
    public ProvinceImages? Images;
    /// <summary>Explored map of the local player; null shows everything.</summary>
    public FogMask? Fog;
    /// <summary>The places of the province, for the icons; null until the game hands them over.</summary>
    public Gde.Places.SiteIndex? Sites;
    public MapLayers Layers = new();
}
