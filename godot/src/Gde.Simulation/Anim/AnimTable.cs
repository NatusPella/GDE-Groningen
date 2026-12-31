namespace Gde.Anim;

// game/js/animstate.js and animovergangen.js: the order of the states and of the actions is that of the JavaScript game.
public enum AnimState : byte
{
    Idle, Locomotion, Sprint, Start, Stop, Turn, Jump, Fall, Land, Swim, Climb, Sit, Drive, Ride, Enter, Exit, Knockdown, GetUp, Emote,
    Cutscene, Crouch, Interact, PickUp, Push,
}

public enum UpperAction : byte { None, Carry, Phone, Talk, Gesture, Wave, Drink, Eat, Aim, Bag, Stick, Rollator, Photo, Clap, HandsUp, Read, Umbrella, Nod, Shake, Shrug, Point, Laugh, Punch, Hug, Behind }

public enum VehicleSeat : byte { None, Car, Bike }

public enum InteractKind : byte { None, Open, PickUp }

public enum BlendCurve : byte { Linear, Smooth, EaseOut }

/// <summary>What one person is doing right now; the input of the state machine.</summary>
public struct AnimParams
{
    public float Speed, Turn, VerticalSpeed;
    public bool Airborne, Jump, Water, Climbing, Seated, Cutscene, Knocked, Down, Emote, Crouch, Push, Talk;
    public VehicleSeat Vehicle;
    public InteractKind Interact;
}

public readonly record struct StateSpec(bool Loops, float Duration, bool AllowsUpper);

public readonly record struct Transition(AnimState? From, AnimState To, Func<AnimParams, Animator, bool> When, float Fade);

public static class AnimTable
{
    /// <summary>From this share of the get-up clip on, walking may break it off (#1520).</summary>
    public const float GetUpAbortFrom = 0.55f;

    public static readonly StateSpec[] States =
    [
        new(true, 0, true), new(true, 0, true), new(true, 0, false), new(false, 0.35f, true), new(false, 0.4f, true), new(false, 0.5f, true),
        new(false, 0.3f, false), new(true, 0, false), new(false, 0.3f, false), new(true, 0, false), new(true, 0, false), new(true, 0, true),
        new(true, 0, false), new(true, 0, false), new(false, 0.8f, false), new(false, 0.8f, false), new(false, 2.4f, false),
        new(false, 1.2f, false), new(false, 1.8f, false), new(true, 0, true), new(true, 0, false), new(false, 0.9f, false),
        new(false, 1.1f, false), new(true, 0, false),
    ];

    /// <summary>From top to bottom, the first that fits wins. Without From: from every state but the target.</summary>
    public static readonly Transition[] Transitions = Build();

    private static Transition[] Build()
    {
        static Transition T(AnimState? from, AnimState to, Func<AnimParams, Animator, bool> when, float fade) => new(from, to, when, fade);
        AnimState? any = null;
        return
        [
            T(any, AnimState.Cutscene, static (p, _) => p.Cutscene, 0),
            T(AnimState.Cutscene, AnimState.Idle, static (p, _) => !p.Cutscene, 0.3f),
            T(any, AnimState.Knockdown, static (p, _) => p.Knocked && !p.Down, 0.12f),
            T(AnimState.Knockdown, AnimState.GetUp, static (p, s) => s.Done && !p.Knocked, 0.3f),
            T(AnimState.GetUp, AnimState.Idle, static (_, s) => s.Done, 0.3f),
            T(AnimState.GetUp, AnimState.Start, static (p, s) => p.Speed > 0.3f && s.Time >= GetUpAbortFrom * 1.2f, 0.2f),
            T(any, AnimState.Enter, static (p, s) => p.Vehicle != VehicleSeat.None && !s.InVehicle && !p.Seated, 0.2f),
            T(AnimState.Enter, AnimState.Drive, static (p, s) => s.Done && p.Vehicle == VehicleSeat.Car, 0.25f),
            T(AnimState.Enter, AnimState.Ride, static (p, s) => s.Done && p.Vehicle == VehicleSeat.Bike, 0.25f),
            T(AnimState.Enter, AnimState.Exit, static (p, _) => p.Vehicle == VehicleSeat.None, 0.2f),
            T(AnimState.Drive, AnimState.Exit, static (p, _) => p.Vehicle == VehicleSeat.None, 0.2f),
            T(AnimState.Ride, AnimState.Exit, static (p, _) => p.Vehicle == VehicleSeat.None, 0.2f),
            T(AnimState.Exit, AnimState.Idle, static (_, s) => s.Done, 0.3f),
            T(any, AnimState.Swim, static (p, _) => p.Water && p.Vehicle == VehicleSeat.None, 0.35f),
            T(AnimState.Swim, AnimState.Climb, static (p, _) => p.Climbing, 0.25f),
            T(AnimState.Swim, AnimState.Idle, static (p, _) => !p.Water, 0.35f),
            T(any, AnimState.Climb, static (p, _) => p.Climbing && !p.Water, 0.25f),
            T(AnimState.Climb, AnimState.Idle, static (p, _) => !p.Climbing, 0.3f),
            T(any, AnimState.Sit, static (p, _) => p.Seated && p.Vehicle == VehicleSeat.None, 0.5f),
            T(AnimState.Sit, AnimState.Idle, static (p, _) => !p.Seated, 0.5f),
            T(any, AnimState.Jump, static (p, _) => p.Jump && !p.Airborne, 0.08f),
            T(AnimState.Jump, AnimState.Fall, static (_, s) => s.Done, 0.15f),
            T(any, AnimState.Fall, static (p, _) => p.Airborne && p.VerticalSpeed < -2.5f, 0.2f),
            T(AnimState.Fall, AnimState.Land, static (p, _) => !p.Airborne, 0.06f),
            T(AnimState.Land, AnimState.Locomotion, static (p, s) => s.Done && p.Speed > 0.3f, 0.2f),
            T(AnimState.Land, AnimState.Idle, static (_, s) => s.Done, 0.2f),
            T(any, AnimState.Crouch, static (p, _) => p.Crouch && !p.Airborne && p.Vehicle == VehicleSeat.None && !p.Seated && !p.Water && !p.Climbing, 0.15f),
            T(AnimState.Crouch, AnimState.Idle, static (p, _) => !p.Crouch, 0.2f),
            T(any, AnimState.Interact, static (p, _) => p.Interact == InteractKind.Open && p.Speed < 0.3f && !p.Airborne && p.Vehicle == VehicleSeat.None, 0.12f),
            T(AnimState.Interact, AnimState.Idle, static (_, s) => s.Done, 0.2f),
            T(any, AnimState.PickUp, static (p, _) => p.Interact == InteractKind.PickUp && p.Speed < 0.3f && !p.Airborne && p.Vehicle == VehicleSeat.None, 0.12f),
            T(AnimState.PickUp, AnimState.Idle, static (_, s) => s.Done, 0.2f),
            T(any, AnimState.Push, static (p, _) => p.Push && !p.Airborne && p.Vehicle == VehicleSeat.None && !p.Water && !p.Climbing, 0.15f),
            T(AnimState.Push, AnimState.Idle, static (p, _) => !p.Push, 0.2f),
            T(any, AnimState.Emote, static (p, _) => p.Emote && p.Speed < 0.3f, 0.2f),
            T(AnimState.Emote, AnimState.Idle, static (_, s) => s.Done, 0.2f),
            T(AnimState.Locomotion, AnimState.Sprint, static (p, _) => p.Speed > 6.5f, 0.2f),
            T(AnimState.Sprint, AnimState.Locomotion, static (p, _) => p.Speed < 6.0f, 0.2f),
            T(AnimState.Idle, AnimState.Start, static (p, _) => p.Speed > 0.3f, 0.12f),
            T(AnimState.Start, AnimState.Locomotion, static (p, s) => s.Done || p.Speed > 2, 0.18f),
            T(AnimState.Start, AnimState.Idle, static (p, _) => p.Speed < 0.1f, 0.2f),
            T(AnimState.Locomotion, AnimState.Stop, static (p, _) => p.Speed < 0.15f, 0.15f),
            T(AnimState.Stop, AnimState.Idle, static (_, s) => s.Done, 0.2f),
            T(AnimState.Stop, AnimState.Locomotion, static (p, _) => p.Speed > 0.4f, 0.2f),
            T(AnimState.Idle, AnimState.Turn, static (p, _) => Math.Abs(p.Turn) > 1.2f && p.Speed < 0.3f, 0.15f),
            T(AnimState.Turn, AnimState.Idle, static (_, s) => s.Done, 0.2f),
            T(AnimState.Turn, AnimState.Start, static (p, _) => p.Speed > 0.3f, 0.15f),
        ];
    }

    public readonly record struct ActionSpec(int Priority, float FadeIn, float FadeOut, AnimState[]? Bases);

    private static readonly AnimState[] Moving = [AnimState.Idle, AnimState.Locomotion, AnimState.Sprint, AnimState.Start, AnimState.Stop, AnimState.Turn, AnimState.Land];
    private static readonly AnimState[] Calm = [AnimState.Idle, AnimState.Locomotion, AnimState.Start, AnimState.Stop, AnimState.Turn, AnimState.Sit];

    /// <summary>Index is <see cref="UpperAction"/>; without bases the states that allow an upper layer.</summary>
    public static readonly ActionSpec[] Actions =
    [
        default, new(4, 0.4f, 0.4f, [.. Moving, AnimState.Sit]), new(2, 0.45f, 0.45f, Calm), new(0, 0.25f, 0.25f, null), new(1, 0.25f, 0.25f, null),
        new(3, 0.2f, 0.3f, Calm), new(3, 0.5f, 0.5f, Calm), new(3, 0.5f, 0.5f, Calm), new(5, 0.12f, 0.2f, Moving), new(1, 0.4f, 0.4f, Moving),
        new(2, 0.5f, 0.5f, Moving), new(4, 0.6f, 0.6f, Moving), new(3, 0.3f, 0.3f, Calm), new(3, 0.25f, 0.25f, Calm),
        new(4, 0.25f, 0.25f, Calm), new(2, 0.4f, 0.4f, Calm), new(1, 0.4f, 0.4f, Moving),
        // the gestures of the films
        new(3, 0.15f, 0.25f, Calm), new(3, 0.15f, 0.25f, Calm), new(3, 0.3f, 0.35f, Calm), new(3, 0.25f, 0.3f, Calm), new(3, 0.2f, 0.3f, Calm),
        new(4, 0.12f, 0.25f, Calm), new(4, 0.35f, 0.5f, Calm), new(3, 0.3f, 0.3f, Moving),
    ];

    public static bool Allows(UpperAction action, AnimState state) =>
        action == UpperAction.None || (Actions[(int)action].Bases is { } bases ? Array.IndexOf(bases, state) >= 0 : States[(int)state].AllowsUpper);

    public static BlendCurve CurveOf(AnimState from, AnimState to)
    {
        if (to == AnimState.Cutscene) return BlendCurve.Linear;
        if (to == AnimState.Idle && from is AnimState.Cutscene or AnimState.GetUp or AnimState.Exit) return BlendCurve.Smooth;
        if (from is AnimState.Knockdown or AnimState.Sit or AnimState.Swim or AnimState.Climb) return BlendCurve.Smooth;
        return to is AnimState.Jump or AnimState.Fall or AnimState.Land or AnimState.Knockdown or AnimState.Interact or AnimState.PickUp
            or AnimState.Push or AnimState.Crouch or AnimState.Emote or AnimState.Turn ? BlendCurve.EaseOut : BlendCurve.Smooth;
    }

    public static float Curve(BlendCurve curve, float k)
    {
        k = Math.Clamp(k, 0, 1);
        return curve switch { BlendCurve.Linear => k, BlendCurve.EaseOut => 1 - (1 - k) * (1 - k), _ => k * k * (3 - 2 * k) };
    }
}
