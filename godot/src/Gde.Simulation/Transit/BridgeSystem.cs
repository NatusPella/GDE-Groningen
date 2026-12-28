using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Transit;

public enum BridgeState : byte { Closed, Warn, Booms, Clear, Opening, Open, Closing, Up }

/// <summary>A movable bridge: the two ends of its span along the road.</summary>
public sealed record BridgeSpan(long Id, double Ax, double Ay, double Bx, double By, double HalfWidth, string Name = "", string Kind = "bascule", string Category = "");

/// <summary>A boat that may need a bridge. Heading in radians, x east and y south; speed in m/s.</summary>
public readonly record struct BoatPose(long Id, double X, double Y, double Heading, double Speed, double HalfLength, bool NeedsOpening);

/// <summary>What the picture and the traffic need: leaf 0..1, barriers 0..1.</summary>
public readonly record struct BridgeView(BridgeSpan Span, BridgeState State, double Open, double Boom)
{
    /// <summary>Traffic stops at the barriers.</summary>
    public bool StopTraffic => State != BridgeState.Closed;
    /// <summary>The deck is there to drive on.</summary>
    public bool Passable => State is not (BridgeState.Opening or BridgeState.Open or BridgeState.Closing);
    public bool BoatsGreen => State == BridgeState.Open;
}

public sealed record SoundHornCommand(PlayerId Player, BoatPose Boat) : ICommand;

public sealed record BridgeChanged(long Bridge, BridgeState State) : IEvent;

/// <summary>Movable bridges (game/js/movablebridges.js): a fixed cycle a chase or a race can count on.</summary>
public sealed class BridgeSystem : ISystem
{
    public const double WarnSeconds = 4, BoomSeconds = 4, ClearAbortSeconds = 40, RetrySeconds = 25, MoveSeconds = 9, HoldSeconds = 14;
    private const double HornReach = 60, AutoReach = 260, HeadingReach = 380, Margin = 5, MinSpeed = 0.6, StillReach = 45;
    private const double LateralPad = 6, PassPad = 8, MinOpenSeconds = 5, MaxOpenSeconds = 90, HullGraceSeconds = 45, TwinReach = 30;

    private sealed class Bridge(BridgeSpan span)
    {
        public readonly BridgeSpan Span = span;
        public readonly double X = (span.Ax + span.Bx) / 2, Y = (span.Ay + span.By) / 2;
        public readonly double Length = Math.Sqrt((span.Bx - span.Ax) * (span.Bx - span.Ax) + (span.By - span.Ay) * (span.By - span.Ay));
        public double Ux => (Span.Bx - Span.Ax) / Length;
        public double Uy => (Span.By - Span.Ay) / Length;
        public BridgeState State;
        public double T, Open, Boom, Cool;
        public bool Manual;
    }

    private readonly List<Bridge> _bridges = [];
    private readonly Dictionary<long, BoatPose> _boats = [];

    public BridgeSystem(IEnumerable<BridgeSpan> spans)
    {
        foreach (var span in spans)
        {
            var bridge = new Bridge(span);
            if (bridge.Length >= 3) _bridges.Add(bridge);
        }
    }

    public string Key => "transit.bridges";
    public int Count => _bridges.Count;
    public BridgeView View(int index) => new(_bridges[index].Span, _bridges[index].State, _bridges[index].Open, _bridges[index].Boom);

    /// <summary>Set by whoever owns vehicles and people: is anything besides boats on this span?</summary>
    public Func<BridgeSpan, bool>? SpanBusy { get; set; }

    /// <summary>Boats report every tick they move (also the boats of a timetable).</summary>
    public void Report(in BoatPose boat) => _boats[boat.Id] = boat;

    public void Remove(long boat)
    {
        _boats.Remove(boat);
        _brief.Remove(boat);
    }

    private readonly Dictionary<long, double> _brief = [];
    private readonly List<long> _gone = [];

    /// <summary>A boat of a race, without a vehicle: it is forgotten a moment after it stops reporting.</summary>
    public void ReportBriefly(in BoatPose boat)
    {
        _boats[boat.Id] = boat;
        _brief[boat.Id] = 1;
    }

    /// <summary>The nearest bridge the course of a boat crosses within <paramref name="reach"/> metres.</summary>
    public (double Metres, bool Open, double Seconds)? Ahead(double x, double y, double heading, double reach)
    {
        var pose = new BoatPose(0, x, y, heading, 1, 0, true);
        Bridge? found = null;
        var best = reach;
        foreach (var b in _bridges)
            if (Course(b, pose, out var edge, out var along) && Math.Abs(along) <= b.Length / 2 + LateralPad && edge < best && edge > -2)
                (best, found) = (edge, b);
        if (found is null) return null;
        var seconds = found.State switch
        {
            BridgeState.Open => 0,
            BridgeState.Warn => WarnSeconds - found.T + BoomSeconds + MoveSeconds,
            BridgeState.Booms => BoomSeconds - found.T + MoveSeconds,
            BridgeState.Opening => MoveSeconds - found.T,
            _ => WarnSeconds + BoomSeconds + MoveSeconds,
        };
        return (Math.Max(0, best), found.State == BridgeState.Open, Math.Max(0, seconds));
    }

    public bool OnSpan(int index, double x, double y, double pad = 1) => OnSpan(_bridges[index], x, y, pad);

    private static bool OnSpan(Bridge b, double x, double y, double pad)
    {
        double dx = x - b.Span.Ax, dy = y - b.Span.Ay;
        double s = dx * b.Ux + dy * b.Uy, o = -dx * b.Uy + dy * b.Ux;
        return s > -pad && s < b.Length + pad && Math.Abs(o) < b.Span.HalfWidth + pad;
    }

    // distance from the deck's edge, side of the deck, place along the span, speed towards the deck
    private static (double W, int Side, double S, double Toward) Frame(Bridge b, in BoatPose v)
    {
        double dx = v.X - b.X, dy = v.Y - b.Y, nx = -b.Uy, ny = b.Ux;
        var w = dx * nx + dy * ny;
        var side = w < 0 ? -1 : 1;
        var across = (Math.Cos(v.Heading) * nx + Math.Sin(v.Heading) * ny) * v.Speed;
        return (Math.Abs(w) - Math.Max(2, b.Span.HalfWidth), side, dx * b.Ux + dy * b.Uy, -side * across);
    }

    // where the boat's course crosses the span's line
    private static bool Course(Bridge b, in BoatPose v, out double edge, out double along)
    {
        edge = along = 0;
        var speed = Math.Abs(v.Speed);
        if (speed < MinSpeed) return false;
        var direction = v.Speed < 0 ? -1 : 1;
        double hx = Math.Cos(v.Heading) * direction, hy = Math.Sin(v.Heading) * direction, nx = -b.Uy, ny = b.Ux;
        var dn = hx * nx + hy * ny;
        if (Math.Abs(dn) < 0.05) return false;
        var d = -((v.X - b.X) * nx + (v.Y - b.Y) * ny) / dn;
        var half = Math.Max(2, b.Span.HalfWidth) / Math.Abs(dn);
        if (d < -half) return false;
        along = (v.X + hx * d - b.X) * b.Ux + (v.Y + hy * d - b.Y) * b.Uy;
        edge = d - half;
        return true;
    }

    private static bool Triggers(Bridge b, in BoatPose v)
    {
        const double lead = WarnSeconds + BoomSeconds + MoveSeconds + Margin;
        var f = Frame(b, v);
        var bow = Math.Min(60, v.HalfLength);
        var speed = Math.Abs(v.Speed);
        if (Course(b, v, out var edge, out var along) && Math.Abs(along) <= b.Length / 2 + LateralPad && edge <= HeadingReach && (edge - bow) / speed <= lead) return true;
        if (Math.Abs(f.S) > b.Length / 2 + LateralPad || f.W > AutoReach) return false;
        if (f.W <= 0) return true;
        if (speed < MinSpeed) return f.W < StillReach;
        return f.Toward > 0 && (f.W - bow) / f.Toward <= lead;
    }

    // still wanting through: it has asked and is not yet clear of the deck while moving away
    private static bool Holds(Bridge b, in BoatPose v)
    {
        var f = Frame(b, v);
        if (Math.Abs(v.Speed) < MinSpeed) return false; // lying still is moored, not waiting
        if (f.W > PassPad && f.Toward < 0) return false;
        return Triggers(b, v) || f.W <= PassPad;
    }

    private void Request(Bridge bridge, bool manual, SimContext context)
    {
        foreach (var b in _bridges)
        {
            if (b != bridge && Math.Sqrt((b.X - bridge.X) * (b.X - bridge.X) + (b.Y - bridge.Y) * (b.Y - bridge.Y)) >= TwinReach) continue;
            if (!manual && b.Cool > 0) continue;
            if (manual) b.Manual = true;
            switch (b.State)
            {
                case BridgeState.Closed: Change(b, BridgeState.Warn, 0, context); break;
                case BridgeState.Closing: Change(b, BridgeState.Opening, MoveSeconds * b.Open, context); break;
                case BridgeState.Up: Change(b, BridgeState.Booms, BoomSeconds * b.Boom, context); break;
            }
        }
    }

    private static void Change(Bridge b, BridgeState state, double t, SimContext context)
    {
        b.State = state;
        b.T = t;
        context.Publish(new BridgeChanged(b.Span.Id, state));
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not SoundHornCommand horn) return;
        var boat = horn.Boat;
        Bridge? ahead = null;
        var best = HornReach;
        foreach (var b in _bridges)
        {
            double dx = boat.X - b.X, dy = boat.Y - b.Y;
            if (Math.Abs(dx * b.Ux + dy * b.Uy) > b.Length / 2 + 2) continue;
            var across = Math.Abs(-dx * b.Uy + dy * b.Ux);
            if (across < best) (best, ahead) = (across, b);
        }
        if (ahead is null)
        {
            // from the side (a bend, a skew crossing): the span the course crosses counts as ahead
            var looking = boat with { Speed = Math.Max(MinSpeed + 0.01, Math.Abs(boat.Speed)) };
            var near = 160.0;
            foreach (var b in _bridges)
                if (Course(b, looking, out var edge, out var along) && Math.Abs(along) <= b.Length / 2 + LateralPad + 2 && edge < near)
                    (near, ahead) = (Math.Max(0, edge), b);
        }
        if (ahead is not null) Request(ahead, manual: true, context);
    }

    private bool Busy(Bridge b, SimContext context)
    {
        // a player's position counts whether on foot or driving
        for (var i = 0; i < context.Players.Count; i++)
        {
            var p = context.Players[i];
            if (p.Connected && OnSpan(b, p.Position.X, p.Position.Y, 1) && !IsBoatAt(p.Position)) return true;
        }
        return SpanBusy?.Invoke(b.Span) ?? false;
    }

    private bool IsBoatAt(WorldPos at)
    {
        foreach (var boat in _boats.Values)
            if (Math.Abs(boat.X - at.X) < boat.HalfLength && Math.Abs(boat.Y - at.Y) < boat.HalfLength) return true;
        return false;
    }

    private bool HullUnder(Bridge b)
    {
        foreach (var v in _boats.Values)
        {
            double c = Math.Cos(v.Heading) * v.HalfLength / 2, s = Math.Sin(v.Heading) * v.HalfLength / 2;
            for (var k = -2; k <= 2; k++)
                if (OnSpan(b, v.X + c * k, v.Y + s * k, 0.5)) return true;
        }
        return false;
    }

    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        foreach (var (id, left) in _brief)
            if (left <= dt) _gone.Add(id);
            else _brief[id] = left - dt;
        foreach (var id in _gone) Remove(id);
        _gone.Clear();
        foreach (var b in _bridges)
        {
            var waiting = false;
            foreach (var boat in _boats.Values)
            {
                if (!boat.NeedsOpening) continue;
                if (b.State == BridgeState.Open) waiting |= Holds(b, boat);
                else if (b.State is BridgeState.Closed or BridgeState.Closing or BridgeState.Up && Math.Abs(boat.Speed) >= MinSpeed
                    && !(Frame(b, boat) is { W: > PassPad, Toward: < 0 }) && Triggers(b, boat)) Request(b, manual: false, context);
            }
            b.T += dt;
            b.Cool = Math.Max(0, b.Cool - dt);
            switch (b.State)
            {
                case BridgeState.Warn:
                    if (b.T >= WarnSeconds) Change(b, BridgeState.Booms, 0, context);
                    break;
                case BridgeState.Booms:
                    b.Boom = Math.Min(1, b.T / BoomSeconds);
                    if (b.T >= BoomSeconds) Change(b, BridgeState.Clear, 0, context);
                    break;
                case BridgeState.Clear:
                    b.Boom = 1;
                    // nobody is dropped in the canal: after a while the opening is called off
                    if (!Busy(b, context)) Change(b, BridgeState.Opening, 0, context);
                    else if (b.T >= ClearAbortSeconds)
                    {
                        b.Cool = RetrySeconds;
                        b.Manual = false;
                        Change(b, BridgeState.Up, 0, context);
                    }
                    break;
                case BridgeState.Opening:
                    b.Open = Math.Min(1, b.T / MoveSeconds);
                    if (b.T >= MoveSeconds) Change(b, BridgeState.Open, 0, context);
                    break;
                case BridgeState.Open:
                    b.Open = 1;
                    if (b.T < (b.Manual ? HoldSeconds : MinOpenSeconds)) break;
                    if (waiting && b.T < MaxOpenSeconds) break;
                    if (b.T < MaxOpenSeconds + HullGraceSeconds && HullUnder(b)) break;
                    b.Manual = false;
                    Change(b, BridgeState.Closing, 0, context);
                    break;
                case BridgeState.Closing:
                    b.Open = Math.Max(0, 1 - b.T / MoveSeconds);
                    if (b.T >= MoveSeconds) Change(b, BridgeState.Up, 0, context);
                    break;
                case BridgeState.Up:
                    b.Boom = Math.Max(0, 1 - b.T / BoomSeconds);
                    if (b.T >= BoomSeconds) Change(b, BridgeState.Closed, 0, context);
                    break;
            }
        }
    }

    public JsonNode Save()
    {
        var moving = new JsonArray();
        foreach (var b in _bridges)
            if (b.State != BridgeState.Closed || b.Cool > 0)
                moving.Add(new JsonArray(b.Span.Id, (int)b.State, b.T, b.Open, b.Boom, b.Cool, b.Manual));
        return new JsonObject { ["moving"] = moving };
    }

    public void Load(JsonNode data)
    {
        _boats.Clear();
        foreach (var b in _bridges) (b.State, b.T, b.Open, b.Boom, b.Cool, b.Manual) = (BridgeState.Closed, 0, 0, 0, 0, false);
        foreach (var n in data["moving"].Items())
        {
            var id = n[0].Long();
            foreach (var b in _bridges)
                if (b.Span.Id == id)
                    (b.State, b.T, b.Open, b.Boom, b.Cool, b.Manual) = ((BridgeState)n[1].Int(), n[2].Num(),
                        n[3].Num(), n[4].Num(), n[5].Num(), n[6].Flag());
        }
    }
}
