using System.Text.Json.Nodes;
using Gde.Atlas;
using Gde.Core;

namespace Gde.Game.Craft;

/// <summary>Get into the glider at the winch.</summary>
public sealed record BoardGlider(PlayerId Player) : ICommand;

public sealed record LeaveGlider(PlayerId Player) : ICommand;

/// <summary>Turn and nose, -1 to 1; they hold until the next command.</summary>
public sealed record GliderControl(PlayerId Player, double Turn, double Pitch) : ICommand;

public sealed class Glider
{
    public PlayerId Pilot;
    public double X, Y, Altitude, Heading, Speed, Sink, Turn, Pitch, AirTime, Metres;
    public bool Towing = true;
}

/// <summary>
/// Gliding from the field at Eelde (game/js/glider.js, compact): the winch pulls you up, after that only the nose
/// and the bank are yours. Thermals over dry land carry you; a calm landing after a real flight pays.
/// </summary>
public sealed class GliderSystem(double fieldX, double fieldY, Func<double, double, double> ground, IWallet? wallet = null) : ISystem
{
    public const double BoardReach = 12, Release = 450, SoftSink = 3, SoftSpeed = 32;
    private const double TowSeconds = 25, TowSpeed = 30, Cell = 700, ThermalRadius = 170, Lift = 3.5, MinSpeed = 20, MaxSpeed = 55, Trim = 27;
    private const long Reward = 40;

    private readonly List<Glider> _gliders = [];

    public string Key => "craft.glider";
    public double FieldX => fieldX;
    public double FieldY => fieldY;

    /// <summary>Every glider in the air, for drawing.</summary>
    public IReadOnlyList<Glider> All => _gliders;

    public Glider? Of(PlayerId player)
    {
        foreach (var g in _gliders)
            if (g.Pilot == player) return g;
        return null;
    }

    /// <summary>A guest shows the glider the host has for this player.</summary>
    public void Mirror(PlayerId player, Glider? state)
    {
        _gliders.RemoveAll(x => x.Pilot == player);
        if (state is not null) _gliders.Add(state);
    }

    public bool Near(double x, double y) => Math.Abs(x - fieldX) <= BoardReach && Math.Abs(y - fieldY) <= BoardReach;

    /// <summary>Upward air at a spot in metres per second: fixed columns, the same for everyone.</summary>
    public static double Thermal(double x, double y)
    {
        long i = (long)Math.Floor(x / Cell), j = (long)Math.Floor(y / Cell);
        var hash = unchecked((ulong)(i * 73856093 ^ j * 19349663));
        if (hash % 3 != 0) return 0;
        double cx = (i + 0.5) * Cell, cy = (j + 0.5) * Cell;
        var d = Math.Sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
        return d >= ThermalRadius ? 0 : Lift * (1 - d / ThermalRadius);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BoardGlider board:
                if (context.Find(board.Player) is not { } player || Of(board.Player) is not null) return;
                if (!Near(player.Position.X, player.Position.Y))
                {
                    context.Publish(new CraftNotice(board.Player, new TextKey("craft.glider.far")));
                    return;
                }
                _gliders.Add(new Glider { Pilot = board.Player, X = fieldX, Y = fieldY, Speed = TowSpeed });
                context.Publish(new CraftNotice(board.Player, new TextKey("craft.glider.keys")));
                break;
            case LeaveGlider leave:
                if (Of(leave.Player) is { } g && g.Altitude < 1) Put(g, context);
                else if (Of(leave.Player) is not null) context.Publish(new CraftNotice(leave.Player, new TextKey("craft.glider.exit_air")));
                break;
            case GliderControl control when Of(control.Player) is { } flying:
                (flying.Turn, flying.Pitch) = (Math.Clamp(control.Turn, -1, 1), Math.Clamp(control.Pitch, -1, 1));
                break;
        }
    }

    private void Put(Glider g, SimContext context)
    {
        _gliders.Remove(g);
        if (context.Find(g.Pilot) is { } pilot) pilot.Position = new WorldPos(g.X, g.Y);
    }

    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        for (var i = _gliders.Count - 1; i >= 0; i--)
        {
            var g = _gliders[i];
            g.AirTime += dt;
            g.Heading += g.Turn * 0.5 * dt;
            if (g.Towing)
            {
                g.Sink = -Release / TowSeconds;
                g.Altitude -= g.Sink * dt;
                if (g.Altitude >= Release)
                {
                    g.Towing = false;
                    context.Publish(new CraftNotice(g.Pilot, new TextKey("craft.glider.released")));
                }
            }
            else
            {
                // nose down is faster; flying far from the trim speed costs height
                g.Speed = Math.Clamp(g.Speed - g.Pitch * 7 * dt + (Trim - g.Speed) * 0.05 * dt, MinSpeed, MaxSpeed);
                var off = (g.Speed - Trim) / 10;
                g.Sink = 0.9 + off * off + Math.Abs(g.Turn) * 0.4 - (g.Pitch > 0 && g.Speed > MinSpeed + 3 ? g.Pitch * 3 : 0) - Thermal(g.X, g.Y);
                g.Altitude -= g.Sink * dt;
            }
            var (dx, dy) = (Math.Cos(g.Heading) * g.Speed * dt, Math.Sin(g.Heading) * g.Speed * dt);
            (g.X, g.Y, g.Metres) = (g.X + dx, g.Y + dy, g.Metres + g.Speed * dt);
            if (context.Find(g.Pilot) is { } pilot) (pilot.Position, pilot.Heading) = (new WorldPos(g.X, g.Y, ground(g.X, g.Y)), g.Heading);
            if (g.Towing || g.Altitude > 0) continue;
            g.Altitude = 0;
            if (g.Sink > SoftSink || g.Speed > SoftSpeed)
            {
                // a hard landing costs nothing: the club brings you back to the field
                (g.X, g.Y) = (fieldX, fieldY);
                context.Publish(new CraftNotice(g.Pilot, new TextKey("craft.glider.hard")));
                context.Publish(new Travelled(g.Pilot, new WorldPos(fieldX, fieldY)));
            }
            else if (g.AirTime > 60 && g.Metres > 1500)
            {
                wallet?.Earn(g.Pilot, Reward, new TextKey("craft.glider.reason"), context);
                context.Publish(new CraftNotice(g.Pilot, new TextKey("craft.glider.reward"), Reward));
            }
            else context.Publish(new CraftNotice(g.Pilot, new TextKey("craft.glider.landed")));
            Put(g, context);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && Of(left.Player) is { } g) _gliders.Remove(g);
    }

    public JsonNode Save()
    {
        var data = new JsonArray();
        foreach (var g in _gliders)
            data.Add(new JsonArray(g.Pilot.Value, g.X, g.Y, g.Altitude, g.Heading, g.Speed, g.AirTime, g.Metres, g.Towing));
        return data;
    }

    public void Load(JsonNode data)
    {
        _gliders.Clear();
        foreach (var n in data.AsArray())
        {
            var a = n!.AsArray();
            _gliders.Add(new Glider
            {
                Pilot = new PlayerId(a[0]!.GetValue<int>()), X = a[1]!.GetValue<double>(), Y = a[2]!.GetValue<double>(),
                Altitude = a[3]!.GetValue<double>(), Heading = a[4]!.GetValue<double>(), Speed = a[5]!.GetValue<double>(),
                AirTime = a[6]!.GetValue<double>(), Metres = a[7]!.GetValue<double>(), Towing = a[8]!.GetValue<bool>(),
            });
        }
    }
}
