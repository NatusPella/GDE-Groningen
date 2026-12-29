namespace Gde.Game.Map;

/// <summary>What the game pushes onto the maps besides the player and the goal.</summary>
public sealed partial class MapState
{
    public readonly List<MapPin> Pins = [];
    public readonly List<(Gde.World.Point[] Ring, bool Own)> Parcels = [];
    public readonly List<MapArea> Areas = [];
    public readonly List<MapUnit> Units = [];
    /// <summary>The police have lost this player and are searching: the minimap shows where they look.</summary>
    public bool Searching;
    /// <summary>Where the police last saw this player, null when they have no spot.</summary>
    public (double X, double Y)? PoliceAt;
    /// <summary>Until this tick of the clock the rim of the small map glows: a new region was found.</summary>
    public ulong DiscoveredUntil;
    /// <summary>The units whose view is drawn on the small map.</summary>
    public readonly List<MapUnit> Cones = [];
    /// <summary>Where the wind comes from while sailing, else nothing.</summary>
    public double? SailWind;
    /// <summary>The points of the running mission stage, and the first one still to do.</summary>
    public readonly List<Gde.World.Point> MissionPoints = [];
    public int MissionFrom;
    /// <summary>The layer of the running mission.</summary>
    public readonly Gde.Story.MissionMap Mission = new();
    /// <summary>Borders of the neighbourhoods, filled once.</summary>
    public readonly List<MapBorder> Borders = [];
    /// <summary>The next turns of the route.</summary>
    public readonly Gde.Ui.Turn[] Turns = new Gde.Ui.Turn[2];
    public bool TurnShownAbove;
    public int TurnCount;
    /// <summary>Street under your feet; "" when there is none.</summary>
    public string Street = "";
    /// <summary>Goes up when pins or areas changed.</summary>
    public int Version;
}
