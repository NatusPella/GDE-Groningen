using Gde.Core;

namespace Gde.Activities;

/// <summary>Cast (Primary), wait for the bite, press again inside the window. Each catch is sold at once.</summary>
public sealed class FishingRun : ActivityRun
{
    private const double WaitMin = 2.5, WaitMax = 7, CastTime = 0.8, ScareTime = 1.6, Base = 0.2, PerKg = 0.2,
        // about 12 to 20 euros a minute, under a taxi (owner, 29-12; the JavaScript game pays 0.6)
        PriceScale = 1.8, GrowthPerSpecies = 0.03, GrowthMax = 1.8;
    private const int NewSpeciesXp = 6;
    private static readonly double[] RarityValue = [1, 1.6, 3, 8];
    private static readonly int[] RarityXp = [1, 2, 6, 15];

    private enum Phase { Idle, Cast, Wait, Bite, Scared }

    private readonly RunSetup _setup;
    private readonly DeterministicRandom _random;
    private Phase _phase;
    private double _timer, _left, _purse;
    private FishSpecies? _fish;
    private string _water = "plas";

    /// <summary>The player's fish book, filled by the catches.</summary>
    public HashSet<string> Book { get; set; } = [];
    public double Weight => Score;
    /// <summary>The player's rod, line and bait.</summary>
    public TackleBox Box { get; set; } = new();

    public FishingRun(RunSetup setup)
    {
        _setup = setup;
        _random = new DeterministicRandom(setup.Seed);
        _left = setup.Definition.Duration > 0 ? Math.Round(setup.Definition.Duration * setup.TimeFactor) : double.PositiveInfinity;
    }

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done || press.Button != Buttons.Primary) return;
        switch (_phase)
        {
            case Phase.Idle:
                if (context.World.WaterType(context.Position.X, context.Position.Y) is not { } water) { Cue("no_water"); break; }
                (_phase, _timer, _water) = (Phase.Cast, CastTime, water);
                Cue("cast");
                break;
            case Phase.Wait:
                (_phase, _timer) = (Phase.Scared, ScareTime);
                Cue("early");
                break;
            case Phase.Bite:
                Catch();
                break;
        }
    }

    private void Catch()
    {
        var fish = _fish!;
        var kg = Math.Max(0.01, Math.Round(fish.Kg * (0.75 + _random.NextDouble() * 0.5), 2));
        Score = Math.Round(Score + kg, 2);
        var fresh = Book.Add(fish.Id);
        var growth = Math.Min(GrowthMax, 1 + Book.Count * GrowthPerSpecies);
        _purse += PriceScale * (Base + kg * PerKg) * RarityValue[fish.Rarity - 1] * growth;
        var whole = Math.Floor(_purse);
        _purse -= whole;
        PendingMoney += (long)whole;
        PendingXp += RarityXp[fish.Rarity - 1] + (fresh ? NewSpeciesXp : 0);
        _phase = Phase.Idle;
        Cue("catch:" + fish.Id, kg);
    }

    private FishSpecies Pick(IActivityWorld world)
    {
        var table = _setup.Data.Fish.Tables.GetValueOrDefault(_water) ?? _setup.Data.Fish.Tables["plas"];
        var night = world.Hour < 5 || world.Hour >= 22;
        var dusk = night || world.Hour < 8 || world.Hour >= 19;
        double Now(FishSpecies f)
        {
            if (!table.TryGetValue(f.Id, out var weight)) return 0;
            weight *= Box.Weight(f.Id);
            if (f.Time is not null) weight *= (f.Time == "night" ? night : dusk) ? 2 : 0.35;
            return f.Rain && world.Rain ? weight * 1.8 : weight;
        }
        double sum = 0;
        foreach (var f in _setup.Data.Fish.Species) sum += Now(f);
        var r = _random.NextDouble() * sum;
        foreach (var f in _setup.Data.Fish.Species)
        {
            r -= Now(f);
            if (r < 0) return f;
        }
        return _setup.Data.Fish.Species[0];
    }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        _left -= dt;
        if (_phase != Phase.Idle && _phase != Phase.Bite) _timer -= dt;
        switch (_phase)
        {
            case Phase.Cast when _timer <= 0:
                (_phase, _timer, _fish) = (Phase.Wait, (WaitMin + _random.NextDouble() * (WaitMax - WaitMin)) * Box.WaitFactor, Pick(context.World));
                break;
            case Phase.Wait when _timer <= 0:
                (_phase, _timer) = (Phase.Bite, _fish!.Window * Box.BiteFactor);
                Box.Use();
                Cue("bite");
                break;
            case Phase.Bite when (_timer -= dt) <= 0:
                _phase = Phase.Idle;
                Cue("lost");
                break;
            case Phase.Scared when _timer <= 0:
                _phase = Phase.Idle;
                break;
        }
        if (_left > 0 || _phase == Phase.Bite) return;
        if (_purse >= 0.5) PendingMoney += 1;
        Finish(Score, failed: Score <= 0);
    }
}
