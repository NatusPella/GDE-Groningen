using Gde.Core;

namespace Gde.Pedestrians;

// there are no minors in this game (owner's decision 19-12, game/js/leeftijd.js)
public enum AgeGroup : byte { Student, Adult, Elderly }

public enum Role : byte { Walker, Companion, Group, Nightlife, Vignette }

public enum Mood : byte { Walk, Stand, Flee, Cower, Film, Gawk, Angry, Call, Down }

/// <summary>What the body is doing, for animation.</summary>
public enum Pose : byte
{
    None, Talk, Phone, Call, Drink, Eat, Wait, LookAround, Angry, Crouch, Wave, Down,
    Sit, Music, Gesture, Photo, Clap, Vend, HandOver, Frisbee, Read, Sing, HandsUp, Watch, ReadProne, SitGround, RestRollator,
}

/// <summary>Read-only picture of one walker, for presentation and networking.</summary>
public readonly record struct PedestrianView(
    EntityId Id, double X, double Y, double Heading, double Speed,
    Mood Mood, Pose Pose, Role Role, AgeGroup Age, int LookSeed, TextKey? Line, Gear Gear = Gear.None);
