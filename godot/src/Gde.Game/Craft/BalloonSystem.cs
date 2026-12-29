using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Craft;

/// <summary>Get into the basket nearby.</summary>
public sealed record BoardBalloon(PlayerId Player) : ICommand;

public sealed record LeaveBalloon(PlayerId Player) : ICommand;

/// <summary>Burner and vent stay as set until the next command; only the pilot's count.</summary>
public sealed record BalloonControl(PlayerId Player, bool Burn, bool Vent) : ICommand;

public sealed record CraftNotice(PlayerId Player, TextKey Text, long Value = 0) : IEvent;

public sealed class Balloon
{
    internal Balloon(BalloonSite site) => (Site, X, Y) = (site.Id, site.X, site.Y);

    public string Site { get; }
    public double X, Y, GroundHeight;
    /// <summary>Height above the ground.</summary>
    public double Altitude;
    public double Vx, Vy, Vz, Heat = 0.2, Fuel = 1;
    public bool Burning, Venting, OnGround = true;
    public PlayerId? Pilot, Passenger;
    internal bool Burn, Vent;
    internal double AirTime, MaxAltitude, StartX, StartY;

    public bool Has(PlayerId player) => Pilot == player || Passenger == player;
}

/// <summary>
/// Hot air balloons (game/js/balloonflight.js, vehicle_balloon.js): you only choose the height, the wind does
/// the rest. The first one in the empty basket flies it, whoever that is; a second player rides along.
/// </summary>
public sealed class BalloonSystem : ISystem
{
    public const double BoardReach = 6, Ceiling = 600, SoftLanding = 2;
    private const double MaxClimb = 3.5, MaxSink = 5, Response = 4, ClimbGain = 7, NeutralBase = 0.45, NeutralPerMetre = 0.0004,
        BurnRate = 0.12, VentRate = 0.10, CoolRate = 0.012, FuelPerSecond = 0.006, WindLag = 6, Friction = 0.8,
        RewardAirSeconds = 45, RewardAltitude = 60, RewardDistance = 120;
    private const long Reward = 40;

    private readonly List<Balloon> _balloons = [];
    private readonly IWallet? _wallet;
    private readonly Func<double, double, double> _ground;

    public BalloonSystem(BalloonSite[] sites, Func<double, double, double> ground, IWallet? wallet = null)
    {
        foreach (var site in sites) _balloons.Add(new Balloon(site));
        (_ground, _wallet) = (ground, wallet);
    }

    /// <summary>Direction the wind blows to (radians, 0 east) and metres per second at the ground.</summary>
    public Func<(double Angle, double Speed)> Wind { get; set; } = () => (0, 3.5);

    /// <summary>Why nobody may take off now, or null: bad weather or darkness.</summary>
    public Func<TextKey?> Grounded { get; set; } = () => null;

    public string Key => "craft.balloons";
    public IReadOnlyList<Balloon> Balloons => _balloons;

    public Balloon? Of(PlayerId player)
    {
        for (var i = 0; i < _balloons.Count; i++)
            if (_balloons[i].Has(player)) return _balloons[i];
        return null;
    }

    public Balloon? Near(double x, double y, double reach = BoardReach)
    {
        foreach (var b in _balloons)
            if (Math.Abs(b.X - x) <= reach && Math.Abs(b.Y - y) <= reach) return b;
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BoardBalloon board: Board(board.Player, context); break;
            case LeaveBalloon leave: Leave(leave.Player, context); break;
            case BalloonControl control when Of(control.Player) is { } b && b.Pilot == control.Player:
                (b.Burn, b.Vent) = (control.Burn, control.Vent);
                break;
        }
    }

    private void Board(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { } player || Of(id) is not null) return;
        var b = Near(player.Position.X, player.Position.Y);
        var refused = b is null ? new TextKey("craft.balloon.far")
            : !b.OnGround ? new TextKey("craft.balloon.airborne")
            : b.Pilot is not null && b.Passenger is not null ? new TextKey("craft.balloon.full")
            : Grounded();
        if (b is null || refused is not null)
        {
            context.Publish(new CraftNotice(id, refused!.Value));
            return;
        }
        if (b.Pilot is null)
        {
            b.Pilot = id;
            (b.AirTime, b.MaxAltitude, b.StartX, b.StartY) = (0, 0, b.X, b.Y);
            if (b.Fuel < 0.98)
            {
                b.Fuel = 1;
                context.Publish(new CraftNotice(id, new TextKey("craft.balloon.refilled")));
            }
        }
        else b.Passenger = id;
        context.Publish(new CraftNotice(id, new TextKey("craft.balloon.keys")));
    }

    private void Leave(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { } player || Of(id) is not { } b) return;
        if (!b.OnGround) { context.Publish(new CraftNotice(id, new TextKey("craft.balloon.exit_air"))); return; }
        Remove(b, id);
        player.Position = new WorldPos(b.X + 2.5, b.Y, _ground(b.X + 2.5, b.Y));
    }

    private static void Remove(Balloon b, PlayerId id)
    {
        if (b.Passenger == id) b.Passenger = null;
        if (b.Pilot != id) return;
        (b.Pilot, b.Passenger) = (b.Passenger, null);
        b.Burn = b.Vent = false;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && context.Find(left.Player) is not { Connected: true } && Of(left.Player) is { } b)
            Remove(b, left.Player);
    }

    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        foreach (var b in _balloons)
        {
            if (b.Pilot is null && b.OnGround) { b.Burning = b.Venting = false; continue; }
            Step(b, dt, context);
            Seat(b, b.Pilot, context);
            Seat(b, b.Passenger, context);
        }
    }

    private static void Seat(Balloon b, PlayerId? id, SimContext context)
    {
        if (id is { } p && context.Find(p) is { } player) player.Position = new WorldPos(b.X, b.Y, b.GroundHeight + b.Altitude);
    }

    private void Step(Balloon b, double dt, SimContext context)
    {
        var neutral = Math.Clamp(NeutralBase + Math.Max(0, b.Altitude) * NeutralPerMetre, 0, 1);
        bool burn = b.Burn, vent = b.Vent;
        // without a pilot the balloon burns just enough to come down softly
        if (b.Pilot is null) (burn, vent) = (b.Vz < -1.2 || b.Altitude < 15 && b.Vz < -0.6, b.Vz > -0.4);
        b.Burning = burn && b.Fuel > 0;
        b.Venting = vent && !b.Burning;
        if (b.Burning)
        {
            b.Heat += BurnRate * dt;
            b.Fuel = Math.Max(0, b.Fuel - FuelPerSecond * dt);
        }
        if (b.Venting) b.Heat -= VentRate * dt;
        b.Heat = Math.Clamp(b.Heat - CoolRate * dt, 0, 1);

        var target = Math.Clamp((b.Heat - neutral) * ClimbGain, -MaxSink, MaxClimb);
        if (b.Altitude >= Ceiling && target > 0 || b.OnGround && target <= 0) target = 0;
        b.Vz += (target - b.Vz) * Math.Min(1, dt / Response);
        var sinking = -b.Vz;
        b.Altitude = Math.Min(Ceiling, b.Altitude + b.Vz * dt);

        if (b.OnGround && b.Altitude > 0.05) b.OnGround = false;
        else if (b.Altitude <= 0)
        {
            b.Altitude = 0;
            b.Vz = Math.Max(0, b.Vz);
            if (!b.OnGround) Landed(b, sinking, context);
            b.OnGround = true;
        }

        if (b.OnGround)
        {
            var f = Math.Exp(-Friction * dt);
            b.Vx *= f;
            b.Vy *= f;
        }
        else
        {
            b.AirTime += dt;
            b.MaxAltitude = Math.Max(b.MaxAltitude, b.Altitude);
            // higher up the wind is stronger and turned
            var (angle, speed) = Wind();
            angle += b.Altitude * 0.0006;
            speed = Math.Max(0, speed) * (0.6 + Math.Min(b.Altitude, Ceiling) / 400);
            var k = Math.Min(1, dt / WindLag);
            b.Vx += (Math.Cos(angle) * speed - b.Vx) * k;
            b.Vy += (Math.Sin(angle) * speed - b.Vy) * k;
        }
        b.X += b.Vx * dt;
        b.Y += b.Vy * dt;
        b.GroundHeight = _ground(b.X, b.Y);
    }

    private void Landed(Balloon b, double sinking, SimContext context)
    {
        var distance = Math.Sqrt((b.X - b.StartX) * (b.X - b.StartX) + (b.Y - b.StartY) * (b.Y - b.StartY));
        if (sinking > SoftLanding || b.AirTime < RewardAirSeconds || b.MaxAltitude < RewardAltitude || distance < RewardDistance) return;
        Pay(b.Pilot, context);
        Pay(b.Passenger, context);
        (b.AirTime, b.MaxAltitude, b.StartX, b.StartY) = (0, 0, b.X, b.Y);
    }

    private void Pay(PlayerId? id, SimContext context)
    {
        if (id is not { } player) return;
        _wallet?.Earn(player, Reward, new TextKey("craft.balloon.reward"), context);
        context.Publish(new CraftNotice(player, new TextKey("craft.balloon.reward"), Reward));
        context.Publish(new Gde.Progress.AchievementEarned(player, "ballonvaart"));
    }

    public JsonNode Save()
    {
        var all = new JsonArray();
        foreach (var b in _balloons)
            all.Add(new JsonObject
            {
                ["site"] = b.Site, ["x"] = b.X, ["y"] = b.Y, ["ground"] = b.GroundHeight, ["altitude"] = b.Altitude,
                ["vx"] = b.Vx, ["vy"] = b.Vy, ["vz"] = b.Vz, ["heat"] = b.Heat, ["fuel"] = b.Fuel, ["onGround"] = b.OnGround,
                ["pilot"] = b.Pilot?.Value, ["passenger"] = b.Passenger?.Value,
            });
        return all;
    }

    public void Load(JsonNode data)
    {
        foreach (var node in data.Objects())
        {
            var site = node["site"].Text();
            if (_balloons.Find(b => b.Site == site) is not { } b) continue;
            double N(string name, double fallback) => node[name].Num(fallback);
            (b.X, b.Y, b.GroundHeight, b.Altitude) = (N("x", b.X), N("y", b.Y), N("ground", b.GroundHeight), N("altitude", b.Altitude));
            (b.Vx, b.Vy, b.Vz, b.Heat, b.Fuel) = (N("vx", b.Vx), N("vy", b.Vy), N("vz", b.Vz), N("heat", b.Heat), N("fuel", b.Fuel));
            b.OnGround = node["onGround"].Flag(b.OnGround);
            b.Pilot = node["pilot"] is { } p ? new PlayerId(p.Int()) : null;
            b.Passenger = node["passenger"] is { } q ? new PlayerId(q.Int()) : null;
        }
    }
}
