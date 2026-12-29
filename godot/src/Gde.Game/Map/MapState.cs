using Gde.Core;
using Gde.World;

namespace Gde.Game.Map;

/// <summary>What the map views show about the local player this frame.</summary>
public sealed partial class MapState
{
    public PlayerId Me;
    public int Underground;
    public Gde.World.Point At;
    public double Heading, CameraYaw, Speed;
    /// <summary>The running game, for the floor plan inside a match or on the kart track.</summary>
    public Gde.Activities.SceneFrame? Field;
    public TravelMode Mode;
    public bool Wanted;
    public IReadOnlyList<Player> Players = [];
    public WorldPos? Waypoint;
    /// <summary>Where the story asks this player to go.</summary>
    public WorldPos? Objective;
    /// <summary>The own front door.</summary>
    public WorldPos? Home;
    /// <summary>Places of other systems (side jobs), with their Dutch names.</summary>
    public readonly List<(WorldPos Where, string Label)> Markers = [];
    /// <summary>Side missions that can be started, and the calls of other players.</summary>
    public readonly List<(WorldPos Where, string Label)> Missions = [], Calls = [];
    /// <summary>A job is running: its places are where you have to go now.</summary>
    public bool Working;
    /// <summary>The colour of a player; null falls back to the colour of the seat.</summary>
    public Func<PlayerId, Godot.Color>? ColourOf;
    public RouteTracker? Tracker;
    public MapData? Map;
    public ProvinceImages? Images;
    /// <summary>Explored map of the local player; null shows everything.</summary>
    public FogMask? Fog;
    /// <summary>The places of the province, for the icons; null until the game hands them over.</summary>
    public Gde.Places.SiteIndex? Sites;
    public MapLayers Layers = new();
    /// <summary>The player's own settings of the minimap.</summary>
    /// <summary>The route planner, to say why there is no route yet.</summary>
    public MapRoutes? Routes;
    /// <summary>Just after a jump through the world: fill the minimap at once.</summary>
    public bool Rush;
    public float MiniZoom = 1;
    public bool MiniRoute = true, NorthUp;
}
