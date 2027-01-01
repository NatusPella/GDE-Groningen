using Gde.Core;

namespace Gde.Vehicles;

/// <summary>
/// Where the limbs of somebody getting in or out are, in the world: the figure is posed to reach these points. A hand
/// on a handle stays on it while the door swings, a foot that carries weight does not move. Height is of the sole for a
/// foot, of the palm for a hand. Cab is how far into the seat, 0 outside to 1 seated (the figure shrinks to fit).
/// </summary>
public readonly record struct BoardBody(WorldPos Hip, double Lean, WorldPos FootL, WorldPos FootR, WorldPos HandL, WorldPos HandR, double Cab);

/// <summary>Where a rider touches a two wheeler, in metres of the vehicle; the game takes it from the seat of the figure.</summary>
public readonly record struct SaddlePoints(double HipAlong, double HipUp, double GripAlong, double GripUp, double GripHalf, double FootAlong, double FootUp, double FootHalf);

/// <summary>The keyframes of getting in and out (#1533): per kind of vehicle, from the side of the door that is used.</summary>
public static class BoardRig
{
    /// <summary>How far a car door swings open; the drawn leaf uses the same angle.</summary>
    public const double Ajar = 1.15;

    /// <summary>The rear edge, the hinge and the side of the drawn door of a seat; the game knows them from the model.</summary>
    public static Func<VehicleSpec, int, (double Back, double Front, double Half)?>? Edges { get; set; }

    /// <summary>The saddle, grips and pedals of a two wheeler as it is drawn.</summary>
    public static Func<VehicleSpec, SaddlePoints>? Saddle { get; set; }

    private const double StandHip = 0.92, HandHang = 0.82, CabScale = 0.87;

    // a point of the vehicle: along the nose, to the right, above the ground
    private readonly record struct V(double A, double R, double U)
    {
        public static V Mix(V a, V b, double f) => new(a.A + (b.A - a.A) * f, a.R + (b.R - a.R) * f, a.U + (b.U - a.U) * f);
    }

    // one moment: where the figure's origin is, where it faces (from the nose, clockwise) and its limbs
    private readonly record struct Key(double Time, V Root, double Yaw, V Hip, double Lean, V FootL, V FootR, V HandL, V HandR, double Cab);

    private static Key Standing(double time, double along, double right, double yaw)
    {
        double ra = -Math.Sin(yaw), rr = Math.Cos(yaw);
        V At(double out_, double up) => new(along + ra * out_, right + rr * out_, up);
        return new(time, new(along, right, 0), yaw, new(along, right, StandHip), 0.05, At(-0.11, 0), At(0.11, 0), At(-0.27, HandHang), At(0.27, HandHang), 0);
    }

    // seated as the vehicle draws them, so that nothing jumps when the chain is over
    private static Key Seated(double time, VehicleSpec spec, int seat)
    {
        var places = Gde.Traffic.Occupants.Places(spec);
        var place = seat < places.Length ? places[seat] : new Gde.Traffic.CabSeat(0, 0, 0.6);
        double a = place.Along, r = place.Right, ground = place.Hip - 0.62 * CabScale;
        var wheel = seat == 0;
        var hand = new V(a + (wheel ? 0.42 : 0.37) * CabScale, r, ground + (wheel ? 0.98 : 0.84) * CabScale);
        return new(time, new(a, r, ground), 0, new(a, r, place.Hip), -0.12,
            new(a + 0.5 * CabScale, r - 0.11, ground + 0.19 * CabScale), new(a + 0.5 * CabScale, r + 0.11, ground + 0.19 * CabScale),
            hand with { R = r - 0.15 }, hand with { R = r + 0.15 }, 1);
    }

    /// <summary>A point on a door that stands open by <paramref name="swing"/>: so far behind the hinge, at this height.</summary>
    private static V OnDoor(double front, double half, int side, double behind, double up, double swing, double inward = 0)
    {
        var turn = Ajar * swing;
        var out_ = behind * Math.Sin(turn) - inward * Math.Cos(turn);
        var back = behind * Math.Cos(turn) + inward * Math.Sin(turn);
        return new(front - back, side * (half + out_), up);
    }

    // the hand on the side of the car, or the other one, of somebody who faces the nose beside a door of side s
    private static Key Reach(Key key, int side, bool inner, V to) =>
        (side < 0) == inner ? key with { HandR = to } : key with { HandL = to };

    private static Key Plant(Key key, int side, bool inner, V to) =>
        (side < 0) == inner ? key with { FootR = to } : key with { FootL = to };

    /// <summary>
    /// The body at <paramref name="k"/> of a phase, or null where the ordinary walking clips do (on the way there, and
    /// in the air). Also gives where the figure's origin and its facing are then.
    /// </summary>
    public static (BoardBody Body, WorldPos At, double Heading)? Body(BoardChain chain, BoardPhase phase, double k, BoardVehicle vehicle, int seat, DoorSpec door, double swing)
    {
        if (phase is not (BoardPhase.DoorOpen or BoardPhase.Grab or BoardPhase.GetIn or BoardPhase.GetOut or BoardPhase.DoorShut)) return null;
        var keys = door.Kind switch
        {
            BoardKind.Door => Car(chain, phase, vehicle.Spec, seat, door, swing),
            BoardKind.Climb or BoardKind.Cabin => Climb(chain, phase, vehicle.Spec, seat, door, swing),
            BoardKind.Step => Mount(chain, phase, vehicle.Spec, seat, door),
            BoardKind.Edge => Aboard(chain, phase, vehicle.Spec, seat, door),
            _ => null,
        };
        return keys is null ? null : Blend(keys, k, vehicle);
    }

    private static (BoardBody, WorldPos, double) Blend(Key[] keys, double k, BoardVehicle vehicle)
    {
        var i = 0;
        while (i < keys.Length - 2 && keys[i + 1].Time < k) i++;
        Key a = keys[i], b = keys[i + 1];
        var f = Math.Clamp((k - a.Time) / Math.Max(1e-6, b.Time - a.Time), 0, 1);
        f = f * f * (3 - 2 * f);
        WorldPos W(V p)
        {
            var at = vehicle.ToWorld((p.A, p.R));
            return at with { Height = vehicle.Position.Height + p.U };
        }
        // a foot that moves is lifted over what is in the way; one that does not stays planted
        V Step(V from, V to)
        {
            var p = V.Mix(from, to, f);
            var far = Math.Sqrt((to.A - from.A) * (to.A - from.A) + (to.R - from.R) * (to.R - from.R));
            return p with { U = p.U + Math.Min(0.16, far * 0.35) * Math.Sin(Math.PI * f) };
        }
        var body = new BoardBody(W(V.Mix(a.Hip, b.Hip, f)), a.Lean + (b.Lean - a.Lean) * f, W(Step(a.FootL, b.FootL)), W(Step(a.FootR, b.FootR)),
            W(V.Mix(a.HandL, b.HandL, f)), W(V.Mix(a.HandR, b.HandR, f)), a.Cab + (b.Cab - a.Cab) * f);
        var heading = vehicle.Heading + a.Yaw + Math.IEEERemainder(b.Yaw - a.Yaw, Math.Tau) * f;
        return (body, W(V.Mix(a.Root, b.Root, f)), heading);
    }

    private static (double Back, double Front, double Half) EdgesOf(VehicleSpec spec, int seat, DoorSpec door) =>
        Edges?.Invoke(spec, seat) ?? (door.Along - door.Width / 2, door.Along + door.Width / 2, door.Half);

    /// <summary>Where one stands to take the handle: just behind the rear edge, clear of the swinging door.</summary>
    public static (double Along, double Right) AtHandle(VehicleSpec spec, int seat, DoorSpec door)
    {
        var (back, _, half) = EdgesOf(spec, seat, door);
        return (back - 0.12, door.Side * (half + 0.5));
    }

    private static Key[] Car(BoardChain chain, BoardPhase phase, VehicleSpec spec, int seat, DoorSpec door, double swing)
    {
        var (back, front, half) = EdgesOf(spec, seat, door);
        int s = door.Side;
        var handle = front - back - 0.16;
        var high = door.Sill + 0.55;
        var (stand, out_) = AtHandle(spec, seat, door);
        var diagonal = -s * 0.75;
        V Handle(double open) => OnDoor(front, half, s, handle, high, open);
        V Pull(double open) => OnDoor(front, half, s, handle - 0.15, high - 0.02, open, 0.09);
        var seated = Seated(1, spec, seat);
        var mid = (back + front) / 2;
        var floor = door.Sill + 0.03;
        var roof = new V(mid + 0.1, s * (half - 0.16), door.Sill + 1.06);
        var sill = Math.Abs(seated.Hip.R);

        var atHandle = Reach(Standing(0, stand, out_, diagonal), s, true, Handle(0));
        var pulledBack = Reach(Standing(1, stand - 0.14, out_ + s * 0.12, diagonal), s, true, Handle(1));
        // beside the seat, facing the nose, one hand on the roof
        var beside = Reach(Standing(0, mid - 0.05, s * (half + 0.3), 0), s, true, roof);
        // the leg nearest the car first, into the footwell, and ducked under the roof
        var stepped = Plant(beside, s, true, new V(front - 0.28, s * (sill + 0.04), floor));
        stepped = stepped with { Root = new(mid, s * (half + 0.14), 0), Hip = new(mid - 0.05, s * (half + 0.06), 0.74), Lean = 0.55, Cab = 0.4 };
        // down on the seat, the other foot still on the street
        var sat = stepped with { Root = seated.Root, Hip = seated.Hip, Lean = 0.12, Cab = 0.85, HandL = seated.HandL, HandR = seated.HandR };
        sat = Reach(sat, s, true, s < 0 ? seated.HandR : seated.HandL);

        if (!chain.Exit)
        {
            if (phase == BoardPhase.DoorOpen)
                return [Standing(0, stand, out_, diagonal), atHandle with { Time = 0.4 }, Reach(pulledBack, s, true, Handle(swing)) with { Time = 1 }];
            if (phase == BoardPhase.Grab)
            {
                // both hands on whoever sits there, and pull them out past oneself
                var shoulders = new V(seated.Hip.A, s * (half - 0.05), seated.Hip.U + 0.45);
                var pull = new V(mid - 0.35, s * (half + 0.45), 1.15);
                var reach = Standing(0, mid - 0.1, s * (half + 0.34), diagonal * 2) with { Lean = 0.35 };
                var grabbed = reach with { Time = 0.45, HandL = shoulders with { A = shoulders.A - 0.14 }, HandR = shoulders with { A = shoulders.A + 0.14 } };
                var tug = Standing(1, mid - 0.5, s * (half + 0.55), diagonal) with { Lean = -0.15, HandL = pull with { A = pull.A - 0.14 }, HandR = pull with { A = pull.A + 0.14 } };
                return [pulledBack with { Time = 0 }, grabbed, tug];
            }
            if (phase == BoardPhase.GetIn)
                return [pulledBack with { Time = 0 }, beside with { Time = 0.3 }, stepped with { Time = 0.55 }, sat with { Time = 0.78 }, seated];
            // reach out for the door and pull it to
            var reaching = Reach(seated with { Lean = 0.05 }, s, false, Pull(1));
            return [seated with { Time = 0 }, reaching with { Time = 0.3 }, Reach(seated, s, false, Pull(swing)) with { Time = 0.85 }, seated];
        }

        var push = Reach(seated with { Lean = 0.05 }, s, false, Pull(swing));
        if (phase == BoardPhase.DoorOpen) return [seated with { Time = 0 }, Reach(seated, s, false, Pull(0)) with { Time = 0.3 }, push with { Time = 1 }];
        var up = Standing(1, mid - 0.15, s * (half + 0.4), 0);
        if (phase == BoardPhase.GetOut)
            return [seated with { Time = 0 }, sat with { Time = 0.3, HandL = seated.HandL, HandR = seated.HandR },
                stepped with { Time = 0.55 }, beside with { Time = 0.75 }, up];
        // turn round and push the door shut
        var turned = Reach(Standing(0.3, stand - 0.1, out_ + s * 0.14, diagonal), s, true, Handle(1));
        var shut = Reach(Standing(0.85, stand + 0.06, out_ - s * 0.04, diagonal), s, true, Handle(0));
        return [up with { Time = 0 }, turned, Reach(shut, s, true, Handle(swing)), Reach(Standing(1, stand, out_, diagonal), s, true, Handle(0))];
    }

    // up a step into a cab, a cockpit: hands on the grab rails beside the opening, one foot after the other
    private static Key[] Climb(BoardChain chain, BoardPhase phase, VehicleSpec spec, int seat, DoorSpec door, double swing)
    {
        var (back, front, half) = EdgesOf(spec, seat, door);
        int s = door.Side;
        var into = -s * Math.PI / 2;
        var mid = (back + front) / 2;
        var sill = Math.Min(door.Sill, 1.25);
        var seated = Seated(1, spec, seat);
        var handle = front - back - 0.14;
        V Handle(double open) => OnDoor(front, half, s, handle, sill + 0.2, open);
        var ground = Standing(0, mid, s * (half + 0.45), into);
        V Rail(double along, double up) => new(along, s * (half + 0.02), up);
        var held = ground with { HandL = Rail(mid + s * 0.34, sill + 0.55), HandR = Rail(mid - s * 0.34, sill + 0.55), Lean = 0.15 };
        V left = new(mid + s * 0.12, s * (half + 0.14), sill * 0.48), right = new(mid - s * 0.14, s * (half - 0.04), sill);
        // the near foot on the step, then the other one on the floor of the cab
        var first = held with { FootL = left, Root = new(mid, s * (half + 0.3), sill * 0.2), Hip = new(mid, s * (half + 0.3), StandHip + sill * 0.3), Lean = 0.3 };
        var second = first with { FootR = right, Root = new(mid, s * (half + 0.05), sill * 0.75), Hip = new(mid, s * (half + 0.05), sill + 0.7), Lean = 0.5, Cab = 0.3,
            HandL = Rail(mid + s * 0.34, sill + 0.95), HandR = Rail(mid - s * 0.34, sill + 0.95) };
        var seatedHere = seated with { HandL = seated.HandL, HandR = seated.HandR };
        var turning = second with { FootL = right with { A = right.A + s * 0.3 }, Root = new(mid, s * (half - 0.2), sill), Hip = new(seated.Hip.A, s * (half - 0.25), seated.Hip.U + 0.15), Yaw = into / 2, Cab = 0.6 };
        var pulled = Reach(seated, s, false, Handle(swing));

        if (!chain.Exit)
        {
            if (phase == BoardPhase.DoorOpen)
                return [ground with { Time = 0 }, Reach(Standing(0.4, mid - 0.4, s * (half + 0.55), into), s, true, Handle(0)),
                    Reach(Standing(1, mid - 0.55, s * (half + 0.7), into), s, true, Handle(swing))];
            if (phase == BoardPhase.Grab)
            {
                var shoulders = new V(seated.Hip.A, s * (half - 0.05), seated.Hip.U + 0.45);
                return [Standing(0, mid - 0.55, s * (half + 0.7), into), first with { Time = 0.45, HandL = shoulders, HandR = shoulders with { A = shoulders.A + 0.2 } },
                    Standing(1, mid - 0.5, s * (half + 0.55), into) with { Lean = -0.2 }];
            }
            if (phase == BoardPhase.GetIn)
                return [Standing(0, mid - 0.55, s * (half + 0.7), into), held with { Time = 0.18 }, first with { Time = 0.4 }, second with { Time = 0.62 },
                    turning with { Time = 0.8 }, seatedHere];
            return [seated with { Time = 0 }, Reach(seated, s, false, Handle(1)) with { Time = 0.3 }, pulled with { Time = 0.85 }, seated];
        }

        if (phase == BoardPhase.DoorOpen) return [seated with { Time = 0 }, Reach(seated, s, false, Handle(0)) with { Time = 0.3 }, pulled with { Time = 1 }];
        // down backwards, facing the cab, as one climbs down
        if (phase == BoardPhase.GetOut)
            return [seated with { Time = 0 }, turning with { Time = 0.22 }, second with { Time = 0.42 }, first with { Time = 0.64 }, held with { Time = 0.85 }, ground with { Time = 1 }];
        // one step aside, so the door can pass, and push it to
        var aside = Standing(0.45, mid - 0.3, s * (half + 0.6), into);
        return [ground with { Time = 0 }, Reach(aside, s, true, Handle(1)), Reach(aside with { Time = 0.85 }, s, true, Handle(swing)),
            Reach(aside with { Time = 1 }, s, true, Handle(0))];
    }

    // on a two wheeler: hands on the grips, the far leg over the saddle, sit, feet up
    private static Key[] Mount(BoardChain chain, BoardPhase phase, VehicleSpec spec, int seat, DoorSpec door)
    {
        int s = door.Side;
        var p = Saddle?.Invoke(spec) ?? new SaddlePoints(-0.25, 1.0, 0.1, 1.07, 0.28, -0.05, 0.35, 0.14);
        var stands = Boarding.Stands(spec);
        var passenger = seat > 0;
        var along = passenger ? p.HipAlong - 0.35 : p.HipAlong;
        V Grip(double side) => passenger ? new(along + 0.3, side * 0.16, p.HipUp + 0.1) : new(p.GripAlong, side * p.GripHalf, p.GripUp);
        var beside = Standing(0, along, s * 0.45, 0) with { HandL = Grip(-1), HandR = Grip(1), Lean = 0.25 };
        var seatedKey = new Key(1, SeatRoot(spec, seat), 0, stands ? new(along, 0, StandHip + Boarding.BoardHeight) : new(along, 0, p.HipUp), stands ? 0.1 : 0.3,
            new(p.FootAlong, -p.FootHalf, p.FootUp), new(stands ? p.FootAlong - 0.28 : p.FootAlong, p.FootHalf, p.FootUp), Grip(-1), Grip(1), 0);
        // the leg over: up and back past the saddle to the ground on the other side
        var over = beside with { Root = new(along, s * 0.3, 0), Hip = new(along, s * 0.22, StandHip + 0.05), Lean = 0.55 };
        over = Plant(over, s, false, new V(along - 0.45, 0, p.HipUp + 0.06));
        var astride = beside with { Root = new(along, 0, 0), Hip = new(along, 0, stands ? StandHip : Math.Max(StandHip - 0.05, p.HipUp + 0.02)), Lean = 0.3 };
        astride = Plant(Plant(astride, s, false, new V(along, -s * 0.28, 0)), s, true, new V(along, s * 0.28, 0));
        Key[] on = stands
            ? [beside, Plant(beside, s, true, new V(p.FootAlong, 0, p.FootUp)) with { Time = 0.5 }, seatedKey]
            : [beside, over with { Time = 0.35 }, astride with { Time = 0.62 }, seatedKey with { Time = 1 }];
        if (phase is BoardPhase.DoorOpen or BoardPhase.DoorShut or BoardPhase.Grab) return chain.Exit == (phase == BoardPhase.DoorShut) ? [beside, beside with { Time = 1 }] : [seatedKey with { Time = 0 }, seatedKey];
        return chain.Exit ? Reversed(on) : on;
    }

    // over the gunwale of a boat: a hand on the rim, one foot in, then the other, and down
    private static Key[] Aboard(BoardChain chain, BoardPhase phase, VehicleSpec spec, int seat, DoorSpec door)
    {
        int s = door.Side;
        var half = door.Half;
        var sits = Seated(1, spec, seat);
        var a = sits.Hip.A;
        var rim = 0.5;
        var into = -s * Math.PI / 2;
        var bank = Standing(0, a, s * (half + 0.4), into);
        var hand = bank with { Lean = 0.6, Hip = bank.Hip with { U = 0.8 } };
        hand = Reach(hand, s, true, new V(a + 0.3, s * half, rim));
        var one = hand with { Root = new(a, s * (half + 0.1), 0), Hip = new(a, s * (half + 0.05), 0.85), Yaw = 0 };
        one = Plant(one, s, true, new V(a + 0.12, s * (half - 0.3), 0.12));
        var two = Plant(one, s, false, new V(a - 0.1, s * Math.Max(0, half - 0.55), 0.12));
        two = two with { Root = new(a, s * (half - 0.35), 0.05), Hip = new(a, s * (half - 0.35), 0.8), Lean = 0.4 };
        var down = sits with { Cab = 1, Root = SeatRoot(spec, seat) };
        Key[] on = [bank, hand with { Time = 0.25 }, one with { Time = 0.5 }, two with { Time = 0.75 }, down];
        if (phase is BoardPhase.DoorOpen or BoardPhase.DoorShut or BoardPhase.Grab) return [down with { Time = 0 }, down];
        return chain.Exit ? Reversed(on) : on;
    }

    // the origin of the seated figure, where the vehicle draws it
    private static V SeatRoot(VehicleSpec spec, int seat)
    {
        var at = Boarding.Seat(new BoardVehicle(0, spec, default, 0, 0), seat);
        return new(at.X, at.Y, at.Height);
    }

    private static Key[] Reversed(Key[] keys) => [.. keys.Reverse().Select(k => k with { Time = 1 - k.Time })];
}
