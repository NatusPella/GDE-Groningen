using Gde.Core;

namespace Gde.SideJobs;

/// <summary>
/// The frying game of the snack wagon (game/js/snackfryrules.js, one to one): customers queue, a key lowers a basket
/// and the same key scoops it out in the golden window. Mistakes cost tip, never the shift. Snack indices are
/// friet, kroket, frikandel, eierbal and mayonnaise. Pure; golden.json holds a shift of the JavaScript rules.
/// </summary>
public sealed class FryerRules(Func<double> random)
{
    public const int Baskets = 3, Kinds = 5, Sauce = 4, TipMost = 2;
    public const double BaseStart = 0.5, BasePerSnack = 0.4, Patience = 40;
    private static readonly double[] CookTime = [5, 4, 3.5, 4.5];
    public static readonly TextKey[] Snacks = [new("sidejobs.snack.friet"), new("sidejobs.snack.kroket"), new("sidejobs.snack.frikandel"), new("sidejobs.snack.eierbal"), new("sidejobs.snack.saus")];
    private static readonly string[] Names = ["een_student", "een_bouwvakker", "een_opa_met_pet", "een_gezin", "een_fietser", "een_buschauffeur", "een_toerist", "een_supporter"];

    public sealed class Customer
    {
        public required TextKey Name;
        public readonly int[] Order = new int[Kinds];
        public double Wait;
        public bool Grumpy;
    }

    public enum Kind : byte { Arrive, Golden, Burnt, Grumpy, Idle, Add, Extra, Full, Drop, Raw, Served }

    /// <summary>Text and what fills its {0}; Base, Tip and Flawless with Served.</summary>
    public readonly record struct Happening(Kind Kind, TextKey Text = default, TextKey? Of = null, double Base = 0, int Tip = 0, bool Flawless = false);

    private readonly List<Customer> _queue = [];
    private readonly List<(int Snack, double Time)> _fryer = [];
    private readonly int[] _tray = new int[Kinds];
    private double _time, _nextArrival = 0.8;

    public int Level { get; set; } = 1;
    public bool Feast { get; set; }
    public int Served { get; private set; }
    public int Mistakes { get; private set; }
    public IReadOnlyList<Customer> Queue => _queue;
    public IReadOnlyList<int> Tray => _tray;
    public List<Happening> Events { get; } = [];

    /// <summary>Most waiting, seconds between arrivals and fried snacks per order, by how many were served.</summary>
    public static (int MaxQueue, double Arrive, int Low, int High) Busy(int served, bool feast)
    {
        var normal = served < 2 ? (1, 6.0, 1, 1) : served < 6 ? (2, 9.0, 1, 2) : (3, 7.0, 2, 3);
        return feast && served >= 2 ? (4, 5.0, 2, 3) : normal;
    }

    public double GoldenWindow => 3 - Math.Min(4, Math.Max(0, Level - 1)) * 0.25;

    public double CookedPart(int snack)
    {
        foreach (var b in _fryer)
            if (b.Snack == snack) return Math.Min(1, b.Time / CookTime[snack]);
        return 0;
    }

    public (bool In, bool Ready) Frying(int snack)
    {
        foreach (var b in _fryer)
            if (b.Snack == snack) return (true, b.Time >= CookTime[snack]);
        return (false, false);
    }

    public int Missing(int snack) => _queue.Count > 0 ? Math.Max(0, _queue[0].Order[snack] - _tray[snack]) : 0;

    private int Pick(int count) => (int)Math.Floor(random() * count) % count;

    private void Arrive()
    {
        var busy = Busy(Served + _queue.Count, Feast);
        if (_queue.Count >= busy.MaxQueue) return;
        var c = new Customer { Name = JobRules.Lit(Names[Pick(Names.Length)]) };
        var count = busy.Low + (int)Math.Floor(random() * (busy.High - busy.Low + 1));
        for (var i = 0; i < count; i++) c.Order[Pick(Sauce)]++;
        if (random() < 0.5) c.Order[Sauce] = 1;
        _queue.Add(c);
        _nextArrival = _time + busy.Arrive * (0.8 + random() * 0.4);
        Events.Add(new(Kind.Arrive));
    }

    private void Mistake(Kind kind, string slug, TextKey? of = null)
    {
        Mistakes++;
        Events.Add(new(kind, JobRules.Lit(slug), of));
    }

    public void Step(double delta)
    {
        Events.Clear();
        if (!(delta > 0)) return;
        _time += delta;
        if (_time >= _nextArrival) Arrive();
        for (var i = _fryer.Count - 1; i >= 0; i--)
        {
            var (snack, was) = _fryer[i];
            var now = was + delta;
            _fryer[i] = (snack, now);
            if (was < CookTime[snack] && now >= CookTime[snack]) Events.Add(new(Kind.Golden));
            if (now <= CookTime[snack] + GoldenWindow) continue;
            _fryer.RemoveAt(i);
            Mistake(Kind.Burnt, "0_verbrand_weggooien_en_opnieuw", Snacks[snack]);
        }
        foreach (var c in _queue)
        {
            c.Wait += delta;
            var size = 0;
            foreach (var n in c.Order) size += n;
            if (c.Grumpy || c.Wait <= Patience + size * 4) continue;
            c.Grumpy = true;
            Events.Add(new(Kind.Grumpy, JobRules.Lit("0_moppert_dat_duurt_lang_geen_fooi"), c.Name));
        }
    }

    public void Press(int snack)
    {
        Events.Clear();
        if (snack is < 0 or >= Kinds) return;
        if (_queue.Count == 0) { Events.Add(new(Kind.Idle, JobRules.Lit("nog_geen_klant_aan_het_luik"))); return; }
        if (snack == Sauce)
        {
            if (Missing(snack) > 0) { _tray[snack]++; Events.Add(new(Kind.Add)); }
            else Mistake(Kind.Extra, "saus_waar_niemand_om_vroeg_zonde");
            FinishIfDone();
            return;
        }
        var basket = _fryer.FindIndex(b => b.Snack == snack);
        if (basket < 0)
        {
            if (_fryer.Count >= Baskets) Events.Add(new(Kind.Full, JobRules.Lit("alle_mandjes_hangen_in_het_vet")));
            else { _fryer.Add((snack, 0)); Events.Add(new(Kind.Drop)); }
            return;
        }
        var time = _fryer[basket].Time;
        _fryer.RemoveAt(basket);
        if (time < CookTime[snack]) { Mistake(Kind.Raw, "0_te_vroeg_eruit_slap_opnieuw", Snacks[snack]); return; }
        if (Missing(snack) <= 0) { Mistake(Kind.Extra, "een_0_te_veel_die_gaat_weg", Snacks[snack]); return; }
        _tray[snack]++;
        Events.Add(new(Kind.Add));
        FinishIfDone();
    }

    private void FinishIfDone()
    {
        if (_queue.Count == 0) return;
        for (var i = 0; i < Kinds; i++)
            if (Missing(i) > 0) return;
        var c = _queue[0];
        var fried = 0;
        for (var i = 0; i < Sauce; i++) fried += c.Order[i];
        var flawless = !c.Grumpy && Mistakes == 0;
        var text = flawless ? "0_is_blij_goudbruin_en_snel" : c.Grumpy ? "0_betaalt_maar_zonder_fooi" : "0_betaalt_met_wat_minder_fooi";
        Events.Add(new(Kind.Served, JobRules.Lit(text), c.Name, BaseStart + fried * BasePerSnack, c.Grumpy ? 0 : Math.Max(0, TipMost - Mistakes), flawless));
        _queue.RemoveAt(0);
        Array.Clear(_tray);
        Mistakes = 0;
        Served++;
    }

    /// <summary>A second pair of hands calms the one at the hatch.</summary>
    public void Calm()
    {
        if (_queue.Count > 0) _queue[0].Wait = 0;
    }
}
