using Gde.Core;

namespace Gde.Interiors;

public enum ResidentState { Away, Asleep, Awake, Calling, Called, Down }

[Flags]
public enum ResidentNews { None = 0, Woke = 1, Saw = 2, Calling = 4, Police = 8 }

/// <summary>The resident of one home. A value type, so a tick allocates nothing.</summary>
public struct Resident
{
    public ResidentState State;
    public double Sleep, Seeing, CallLeft, Alert, Distracted;
}

/// <summary>Noise is one bang this tick; Sight means a free line to the nearest burglar.</summary>
public readonly record struct ResidentInput(double Noise, double Distance, bool Sight, bool Moving, bool Sneaking);

public sealed class LockPick
{
    public int Pin, Misses;
    public double Position = 0.05;
    public int Direction = 1;
    public double[] Zones = [];
}

public enum PickOutcome { Hit, Miss, Open, Broken }

/// <summary>What the meter shows of a resident: how full (0..1), which line, and the seconds left of a phone call.</summary>
public readonly record struct BurglaryMeter(double Fill, TextKey Line, int Seconds = 0);

/// <summary>The pure rules of game/js/inbraakregels.js and inbraakgesprek.js.</summary>
public sealed class BurglaryRules(BurglaryData data)
{
    public BurglaryData Data => data;

    /// <summary>Stable value in [0, 1) for one property of a home.</summary>
    public static double Roll(ulong seed, int key)
    {
        var z = InteriorPlanner.SeedOf(unchecked((long)(seed ^ ((ulong)(key + 1) * 0xc2b2ae3d27d4eb4f))));
        return (z >> 11) * (1.0 / (1UL << 53));
    }

    public static bool IsNight(double hour) => hour < 7 || hour >= 22.5;

    public Resident NewResident(ulong seed, double hour)
    {
        var night = IsNight(hour);
        var evening = hour >= 17.5 && !night;
        var home = Roll(seed, 1) < (night ? data.Home.Night : evening ? data.Home.Evening : data.Home.Day);
        var asleep = home && Roll(seed, 2) < (night ? data.Home.AsleepNight : data.Home.AsleepDay);
        return new Resident { State = !home ? ResidentState.Away : asleep ? ResidentState.Asleep : ResidentState.Awake, Sleep = asleep ? 0 : 1 };
    }

    public static double KickChance(int attempt) => Math.Min(0.9, 0.3 + 0.2 * Math.Max(0, attempt));

    public static bool NeighboursHear(bool shot, double roll) => shot || roll < 0.3;

    public LockPick NewPick(ulong seed)
    {
        var pick = new LockPick { Zones = new double[data.Pick.Pins] };
        for (var i = 0; i < pick.Zones.Length; i++) pick.Zones[i] = 0.2 + 0.6 * Roll(seed, 40 + i);
        return pick;
    }

    public (double Centre, double Width) Zone(LockPick p)
    {
        var i = Math.Min(p.Pin, data.Pick.Pins - 1);
        return (p.Zones[i], data.Pick.Zones[Math.Min(i, data.Pick.Zones.Length - 1)]);
    }

    public void Advance(LockPick p, double dt)
    {
        p.Position += p.Direction * data.Pick.Speeds[Math.Min(p.Pin, data.Pick.Speeds.Length - 1)] * dt;
        if (p.Position >= 1) (p.Position, p.Direction) = (1, -1);
        else if (p.Position <= 0) (p.Position, p.Direction) = (0, 1);
    }

    public PickOutcome Press(LockPick p)
    {
        var (centre, width) = Zone(p);
        if (Math.Abs(p.Position - centre) <= width / 2) return ++p.Pin >= data.Pick.Pins ? PickOutcome.Open : PickOutcome.Hit;
        p.Pin = Math.Max(0, p.Pin - 1);
        return ++p.Misses >= data.Pick.MaxMisses ? PickOutcome.Broken : PickOutcome.Miss;
    }

    public ResidentNews Tick(ref Resident r, in ResidentInput input, double dt)
    {
        var news = ResidentNews.None;
        if (r.State is ResidentState.Away or ResidentState.Down or ResidentState.Called) return news;
        if (r.Distracted > 0)
        {
            r.Distracted = Math.Max(0, r.Distracted - dt);
            r.Seeing = 0;
        }
        var distance = Math.Max(0, input.Distance);
        var hearing = Math.Max(0, 1 - distance / data.Resident.Hearing);
        var step = !input.Moving ? 0 : input.Sneaking ? data.Noise.Sneak : data.Noise.Walk;
        if (r.State == ResidentState.Asleep)
        {
            r.Sleep += input.Noise * hearing * 1.2 + step * hearing * dt * 3;
            if (r.Sleep >= 1)
            {
                (r.State, r.Alert) = (ResidentState.Awake, 3);
                news |= ResidentNews.Woke;
            }
            return news;
        }
        if (input.Noise + step * dt > 0.05 && hearing > 0) r.Alert = Math.Min(6, r.Alert + 3);
        r.Alert = Math.Max(0, r.Alert - dt);
        if (r.State == ResidentState.Calling)
        {
            r.CallLeft -= dt;
            if (r.CallLeft > 0) return news;
            r.State = ResidentState.Called;
            return news | ResidentNews.Police;
        }
        var sees = input.Sight && r.Distracted <= 0 && distance <= data.Resident.Sight * (input.Sneaking && r.Alert <= 0 ? 0.7 : 1);
        if (!sees)
        {
            r.Seeing = Math.Max(0, r.Seeing - dt * 0.5);
            return news;
        }
        if (r.Seeing <= 0) news |= ResidentNews.Saw;
        r.Seeing += dt;
        if (r.Seeing < data.Resident.Reaction) return news;
        (r.State, r.CallLeft) = (ResidentState.Calling, data.Resident.Call);
        return news | ResidentNews.Calling;
    }

    /// <summary>Seen, the call clock or how close to waking (game/js/inbraakmeter.js); null when there is nothing to measure.</summary>
    public BurglaryMeter? Meter(in Resident r)
    {
        static double Share(double v) => Math.Clamp(v, 0, 1);
        switch (r.State)
        {
            case ResidentState.Asleep:
                var near = Share(r.Sleep);
                return new(near, new(near >= 0.66 ? "interiors.meter.almost" : near >= 0.33 ? "interiors.meter.restless" : "interiors.meter.deep"));
            case ResidentState.Calling:
                var left = Math.Max(0, r.CallLeft);
                return new(Share(left / data.Resident.Call), new("interiors.meter.calling"), (int)Math.Ceiling(left));
            case ResidentState.Called:
                return new(1, new("interiors.meter.police"));
            case ResidentState.Awake:
                double seen = Share(r.Seeing / data.Resident.Reaction), alert = Share(r.Alert / 6);
                return new(Math.Max(seen, alert), new(seen > 0 ? "interiors.meter.seen" : alert > 0 ? "interiors.meter.heard" : "interiors.meter.awake"));
            default:
                return null;
        }
    }

    /// <summary>
    /// What a locked front door gives away, a hint and no certainty: about one home in six misleads (a television left
    /// on, a dark house with somebody up).
    /// </summary>
    public static TextKey DoorSignal(ulong seed, double hour, ResidentState state)
    {
        var shown = state is ResidentState.Away or ResidentState.Asleep ? state : ResidentState.Awake;
        if (Roll(seed, 930) < 1.0 / 6) shown = shown == ResidentState.Away ? ResidentState.Awake : ResidentState.Away;
        var night = IsNight(hour);
        return new(shown switch
        {
            ResidentState.Asleep => "interiors.door.snore",
            ResidentState.Awake => night ? "interiors.door.tv" : hour >= 17.5 ? "interiors.door.dinner" : "interiors.door.rummage",
            _ => night ? "interiors.door.dark" : "interiors.door.post",
        });
    }

    public static bool CanTalk(in Resident r) => r.State == ResidentState.Calling || (r.State == ResidentState.Awake && r.Seeing > 0);

    public int LootCount(ulong seed) => 3 + (int)(Roll(seed, 7) * (data.LootMax - 2));

    public (LootKind Kind, int Value) Loot(ulong seed, int index)
    {
        var kind = data.Loot[(int)(Roll(seed, 100 + index) * data.Loot.Count) % data.Loot.Count];
        return (kind, (int)Math.Round(kind.Min + Roll(seed, 200 + index) * (kind.Max - kind.Min)));
    }

    /// <summary>What Sjabbe of Pand &amp; Poen is looking for today: a job next to the take (#1677).</summary>
    public LootKind Wish(int day) => data.Loot[(int)(((long)day * 7 + 3) % data.Loot.Count)];

    public int LootValue(int value, bool clean) => clean ? (int)Math.Round(value * data.CleanFactor) : value;

    public string ResidentType(ulong seed)
    {
        var r = Roll(seed, 920);
        return r < data.Talk.Shy ? "shy" : r < data.Talk.Shy + data.Talk.App ? "app" : "plain";
    }

    public int TalkFee(ulong seed, long taken)
    {
        var fee = Math.Round(data.Talk.Fee[0] + Roll(seed, 900) * (data.Talk.Fee[1] - data.Talk.Fee[0])) + Math.Round(taken * data.Talk.LootShare);
        var factor = ResidentType(seed) switch { "shy" => data.Talk.ShyFee, "app" => data.Talk.AppFee, _ => 1 };
        return (int)Math.Max(data.Talk.Minimum, Math.Round(fee * factor));
    }

    public int TalkReputation(ulong seed) => ResidentType(seed) switch
    {
        "shy" => data.Talk.ShyReputation, "app" => data.Talk.AppReputation, _ => data.Talk.PlainReputation,
    };
}
