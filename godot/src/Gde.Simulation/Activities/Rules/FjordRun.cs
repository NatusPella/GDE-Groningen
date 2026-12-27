using Gde.Core;

namespace Gde.Activities;

/// <summary>
/// A shift at the hatch of the own snack wagon after the story (game/js/pg_foodtruck.js). Primary with Index puts a snack
/// on the tray, Secondary serves, Extra empties the tray. A right order pays the price and a tip for speed; a wrong or late
/// one walks. Busy depends on the spot, the hour and the rain.
/// </summary>
public sealed class FjordRun : ActivityRun
{
    public const double Shift = 75;
    public const int QueueMax = 4;
    /// <summary>Snacks on the hatch: the text is activitiesui.snack.{id}.</summary>
    public static readonly (string Id, double Price)[] Menu =
        [("eierbal", 3.5), ("frikandel", 2.5), ("kroket", 2.5), ("mayo", 3), ("oorlog", 3.8), ("kaas", 2.8)];
    private const double PatienceMin = 17, PatienceMax = 23, WalkUp = 3;

    public sealed class Customer
    {
        public required int[] Order { get; init; }
        public required double Max { get; init; }
        public double Patience;
        public double Walking = WalkUp;
        public bool Arrived => Walking <= 0;
    }

    private readonly DeterministicRandom _random;
    private readonly string _spot;
    private readonly List<Customer> _queue = [];
    private readonly List<int> _tray = [];
    private double _spawn = 1;

    public FjordRun(RunSetup setup)
    {
        _random = new DeterministicRandom(setup.Seed);
        _spot = setup.Definition.Id[(setup.Definition.Id.IndexOf('-') + 1)..];
    }

    public double Left { get; private set; } = Shift;
    public IReadOnlyList<Customer> Queue => _queue;
    public IReadOnlyList<int> Tray => _tray;
    public int Served { get; private set; }
    public int Wrong { get; private set; }
    public int Lost { get; private set; }

    private int? _medal;
    public override int? Medal => _medal;

    /// <summary>Customers per about nine seconds at this spot.</summary>
    public static double Level(string spot, double hour, bool rain)
    {
        bool Between(double a, double b) => a <= b ? hour >= a && hour < b : hour >= a || hour < b;
        return spot switch
        {
            "grotemarkt" => Between(11, 14) ? 1.3 : Between(17, 20) ? 1.2 : Between(1, 7) ? 0.3 : 0.8,
            "vismarkt" => Between(11, 18) ? 0.8 : Between(22, 6) ? 0.2 : 0.5,
            "noorderplantsoen" => rain ? 0.2 : Between(12, 20) ? 1.3 : 0.5,
            "euroborg" => Between(14, 17) || Between(19.5, 22.5) ? 1.6 : 0.15,
            "poelestraat" => Between(22, 4) ? 1.5 : 0.2,
            _ => 0.5,
        };
    }

    private void Arrive(Customer customer) => _queue.Add(customer);

    private void Spawn()
    {
        var order = new int[1 + _random.Below(3)];
        for (var i = 0; i < order.Length; i++) order[i] = _random.Below(Menu.Length);
        var patience = PatienceMin + _random.NextDouble() * (PatienceMax - PatienceMin);
        Arrive(new Customer { Order = order, Max = patience, Patience = patience });
    }

    public override void Press(ActivityPress press, in RunContext context)
    {
        if (Done) return;
        switch (press.Button)
        {
            case Buttons.Primary when press.Index >= 0 && press.Index < Menu.Length && _tray.Count < 6:
                _tray.Add(press.Index);
                break;
            case Buttons.Extra:
                _tray.Clear();
                break;
            case Buttons.Secondary when _tray.Count > 0 && _queue.Count > 0 && _queue[0].Arrived:
                Serve(_queue[0]);
                _queue.RemoveAt(0);
                _tray.Clear();
                break;
        }
    }

    private void Serve(Customer customer)
    {
        if (!customer.Order.Order().SequenceEqual(_tray.Order()))
        {
            Wrong++;
            Cue("wrong_order");
            return;
        }
        var price = customer.Order.Sum(i => Menu[i].Price);
        var pay = Math.Round(price + price * 0.5 * Math.Max(0, customer.Patience / customer.Max));
        Served++;
        Score += pay;
        PendingMoney += (long)pay;
        Cue("snack_sold", pay);
    }

    public override void Tick(in RunContext context)
    {
        if (Done) return;
        Left -= context.Delta;
        _spawn -= context.Delta;
        if (Left > 6 && _spawn <= 0 && _queue.Count < QueueMax)
        {
            Spawn();
            var level = Level(_spot, context.World.Hour, context.World.Rain);
            _spawn = Math.Max(2.2, (6 + _random.NextDouble() * 3) / Math.Max(0.3, level));
        }
        for (var i = _queue.Count - 1; i >= 0; i--)
        {
            var c = _queue[i];
            if (!c.Arrived) { c.Walking -= context.Delta; continue; }
            c.Patience -= context.Delta * (i == 0 ? 1 : 0.45);
            if (c.Patience > 0) continue;
            _queue.RemoveAt(i);
            Lost++;
            Cue("walked");
            if (i == 0) _tray.Clear();
        }
        if (Left > 0) return;
        var good = Served >= 3 && Served >= Wrong + Lost;
        _medal = !good ? 0 : Served >= 8 && Wrong + Lost == 0 ? 3 : Served >= 6 ? 2 : 1;
        Finish(Score);
    }
}
