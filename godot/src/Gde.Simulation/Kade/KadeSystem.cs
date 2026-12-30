using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Kade;

/// <summary>Start the Kadedienst: the player steers a tour boat near a marina.</summary>
public sealed record StartKadeDuty(PlayerId Player) : ICommand;

public sealed record StopKadeDuty(PlayerId Player) : ICommand;

/// <summary>The next quay of the shift; for the marker and the compass.</summary>
public sealed record KadeLeg(PlayerId Player, double X, double Y, int Index, int Count) : IEvent;

public sealed record KadeSaid(PlayerId Player, TextKey Text) : IEvent;

/// <summary>Medal 0 to 3; nothing is paid for a shift that was broken off.</summary>
public sealed record KadeEnded(PlayerId Player, bool Sailed, int Medal, int Points, long Earned) : IEvent;

/// <summary>
/// The Kadedienst (game/js/kadedienst.js): three quays in a tour boat, on time, gently, moored for a moment at each.
/// A free duty boat lies ready at a marina for whoever stands there. Every player has their own shift and pay; a guest
/// takes part like the host. A running shift is not saved.
/// </summary>
public sealed class KadeSystem(VehicleSystem vehicles, IWallet wallet, KadeRoute route, (double X, double Y)[] marinas,
    Func<double, double, bool> floatable, CareerSystem? career = null) : ISystem
{
    public const string Boat = "rondvaartboot";
    public const double StartReach = 200, MooringReach = 18, MooringSpeed = 1.2, MooringSeconds = 3, Limit = 5.5;
    private const double PlanSpeed = 4, Wait = 6, Window = 20, Slack = 10, Near = 120, Gone = 600;
    private static readonly long[] Pay = [0, 100, 125, 150];
    private static readonly int[] Experience = [2, 12, 16, 22];

    private sealed class Shift
    {
        public required PlayerId Player;
        public required EntityId Boat;
        public required (double X, double Y)[] Quays;
        public required double[] Due;
        public int Next, Done, OnTime;
        public double Time, Still, TooFast;
        public bool Warned;
    }

    private readonly List<Shift> _shifts = [];
    private readonly HashSet<long> _boats = [];

    public string Key => "kade";

    public bool Busy(PlayerId player) => Find(player) is not null;

    private Shift? Find(PlayerId player)
    {
        foreach (var s in _shifts)
            if (s.Player == player) return s;
        return null;
    }

    private bool Marina(double x, double y, double reach, out (double X, double Y) at)
    {
        foreach (var m in marinas)
        {
            if ((m.X - x) * (m.X - x) + (m.Y - y) * (m.Y - y) > reach * reach) continue;
            at = m;
            return true;
        }
        at = default;
        return false;
    }

    /// <summary>The tour boat this player steers beside a marina, without a shift yet.</summary>
    public bool CanStart(PlayerId player) =>
        Find(player) is null && vehicles.VehicleOf(player) is { Spec.Id: Boat, Wrecked: false } v && v.Driver == player
        && Marina(v.X, v.Y, StartReach, out _);

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartKadeDuty start: Start(start.Player, context); break;
            case StopKadeDuty stop when Find(stop.Player) is { } shift: End(shift, false, context); break;
        }
    }

    private void Start(PlayerId player, SimContext context)
    {
        if (Find(player) is not null) return;
        if (!CanStart(player))
        {
            context.Publish(new KadeSaid(player, new TextKey("kade.marina")));
            return;
        }
        var v = vehicles.VehicleOf(player)!;
        var quays = route.From(v.X, v.Y, new Random((int)(context.Random.NextDouble() * int.MaxValue)));
        if (quays.Length == 0)
        {
            context.Publish(new KadeSaid(player, new TextKey("kade.noRoute")));
            return;
        }
        var due = new double[quays.Length];
        double time = 0, x = v.X, y = v.Y;
        for (var i = 0; i < quays.Length; i++)
        {
            time += Math.Max(6, Math.Sqrt((quays[i].X - x) * (quays[i].X - x) + (quays[i].Y - y) * (quays[i].Y - y)) / PlanSpeed);
            due[i] = time + Slack * (i + 1);
            time += Wait;
            (x, y) = quays[i];
        }
        var shift = new Shift { Player = player, Boat = v.Id, Quays = quays, Due = due };
        _shifts.Add(shift);
        context.Publish(new KadeSaid(player, new TextKey("kade.start")));
        Leg(shift, context);
    }

    private static void Leg(Shift s, SimContext context) =>
        context.Publish(new KadeLeg(s.Player, s.Quays[s.Next].X, s.Quays[s.Next].Y, s.Next, s.Quays.Length));

    public void Tick(SimContext context)
    {
        if (context.Tick % 60 == 0) Boats(context);
        for (var i = _shifts.Count - 1; i >= 0; i--)
        {
            var s = _shifts[i];
            if (context.Find(s.Player) is not { Connected: true } || vehicles.VehicleOf(s.Player) is not { Wrecked: false } v
                || v.Id != s.Boat || v.Driver != s.Player)
            {
                End(s, false, context);
                continue;
            }
            s.Time += context.Delta;
            var speed = Math.Abs(v.Speed);
            if (speed > Limit + 1)
            {
                s.TooFast += context.Delta;
                if (!s.Warned) context.Publish(new KadeSaid(s.Player, new TextKey("kade.slower")));
                s.Warned = true;
            }
            else s.Warned = false;
            var (qx, qy) = s.Quays[s.Next];
            if (speed > MooringSpeed || (v.X - qx) * (v.X - qx) + (v.Y - qy) * (v.Y - qy) > MooringReach * MooringReach)
            {
                s.Still = 0;
                continue;
            }
            if ((s.Still += context.Delta) < MooringSeconds) continue;
            s.Still = 0;
            s.Done++;
            var onTime = Math.Abs(s.Time - s.Due[s.Next]) <= Window;
            if (onTime) s.OnTime++;
            context.Publish(new KadeSaid(s.Player, new TextKey(onTime ? "kade.onTime" : "kade.late")));
            if (++s.Next >= s.Quays.Length) End(s, true, context);
            else Leg(s, context);
        }
    }

    /// <summary>Points of a sailed shift (game/js/simdienst.js dienstUitslag): quays 55, on time 25, gentle 15.</summary>
    public static int Points(int done, int quays, int onTime, double tooFast, double seconds) => (int)Math.Round(Math.Clamp(
        55.0 * done / quays + 25.0 * onTime / Math.Max(1, done) + 15 * Math.Clamp(1 - tooFast / Math.Max(10, seconds), 0, 1), 0, 100));

    public static int Medal(int points) => points >= 92 ? 3 : points >= 75 ? 2 : points >= 55 ? 1 : 0;

    private void End(Shift s, bool sailed, SimContext context)
    {
        _shifts.Remove(s);
        int points = 0, medal = 0;
        long earned = 0;
        if (sailed)
        {
            points = Points(s.Done, s.Quays.Length, s.OnTime, s.TooFast, s.Time);
            medal = Medal(points);
            earned = Pay[medal];
            if (earned > 0) wallet.Earn(s.Player, earned, new TextKey("kade.reason"), context);
            career?.Add(s.Player, "water", context, Experience[medal], 1, "kadedienst");
        }
        context.Publish(new KadeEnded(s.Player, sailed, medal, points, earned));
    }

    // a duty boat at the marina for whoever stands there, and away again once nobody is near
    private void Boats(SimContext context)
    {
        var players = context.Players;
        var list = vehicles.Vehicles;
        for (var i = list.Count - 1; i >= 0; i--)
        {
            var v = list[i];
            if (!_boats.Contains(v.Id.Value) || Array.Exists(v.Occupants, o => o is not null)) continue;
            var close = false;
            for (var j = 0; j < players.Count && !close; j++)
                close = players[j].Connected && players[j].Position.DistanceTo(v.Position) <= Gone;
            if (close) continue;
            _boats.Remove(v.Id.Value);
            vehicles.Remove(v.Id);
        }
        for (var j = 0; j < players.Count; j++)
        {
            var p = players[j];
            if (!p.Connected || vehicles.VehicleOf(p.Id) is not null || !Marina(p.Position.X, p.Position.Y, Near, out var at) || Lying(at)) continue;
            if (Water(at, out var spot, out var heading)) _boats.Add(vehicles.Spawn(Boat, spot.X, spot.Y, heading, lent: true).Id.Value);
        }
    }

    private bool Lying((double X, double Y) marina)
    {
        foreach (var v in vehicles.Vehicles)
            if (v.Spec.Id == Boat && !v.Wrecked && (v.X - marina.X) * (v.X - marina.X) + (v.Y - marina.Y) * (v.Y - marina.Y) < StartReach * StartReach)
                return true;
        return false;
    }

    // free water for a boat of 14 m, as close to the marina as it goes
    private bool Water((double X, double Y) marina, out (double X, double Y) spot, out double heading)
    {
        for (var ring = 0; ring <= 48; ring += 8)
            for (var a = 0; a < 12; a++)
            {
                double angle = a * Math.Tau / 12, x = marina.X + Math.Cos(angle) * ring, y = marina.Y + Math.Sin(angle) * ring;
                for (var h = 0; h < 4; h++)
                {
                    heading = h * Math.PI / 4;
                    double cx = Math.Cos(heading) * 7, cy = Math.Sin(heading) * 7;
                    if (!floatable(x, y) || !floatable(x + cx, y + cy) || !floatable(x - cx, y - cy) || !Free(x, y)) continue;
                    spot = (x, y);
                    return true;
                }
            }
        (spot, heading) = (default, 0);
        return false;
    }

    private bool Free(double x, double y)
    {
        foreach (var v in vehicles.Vehicles)
            if ((v.X - x) * (v.X - x) + (v.Y - y) * (v.Y - y) < 15 * 15) return false;
        return true;
    }

    public JsonNode Save() => new JsonArray([.. _boats.Select(id => (JsonNode)JsonValue.Create(id))]);

    public void Load(JsonNode data)
    {
        _shifts.Clear();
        _boats.Clear();
        foreach (var id in data.Items()) _boats.Add(id.Long());
    }
}
