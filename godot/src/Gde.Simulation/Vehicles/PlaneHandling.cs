namespace Gde.Vehicles;

/// <summary>
/// How a fixed wing flies: the figures of the small planes (game/js/arcadeplane.js) and the heavier, calmer ones of the
/// airliner of Tureluur Air (#1988). Speeds in m/s, rates per second.
/// </summary>
public sealed record PlaneHandling(double Stall, double Cruise, double ClimbMax, double RollMax, double RudderRate, double Rotate,
    double Liftoff, double Drag, double Rolling, double GroundTurn, double Spool, double RollRate, double PitchRate, double SinkRate)
{
    public static readonly PlaneHandling Light = new(22, 48, 0.55, 0.8, 0.225, 26, 30, 0.0035, 2, 0.5, 0.45, 3, 2, 1.6);
    public static readonly PlaneHandling Airliner = new(30, 65, 0.3, 0.45, 0.08, 36, 40, 0.001, 0.8, 0.35, 0.3, 1.1, 0.9, 1.1);

    public static PlaneHandling Of(VehicleSpec spec) => spec.Heavy ? Airliner : Light;
}
