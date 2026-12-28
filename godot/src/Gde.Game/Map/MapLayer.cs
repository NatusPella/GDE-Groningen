namespace Gde.Atlas;

/// <summary>
/// Drawing order, bottom to top. The water edges lie under the water: a water polygon is outlined all round, also where
/// it was cut at a tile line, cut open to an island or lies over other water, and those lines showed across the water.
/// </summary>
public enum MapLayer { Green, WaterEdge, Water, Building, Path, RoadEdge, Road, Rail, RailDash, Church }
