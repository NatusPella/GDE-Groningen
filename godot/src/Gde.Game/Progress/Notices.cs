using Gde.Activities;
using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Football;
using Gde.Progress;
using Gde.Wardrobe;

namespace Gde.Game.Progress;

/// <summary>
/// The short messages of achievements, businesses and wardrobe for one player, fed with Simulation.LastEvents after
/// every step. Engine free; NoticeView draws it.
/// </summary>
public sealed class Notices(ProgressCatalog catalog, Func<TextKey, string> texts, Func<string, string?>? areaTitle = null, Func<TextKey>? companion = null)
{
    public const int Visible = 4;
    public const double Seconds = 5;
    private const int Keep = 20;

    private sealed class Entry(string text, double seconds)
    {
        public readonly string Text = text;
        public double Left = seconds;
    }

    private readonly List<Entry> _queue = [];

    public PlayerId Me { get; set; }

    /// <summary>The settings "Leestijd" and "Geen timer": how much longer a line stays.</summary>
    public Func<double> ReadingFactor { get; set; } = () => 1;

    /// <summary>A short line stays <see cref="Seconds"/>; a long one (the morning card) as long as it takes to read.</summary>
    private double Stay(string text) => Math.Max(Seconds, Gde.Ui.NoticeQueue.SecondsFor(text.Length)) * ReadingFactor();

    /// <summary>The words for events of systems that have no message of their own here (Feedback/FeedbackLines).</summary>
    public Func<IEvent, string?>? Extra { get; set; }

    /// <summary>Set while a business, farm, wardrobe or barber screen is open: only then refusals are ours to tell.</summary>
    public bool ShowRefusals { get; set; }

    /// <summary>Goes up when the visible lines change.</summary>
    public int Version { get; private set; }

    private int _stroked;

    public IEnumerable<string> Lines => _queue.Take(Visible).Select(e => e.Text);

    private string T(TextKey key) => texts(key);
    private string F(string key, params object[] args) => string.Format(texts(new TextKey(key)), args);

    public void Observe(IEvent happened)
    {
        // the moments of a new football rank come one after the other
        if (happened is FootballRankUp up)
        {
            if (up.Player == Me)
                foreach (var line in up.Lines) Add(T(line));
            return;
        }
        // a short talk with every new rank of the wagon (game/js/snackrankscenes.js)
        if (happened is BusinessNotice rank && rank.Player == Me && rank.Text.Id.StartsWith("business.snack.rank.", StringComparison.Ordinal) && int.TryParse(rank.Text.Id.AsSpan(20), out var reached) && reached is >= 2 and <= 6)
        {
            Add(T(rank.Text));
            for (var i = 0; i < 4; i++)
            {
                var line = new TextKey($"business.talk.{reached}.{i}");
                if (T(line) is var said && said != line.Id && said.Length > 0) Add(said);
            }
            return;
        }
        var text = happened switch
        {
            Gde.Wildlife.WildlifeSeen e when e.Player == Me => F("wildlife.seen", T(e.Name)),
            Gde.Activities.AnimalPetted e when e.Player == Me => ++_stroked % 10 == 0 ? T(new TextKey("wildlife.friend")) : F("wildlife.petted", e.Health),
            AchievementUnlocked e when e.Player == Me && catalog.Find(e.Id) is { } a => F("progressui.unlocked", T(new TextKey("progress.toast.one")), T(a.Title)),
            TallyReached e when e.Player == Me => F("progressui.tally." + e.Stat, e.Total),
            Gde.Police.RedLightRun e when e.Player == Me => T(new TextKey(e.Line < 0 ? "law.red.nobody" : $"law.red.{e.Line}")),
            // a ritual at both ends of a shift and a word from the customer (game/js/sidejobbeats.js)
            JobStarted e when e.Starter == Me => T(new TextKey("sidejobs.ritual.start")),
            JobRoundCompleted e when e.Aboard?.Contains(Me) == true => F(e.Flawless ? "sidejobs.ritual.happy" : "sidejobs.ritual.done", T(new TextKey($"sidejobs.ritual.customer.{(e.Base + e.Tip) % 4}"))),
            MilestoneReached e when e.Player == Me => T(new TextKey(e.Full ? "progress.milestone.full" : "progress.milestone.half"))
                .Replace("{category}", T(new TextKey("progress.category." + e.Category))),
            Told e when e.Player == Me => e.Line,
            Gde.Business.NeighboursNoticed e when e.Player == Me => e.Times <= 1 ? T(new TextKey("businessui.neighbours.first")) : F("businessui.neighbours.again", e.Times),
            AreaCompleted e when e.Player == Me && areaTitle?.Invoke(e.Area) is { } area => F("progressui.areas.done", area, e.Reward),
            ItemDiscovered { Set: "herkenningspunten" } e when e.Player == Me => F("progressui.album.seen", T(new TextKey($"activities.item.{e.Set}.{e.Item}"))),
            Gde.Activities.MovementImproved e when e.Player == Me => F("activities.movement.step", e.Step),
            Gde.Activities.HighPlaceReached e when e.Player == Me => T(new TextKey("activities.high." + e.Kind)),
            GestureMade e when e.Player == Me && companion is not null => F(e.Kiss ? "progressui.kiss" : "progressui.highfive", T(companion())),
            ReputationChanged { NewTier: true } e when e.Player == Me => F("progressui.reputation", T(e.Tier)),
            BusinessNotice e when e.Player == Me => T(e.Text),
            DailyTakings e when e.Player == Me => F("progressui.takings", e.Report.Net),
            PropertyTraded e when e.Player == Me => F(e.Sold ? "progressui.sold" : "progressui.bought", e.Amount),
            HairCut e when e.Player == Me => F("progressui.haircut", T(e.Line), T(e.Reaction)),
            FoodEaten { Food: ShopSystem.VendingItem } e when e.Player == Me => T(new TextKey("progressui.vending")),
            PurchaseUndone e when e.Player == Me => F("progressui.undone", e.Refund),
            PresetWorn e when e.Player == Me && e.Missing.Count > 0 => F("progressui.missing", e.Missing.Count),
            WardrobeRefused e when e.Player == Me => T(e.Why),
            Refused e when e.Player == Me && ShowRefusals => T(e.Why),
            FootballCareerStarted e when e.Player == Me => F(e.Place.Length > 0 ? "football.ui.started" : "football.ui.started_stadium",
                T(new TextKey("football.club." + e.Club)), T(new TextKey("football.club." + e.Opponent)), e.Place),
            FootballBeat e when e.Player == Me => T(e.Line),
            FootballSportsDay e when e.Player == Me => F("football.ui.sportsday.result", e.Total, T(new TextKey("football.medal." + e.Medal)), e.Amount),
            FootballContractEnded e when e.Player == Me => F("football.ui.contract_ended", e.Name),
            ClubTradeOffered e when e.Player == Me => F("football.ui.trade_offered", e.Name, e.Price),
            ClubTradeDone e when e.Player == Me => F(e.Accepted ? "football.ui.trade_done" : "football.ui.trade_declined", e.Name, e.Price),
            CarPartFound e when e.Player == Me => e.Found >= PartsCarSystem.Parts.Count
                ? T(new TextKey("progress.parts.all"))
                : F("progress.parts.found", T(new TextKey("progress.parts." + e.Part)), e.Found),
            PartsCarBuilt e when e.Player == Me => T(new TextKey("progress.parts.built")),
            LandNews e when e.Player == Me => F($"eco.news.{e.Kind.ToString().ToLowerInvariant()}", T(new TextKey($"eco.district.{e.District}"))),
            HoldingReport e when e.Player == Me => F("eco.report", e.Premiums, e.Hit),
            PartnerInvited e when e.Player == Me => T(new TextKey("eco.partner.invite")),
            PartnershipChanged e when e.Player == Me && e.Who != Me => T(new TextKey(e.Joined ? "eco.partner.joined" : "eco.partner.left")),
            LandCared e when e.Player == Me => F("eco.cared", e.Parcels, e.Cost),
            Gde.Incidents.MorningCard e when e.Player == Me => Morning(e),
            Gde.Incidents.BenchNote e when e.Player == Me => T(new TextKey($"incidents.bench.{e.Line}")),
            _ => Extra?.Invoke(happened),
        };
        if (text is not null) Add(text);
    }

    private string Morning(Gde.Incidents.MorningCard card)
    {
        var line = F("incidents.morning", card.Day);
        if (card.Earned > 0) line += " " + F("incidents.morning.earned", card.Earned);
        if (card.Party) line += " " + T(new TextKey("incidents.morning.party"));
        // what the day brings and what is coming (game/js/ochtendkaart.js)
        var today = Calendar.Special(card.Day);
        if (today is not null) line += " " + F("incidents.morning.today", T(today.Name));
        foreach (var next in Calendar.Upcoming(card.Day + 1, 2))
            if (next.Id != today?.Id)
            {
                line += " " + F("incidents.morning.coming", T(next.Name));
                break;
            }
        return line;
    }

    /// <summary>A line of the game itself, without an event behind it.</summary>
    public void Say(string text) => Add(text);

    private void Add(string text)
    {
        // the same message again only stays a little longer, also with another one in between
        if (_queue.Find(e => e.Text == text) is { } same)
        {
            same.Left = Stay(text);
            return;
        }
        if (_queue.Count >= Keep) _queue.RemoveAt(0);
        _queue.Add(new Entry(text, Stay(text)));
        Version++;
    }

    /// <summary>Only the visible lines age, so a burst is shown in turns.</summary>
    public void Advance(double delta)
    {
        var shown = Math.Min(Visible, _queue.Count);
        for (var i = shown - 1; i >= 0; i--)
            if ((_queue[i].Left -= delta) <= 0)
            {
                _queue.RemoveAt(i);
                Version++;
            }
    }
}
