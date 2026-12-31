namespace Gde.Anim;

/// <summary>
/// Every clip a rig is baked with, in the row order of the pose texture: first the 33 of game/models/mensen in manifest
/// order, then the poses the JavaScript game made at run time (modularpeople.js), baked once so instancing keeps them.
/// </summary>
public enum Clip
{
    Idle, IdleNeutral, Walk, Run, Wave, Interact, TalkLoop, Sprint, Jog, WalkFormal, CrouchIdle, CrouchFwd, JumpStart, JumpLoop, JumpLand,
    SitEnter, Sit, SitTalk, SitExit, Driving, SwimFwd, SwimIdle, PickUp, Push, HitChest, HitHead, Death, Dance, UalInteract, PunchJab, PunchCross,
    PistolIdle, PistolShoot,
    // baked poses
    TalkGesture, Phone, PhoneLeft, Drink, DrinkLeft, Eat, EatLeft, Bag, BagLeft, CarryFront, CarryUp, CarryLow, Stick, Rollator, Aim,
    Wheel, Passenger, Ride, Photo, Clap, HandsUp, Read, ReadProne, GroundLean, GroundHug, Umbrella, Kick, Nod, Shake, Shrug, Point, Laugh, Punch, Hug, Behind,
}

public static class Clips
{
    public const int Source = (int)Clip.TalkGesture;
    public static readonly int Count = Enum.GetValues<Clip>().Length;

    /// <summary>Names in the model files, index is <see cref="Clip"/> below <see cref="Source"/>.</summary>
    public static readonly string[] SourceNames =
    [
        "Idle", "Idle_Neutral", "Walk", "Run", "Wave", "Interact", "UAL_Idle_Talking_Loop", "UAL_Sprint_Loop", "UAL_Jog_Fwd_Loop",
        "UAL_Walk_Formal_Loop", "UAL_Crouch_Idle_Loop", "UAL_Crouch_Fwd_Loop", "UAL_Jump_Start", "UAL_Jump_Loop", "UAL_Jump_Land",
        "UAL_Sitting_Enter", "UAL_Sitting_Idle_Loop", "UAL_Sitting_Talking_Loop", "UAL_Sitting_Exit", "UAL_Driving_Loop",
        "UAL_Swim_Fwd_Loop", "UAL_Swim_Idle_Loop", "UAL_PickUp_Table", "UAL_Push_Loop", "UAL_Hit_Chest", "UAL_Hit_Head", "UAL_Death01",
        "UAL_Dance_Loop", "UAL_Interact", "UAL_Punch_Jab", "UAL_Punch_Cross", "UAL_Pistol_Idle_Loop", "UAL_Pistol_Shoot",
    ];
}
