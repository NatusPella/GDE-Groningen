using Gde.Core;

namespace Gde.Activities;

/// <summary>Two minutes on the pancake boat. Primary with Index 0..2 uses a pan; Secondary with Index 0..3 serves a topping.</summary>
public sealed class PancakeRun(RunSetup setup) : ActivityRun
{
    public const int Pans = 3, Toppings = 4;
    private const double CookTime = 6, GoldenTime = 2.2, BurnTime = 9.5, BaseDuration = 120, OrderEvery = 7.5, Patience = 24;
    private const int PlateMax = 4, MaxGuests = 5, Serve = 60, Fast = 25, Golden = 15, Leave = -20, Burnt = -10, Raw = -5;

    private enum Pan { Empty, Cooking, Burnt }

    public sealed class Guest(int topping)
    {
        public int Topping { get; } = topping;
        public double Patience { get; set; } = PancakeRun.Patience;
    }

    private readonly DeterministicRandom _random = new(setup.Seed);
    private readonly (Pan State, double Age)[] _pans = new (Pan, double)[Pans];
    private readonly Queue<bool> _plate = new(PlateMax);
    private readonly List<Guest> _guests = new(MaxGuests);
    private double _left = BaseDuration, _nextOrder = 1.5;
    private int _served;

    public IReadOnlyList<Guest> Guests => _guests;
    public bool IsGolden(int pan) => _pans[pan] is { State: Pan.Cooking, Age: >= CookTime and <= CookTime + GoldenTime };

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done) return;
        if (press.Button == Buttons.Primary && press.Index is >= 0 and < Pans) Use(press.Index);
        else if (press.Button == Buttons.Secondary && press.Index is >= 0 and < Toppings) ServeTopping(press.Index);
    }

    private void Use(int i)
    {
        ref var pan = ref _pans[i];
        switch (pan.State)
        {
            case Pan.Empty: pan = (Pan.Cooking, 0); Cue("pour", i); break;
            case Pan.Burnt: pan = (Pan.Empty, 0); Cue("scrape", i); break;
            case Pan.Cooking when pan.Age < CookTime: pan = (Pan.Empty, 0); Score += Raw; Cue("raw", i); break;
            case Pan.Cooking when _plate.Count < PlateMax:
                var golden = IsGolden(i);
                pan = (Pan.Empty, 0);
                _plate.Enqueue(golden);
                if (golden) Score += Golden;
                Cue(golden ? "golden" : "plate", i);
                break;
        }
    }

    private void ServeTopping(int topping)
    {
        var g = -1;
        for (var i = 0; i < _guests.Count && g < 0; i++)
            if (_guests[i].Topping == topping) g = i;
        if (g < 0 || _plate.Count == 0) return;
        var golden = _plate.Dequeue();
        Score += (golden ? Serve : Serve / 2) + (_guests[g].Patience > Patience * 0.5 ? Fast : 0);
        _guests.RemoveAt(g);
        _served++;
        Cue("served", topping);
    }

    public override void Tick(in RunContext context)
    {
        var dt = context.Delta;
        _left -= dt;
        for (var i = 0; i < _pans.Length; i++)
        {
            ref var pan = ref _pans[i];
            if (pan.State != Pan.Cooking || (pan.Age += dt) <= BurnTime) continue;
            pan.State = Pan.Burnt;
            Score += Burnt;
            Cue("burnt", i);
        }
        for (var i = _guests.Count - 1; i >= 0; i--)
        {
            if ((_guests[i].Patience -= dt) > 0) continue;
            _guests.RemoveAt(i);
            Score += Leave;
            Cue("left");
        }
        if (_left > 8 && (_nextOrder -= dt) <= 0 && _guests.Count < MaxGuests)
        {
            _nextOrder = OrderEvery * (0.75 + _random.NextDouble() * 0.5);
            var topping = _random.Below(Toppings);
            _guests.Add(new Guest(topping));
            Cue("guest", topping);
        }
        if (_left <= 0) Finish(Math.Max(0, Score), failed: _served == 0);
    }
}
