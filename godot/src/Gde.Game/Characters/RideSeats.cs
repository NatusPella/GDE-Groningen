using Godot;

namespace Gde.Game.Characters;

/// <summary>
/// Where the body of a rider touches one kind of vehicle, in metres of the vehicle (x forward, y up, z to the right):
/// the hip on the saddle, one hand grip and one foot (the other side is mirrored). The numbers are those of the
/// JavaScript builders (vehicle_bike.js, models3d_vehicles.js MOTO_SPEC), so the figure fits the baked vehicle mesh.
/// </summary>
/// <param name="Foot">Ankle of a sitting or standing rider; for a pedalling one the middle of the crank axle.</param>
/// <param name="Lean">How far the back leans forward from upright, in radians.</param>
/// <param name="Knee">How far the knees turn out.</param>
/// <param name="Behind">Standing only: how far the right foot stands behind the left.</param>
public readonly record struct RideSeat(Vector3 Hip, Vector3 Grip, Vector3 Foot, float Lean, float Knee = 0.1f, bool Pedals = false, bool Stands = false, float Behind = 0);

public static class RideSeats
{
    /// <summary>Radius of the crank and the height of the ankle above the pedal (models3d_people.js pedalIK).</summary>
    public const float Crank = 0.17f, Ankle = 0.07f;
    /// <summary>Frames of one turn of the pedals.</summary>
    public const int PedalFrames = 32;

    // hip, grip (z is half the width), crank axle or foot
    private static RideSeat Bicycle(float hipX, float hipY, float gripX, float gripY, float gripZ, float lean, float bbX = -0.05f) =>
        new(new(hipX, hipY, 0), new(gripX, gripY, gripZ), new(bbX, 0.3f, 0.13f), lean, 0.05f, Pedals: true);

    private static RideSeat Motor(float hipX, float saddle, Vector3 grip, Vector3 foot, float lean, float knee) =>
        new(new(hipX, saddle + 0.065f, 0), grip, foot, lean, knee);

    private static readonly RideSeat[] All =
    [
        Bicycle(-0.3f, 1.046f, 0.05f, 1.075f, 0.28f, 0.3f),                 // 0 city bicycle
        Bicycle(-0.29f, 1.106f, 0.05f, 1.145f, 0.28f, 0.33f),                // 1 gents bicycle
        Bicycle(-0.23f, 1.07f, 0.41f, 1.09f, 0.2f, 0.65f),                  // 2 racing bicycle
        Bicycle(-0.27f, 1.05f, 0.19f, 1.035f, 0.3f, 0.5f),                  // 3 mountain bike
        Bicycle(-0.26f, 1.031f, 0.05f, 1.045f, 0.28f, 0.3f),                // 4 fat bike
        Bicycle(-0.68f, 1.065f, -0.43f, 1.045f, 0.26f, 0.25f, -0.45f),      // 5 cargo bicycle
        new(new(-0.12f, 1.03f, 0), new(0.34f, 1.2f, 0.2f), new(0.05f, 0.23f, 0.08f), 0.1f, 0.05f, Stands: true, Behind: 0.28f), // 6 kick scooter
        new(new(-0.14f, 0.875f, 0), new(0.41f, 1.06f, 0.28f), new(0.24f, 0.37f, 0.13f), 0.34f, 0.1f),    // 7 moped with a floor
        Motor(-0.24f, 0.78f, new(0.2f, 1.08f, 0.33f), new(0.02f, 0.34f, 0.17f), 0.25f, 0.2f),           // 8 classic moped
        Motor(-0.26f, 0.84f, new(0.44f, 0.97f, 0.25f), new(-0.24f, 0.55f, 0.21f), 0.75f, 0.35f),        // 9 sport
        Motor(-0.21f, 0.84f, new(0.46f, 1.04f, 0.36f), new(-0.05f, 0.5f, 0.22f), 0.68f, 0.3f),           // 10 naked, enduro, tourer
        Motor(-0.27f, 0.84f, new(0.34f, 1.14f, 0.35f), new(0.04f, 0.5f, 0.24f), 0.3f, 0.3f),            // 11 classic motorbike
        new(new(0.08f, 1.66f, 0), new(0.46f, 1.78f, 0.1f), new(0.2f, 1.0f, 0.41f), 0.08f, 0.9f),        // 12 police horse (Gde.Countryside.Horses)
        // somebody along on the luggage rack: feet dangling, hands at the waist of the rider
        new(new(-0.64f, 0.92f, 0), new(-0.4f, 1.12f, 0.15f), new(-0.46f, 0.42f, 0.2f), 0.1f, 0.15f), // 13 rack
        // on a chair in a cab, the hip above the middle of the vehicle: moved to the place itself when drawn
        new(new(0, ChairHip, 0), new(0.42f, 0.98f, 0.17f), new(0.5f, 0.26f, 0.13f), -0.12f, 0.15f), // 14 at the wheel
        new(new(0, ChairHip, 0), new(0.37f, 0.84f, 0.17f), new(0.46f, 0.24f, 0.12f), -0.16f, 0.12f), // 15 riding along
        // astride a saddle, as on a quad
        new(new(0, SaddleHip, 0), new(0.5f, 1.14f, 0.3f), new(0.22f, 0.5f, 0.34f), 0.3f, 0.45f),   // 16 quad rider
        new(new(0, SaddleHip, 0), new(0.26f, 1.14f, 0.14f), new(0.02f, 0.52f, 0.36f), 0.12f, 0.45f), // 17 pillion
        // standing on a paddle board, both hands out in front
        new(new(0, 1.03f, 0), new(0.34f, 1.12f, 0.12f), new(0.02f, 0.1f, 0.17f), 0.12f, 0.12f, Stands: true), // 18 paddle board
    ];

    public const int Horse = 12, Rack = 13, Wheel = 14, Chair = 15, Saddle = 16, Pillion = 17, Paddle = 18;
    public const float ChairHip = 0.62f, SaddleHip = 0.98f;
    /// <summary>Who sits in a cab is drawn a size smaller: the low-poly bodies are roomier inside than real ones.</summary>
    public const float CabScale = 0.87f;
    public static int Count => All.Length;
    public static RideSeat Of(int seat) => All[seat];

    /// <summary>The seat of a two wheeled model of the vehicle register.</summary>
    public static int For(string model) => model switch
    {
        "herenfiets" => 1,
        "racefiets" => 2,
        "mtb" => 3,
        "fatbike" => 4,
        "bakfiets" => 5,
        "brommer" or "deelstep" => 6,
        "snorscooter" => 7,
        "pruttelaar" => 8,
        "stormvogel" => 9,
        "knetter" or "dwarsligger" or "landloper" => 10,
        "klassieker" => 11,
        "politiepaard" => Horse,
        _ => 0,
    };

    /// <summary>Who rides this wears a helmet.</summary>
    public static bool Helmet(int seat) => seat is >= 7 and < Horse;

    /// <summary>The height of the hip of the pose of a seat in a vehicle.</summary>
    public static float HipOf(int seat) => All[seat].Hip.Y;

    /// <summary>How large the figure of a seat is drawn: smaller in a cab or a boat, full size out in the open.</summary>
    public static float ScaleOf(int seat) => seat is >= Wheel and not Paddle ? CabScale : 1;
}
