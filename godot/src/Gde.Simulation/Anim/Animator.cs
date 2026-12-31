namespace Gde.Anim;

/// <summary>One clip in the mix: where in its loop (0..1) and how much.</summary>
public readonly record struct ClipSample(Clip Clip, float Phase, float Weight);

/// <summary>The lengths and natural speeds of one rig, which the mix needs.</summary>
public sealed record ClipTimes(float[] Seconds, float WalkSpeed, float RunSpeed, float WalkContact, float RunContact);

/// <summary>
/// The animation of one person (ADR 0051): the state machine, the walking blend space, one upper body action and a
/// one-shot blow or hit on top. Pure and without allocations per step; every client runs it on what it already knows of a
/// person, so nothing about it goes over the network.
/// </summary>
public sealed class Animator
{
    public const int MaxSamples = 10;

    public AnimState State { get; private set; }
    public AnimState Previous { get; private set; }
    /// <summary>Seconds in the state.</summary>
    public float Time { get; private set; }
    public bool Done { get; private set; }
    public bool InVehicle { get; private set; }
    public float Fade { get; private set; }
    public float Mix { get; private set; } = 1;
    public UpperAction Upper { get; private set; }
    public UpperAction UpperPrevious { get; private set; }
    public float UpperWeight { get; private set; } = 1;
    /// <summary>Which idle of the two, the writing hand, and how a load is carried: from the person's seed.</summary>
    public Clip IdleClip = Clip.Idle, Carry = Clip.CarryFront;
    public bool LeftHanded;

    private float _upperFade = 0.25f, _lease = float.PositiveInfinity, _upperClock;
    private float _walk, _run, _clock, _previousTime;
    private float _phase, _sprint, _ride;
    private Clip _strike;
    private float _strikeTime, _strikeLength;

    public Animator(float offset = 0) => _clock = offset;

    public float Phase => _phase;

    /// <summary>During a fall and the first part of getting up the person cannot walk.</summary>
    public bool MoveLocked => State == AnimState.Knockdown || (State == AnimState.GetUp && Time < AnimTable.GetUpAbortFrom * 1.2f);

    /// <summary>A blow, a shot or being hit: once, over the upper body.</summary>
    public void Strike(Clip clip, float seconds) => (_strike, _strikeTime, _strikeLength) = (clip, 0, seconds);

    public bool Striking => _strikeTime < _strikeLength;

    /// <summary>Asks for an upper body action; refused when the state forbids it or a stronger one runs. A lease runs out by itself.</summary>
    public bool Request(UpperAction action, float lease = float.PositiveInfinity)
    {
        if (action == UpperAction.None || !AnimTable.Allows(action, State)) return false;
        if (action == Upper)
        {
            _lease = lease;
            return true;
        }
        if (Upper != UpperAction.None && AnimTable.Actions[(int)Upper].Priority > AnimTable.Actions[(int)action].Priority) return false;
        SwitchUpper(action);
        _lease = lease;
        return true;
    }

    public void Release(UpperAction action = UpperAction.None)
    {
        if (Upper != UpperAction.None && (action == UpperAction.None || Upper == action)) SwitchUpper(UpperAction.None);
    }

    private void SwitchUpper(UpperAction action)
    {
        if (action == Upper) return;
        (UpperPrevious, Upper, UpperWeight, _lease) = (Upper, action, 0, float.PositiveInfinity);
        var spec = AnimTable.Actions[(int)(action != UpperAction.None ? action : UpperPrevious)];
        _upperFade = Math.Max(0.05f, action != UpperAction.None ? spec.FadeIn : spec.FadeOut);
        if (action != UpperAction.None) _upperClock = 0;
    }

    /// <summary>Puts someone in a state at once, for who appears already sitting or lying.</summary>
    public void Force(AnimState state)
    {
        (State, Previous, Mix, Fade, Done) = (state, state, 1, 0, false);
        Time = AnimTable.States[(int)state] is { Loops: false, Duration: var d } ? d : 0;
        InVehicle = state is AnimState.Drive or AnimState.Ride;
    }

    public bool Step(in AnimParams p, float delta, ClipTimes rig)
    {
        var step = Math.Clamp(delta, 0, 0.25f);
        Time += step;
        _clock += step;
        _upperClock += step;
        if (_strikeTime < _strikeLength) _strikeTime += step;
        var spec = AnimTable.States[(int)State];
        Done = !spec.Loops && Time >= spec.Duration;
        Mix = Fade > 0 ? Math.Min(1, Mix + step / Fade) : 1;

        // walking and running share one phase, at the pace of the ground covered
        var moving = Math.Clamp(p.Speed / 1.4f, 0, 1);
        var fast = Math.Clamp((p.Speed - 1.4f) / 3.1f, 0, 1);
        _walk = Toward(_walk, moving, step, 0.25f);
        _run = Toward(_run, fast, step, 0.3f);
        _sprint = Math.Clamp((p.Speed - 4.5f) / 3f, 0, 1);
        var walkDur = rig.Seconds[(int)Clip.Walk];
        var runDur = rig.Seconds[(int)Clip.Run];
        var cycle = walkDur + (runDur - walkDur) * _run;
        var rate = p.Speed > 0.05f ? Math.Clamp(p.Speed / (rig.WalkSpeed + (rig.RunSpeed - rig.WalkSpeed) * _run), 0.5f, 1.8f) : 0;
        _phase = (_phase + step / cycle * rate) % 1;
        // one turn of the cranks per 5.4 m
        if (p.Vehicle == VehicleSeat.Bike) _ride = (_ride + step * p.Speed * 1.17f / MathF.Tau) % 1;

        UpperWeight = Math.Min(1, UpperWeight + step / _upperFade);
        if (Upper != UpperAction.None && (_lease -= step) <= 0) SwitchUpper(UpperAction.None);

        foreach (var t in AnimTable.Transitions)
        {
            if (t.From is { } from ? from != State : t.To == State) continue;
            if (!t.When(p, this)) continue;
            _previousTime = Time;
            (Previous, State, Fade, Mix, Time, Done) = (State, t.To, t.Fade, t.Fade > 0 ? 0 : 1, 0, false);
            if (Upper != UpperAction.None && !AnimTable.Allows(Upper, State)) SwitchUpper(UpperAction.None);
            if (State is AnimState.Drive or AnimState.Ride) InVehicle = true;
            else if (State is AnimState.Exit or AnimState.Idle or AnimState.Knockdown or AnimState.Swim) InVehicle = false;
            return true;
        }
        return false;
    }

    private static float Toward(float value, float target, float step, float seconds) =>
        value < target ? Math.Min(target, value + step / seconds) : Math.Max(target, value - step / seconds);

    /// <summary>The clips of the whole body now; the weights add up to 1. Returns how many were written.</summary>
    public int Sample(Span<ClipSample> into, in AnimParams p, ClipTimes rig)
    {
        var n = 0;
        var k = Mix >= 1 ? 1 : AnimTable.Curve(AnimTable.CurveOf(Previous, State), Mix);
        Add(into, ref n, State, Time, k, p, rig);
        // the pose left behind stands still while it fades
        if (k < 1) Add(into, ref n, Previous, _previousTime, 1 - k, p, rig);
        return n;
    }

    private void Add(Span<ClipSample> into, ref int n, AnimState state, float time, float weight, in AnimParams p, ClipTimes rig)
    {
        if (weight <= 0) return;
        switch (state)
        {
            case AnimState.Idle or AnimState.Locomotion or AnimState.Sprint or AnimState.Start or AnimState.Stop or AnimState.Turn or AnimState.Cutscene:
                Put(into, ref n, IdleClip, Loop(_clock, IdleClip, rig), (1 - _walk) * weight);
                Put(into, ref n, Clip.Walk, _phase, _walk * (1 - _run) * weight);
                var offset = rig.RunContact - rig.WalkContact;
                Put(into, ref n, Clip.Run, (_phase + offset + 1) % 1, _walk * _run * (1 - _sprint) * weight);
                Put(into, ref n, Clip.Sprint, _phase, _walk * _run * _sprint * weight);
                return;
            case AnimState.Ride:
                Put(into, ref n, Clip.Ride, _ride, weight);
                return;
        }
        var clip = ClipOf(state, p);
        var spec = AnimTable.States[(int)state];
        var seconds = rig.Seconds[(int)clip];
        var phase = spec.Loops ? Loop(time, clip, rig) : Math.Min(0.999f, time / Math.Max(seconds, spec.Duration));
        Put(into, ref n, clip, phase, weight);
    }

    private static Clip ClipOf(AnimState state, in AnimParams p) => state switch
    {
        AnimState.Sit => p.Talk ? Clip.SitTalk : Clip.Sit,
        AnimState.Enter => Clip.SitEnter,
        AnimState.Exit or AnimState.GetUp => Clip.SitExit,
        AnimState.Drive => Clip.Wheel,
        AnimState.Swim => p.Speed > 0.4f ? Clip.SwimFwd : Clip.SwimIdle,
        AnimState.Jump => Clip.JumpStart,
        AnimState.Fall => Clip.JumpLoop,
        AnimState.Land => Clip.JumpLand,
        AnimState.Climb or AnimState.Push => Clip.Push,
        AnimState.Knockdown => Clip.Death,
        AnimState.Emote => Clip.Wave,
        AnimState.Crouch => p.Speed > 0.3f ? Clip.CrouchFwd : Clip.CrouchIdle,
        AnimState.Interact => Clip.UalInteract,
        AnimState.PickUp => Clip.PickUp,
        _ => Clip.Idle,
    };

    private static float Loop(float time, Clip clip, ClipTimes rig)
    {
        var phase = time / rig.Seconds[(int)clip];
        return phase - MathF.Floor(phase);
    }

    private static void Put(Span<ClipSample> into, ref int n, Clip clip, float phase, float weight)
    {
        if (weight <= 0.001f || n >= into.Length) return;
        into[n++] = new ClipSample(clip, phase, weight);
    }

    /// <summary>What lies over the upper body: a blow wins over the action. Weight 0 is nothing.</summary>
    public ClipSample SampleUpper(ClipTimes rig)
    {
        if (Striking && State is not (AnimState.Knockdown or AnimState.GetUp or AnimState.Swim))
        {
            var w = Math.Min(1, Math.Min(_strikeTime / 0.08f, (_strikeLength - _strikeTime) / 0.12f));
            return new ClipSample(_strike, Math.Min(0.999f, _strikeTime / _strikeLength), Math.Max(0, w));
        }
        var current = Upper != UpperAction.None && AnimTable.Allows(Upper, State) ? UpperWeight : 0;
        var previous = UpperPrevious != UpperAction.None && AnimTable.Allows(UpperPrevious, State) ? 1 - UpperWeight : 0;
        // one slot: the old action fades out to nothing before the new one comes up
        var (action, weight) = previous > current ? (UpperPrevious, previous - current) : (Upper, current - previous);
        if (action == UpperAction.None || weight <= 0) return default;
        var clip = ClipOf(action);
        return new ClipSample(clip, Loop(_upperClock, clip, rig), AnimTable.Curve(BlendCurve.Smooth, weight));
    }

    private Clip ClipOf(UpperAction action) => action switch
    {
        UpperAction.Carry => Carry,
        UpperAction.Phone => LeftHanded ? Clip.PhoneLeft : Clip.Phone,
        UpperAction.Talk or UpperAction.Gesture => Clip.TalkGesture,
        UpperAction.Wave => Clip.Wave,
        UpperAction.Drink => LeftHanded ? Clip.DrinkLeft : Clip.Drink,
        UpperAction.Eat => LeftHanded ? Clip.EatLeft : Clip.Eat,
        UpperAction.Aim => Clip.Aim,
        UpperAction.Bag => LeftHanded ? Clip.BagLeft : Clip.Bag,
        UpperAction.Stick => Clip.Stick,
        UpperAction.Rollator => Clip.Rollator,
        UpperAction.Umbrella => Clip.Umbrella,
        UpperAction.Photo => Clip.Photo,
        UpperAction.Clap => Clip.Clap,
        UpperAction.HandsUp => Clip.HandsUp,
        UpperAction.Read => Clip.Read,
        UpperAction.Nod => Clip.Nod,
        UpperAction.Shake => Clip.Shake,
        UpperAction.Shrug => Clip.Shrug,
        UpperAction.Point => Clip.Point,
        UpperAction.Laugh => Clip.Laugh,
        UpperAction.Punch => Clip.Punch,
        UpperAction.Hug => Clip.Hug,
        UpperAction.Behind => Clip.Behind,
        _ => Clip.Idle,
    };
}
