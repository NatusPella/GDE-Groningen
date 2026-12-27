using Gde.Activities;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Football;
using Gde.Interiors;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Services;
using Gde.SideJobs;
using Gde.Story;
using Gde.Business;
using Gde.Combat;
using Gde.Places;
using Gde.Vehicles;
using Gde.Game.Craft;

namespace Gde.Game.Audio;

/// <summary>Who says a pool's line: the player's character, the other one of the two, a walker, or the pool's own speaker.</summary>
public enum VoiceRole { Own, Hero, Companion, Bubble }

public readonly record struct VoiceRequest(string Pool, VoiceRole Role = VoiceRole.Own, SpeechClass Class = SpeechClass.React,
    WorldPos? At = null, double Chance = 1, double Gap = 0);

/// <summary>
/// Which recorded pool an event asks for, for one player (the calls of the JavaScript game to lineVoiceFor, speakBubble,
/// sayJobLine and friends). Pure; keeps only what it needs to know which job a shift is.
/// </summary>
public sealed class VoiceTriggers(PlayerId me)
{
    /// <summary>Pools with recordings whose situation the port does not have (yet), by prefix.</summary>
    public static readonly (string Pool, string Reason)[] Waiting =
    [
        ("call.invite", "no incoming story calls"), ("call.jelle", "no phone calls with Jelle"),
        ("jelle.intro", "Jelle's post-story challenge film"), ("jelle.lead", "no live score of the race"), ("jelle.behind", "no live score of the race"),
        ("jelle.good", "no judged attempts of Jelle's challenges"), ("jelle.mark", "no judged attempts of Jelle's challenges"),
        ("koe.spotted", "cow chase stages"), ("koe.untie", "cow chase stages"), ("koe.alarm", "cow chase stages"), ("koe.chase", "cow chase stages"),
        ("koe.close", "cow chase stages"), ("koe.ram", "cow chase stages"), ("koe.broken", "cow chase stages"), ("koe.thanks", "cow chase stages"),
        ("koe.greet", "Ome Jan at the gate"), ("koe.duo", "cow chase stages"),
        ("wagon.rush", "no rush hour at the snack wagon"), ("wagon.open", "WagonGranted is never published"),
        ("swim.hello", "PlayerSwimming is never published"), ("swim.careful", "PlayerSwimming is never published"),
        ("career.trein", "the port awards no work in this trade"), ("career.padel", "the port awards no work in this trade"),
        ("career.race", "the port awards no work in this trade"), ("wagon.customer.leave", "no waiting customers at the snack wagon"),
        ("mission.drunk", "drunk extras of a mission"), ("mission.charge", "drunk extras of a mission"), ("museum.guard", "museum guards are not cued"),
        ("life.hardloper", "daily street life events"), ("life.toerist", "daily street life events"), ("life.wandelgroep", "daily street life events"),
        ("life.studentenfeest", "daily street life events"), ("pigeon.cop", "police in pigeon mode"), ("pigeon.anita", "pigeon spots refusing Tessa"),
        ("flavour.almosthome", "no arriving-home moment"), ("flavour.horse", "no Peerd spot"), ("flavour.gps_ring", "navigation has no ring voice"),
        ("flavour.nightshift", "no night drive moment"), ("worldend", "no world end spots"), 
        ("kermis.twins", "story ride with Durk and Douwe"), ("kermis.story", "story ride"),
        ("kermis.last", "no last ride call"), ("sms.bike", "bike messages"), ("sms.gate", "mission gate message"),
        ("sms.peerd", "Peerd messages"), ("sms.remindA", "step reminders"), ("sms.remindT", "step reminders"),
        ("card", "card texts not shown by the port"), ("hint.transit", "public transport hint card"),
        ("commentary.derby", "no live match"), ("commentary.kans", "no live match"),
        ("commentary.goalEigen", "no live match"), ("commentary.comeback", "no live match"), 
        ("commentary.wissel", "no live match"), 
        
        ("commentary.vrij", "no live match"), ("commentary.buitenspel", "no live match"), ("commentary.uit", "no live match"),
        ("commentary.vulling", "no live match"),
        ("commentary.bezitThuis", "no live match"), ("commentary.bezitUit", "no live match"), ("commentary.laatsteMinuut", "no live match"),
        ("commentary.spanning", "no live match"), ("commentary.manOfTheMatch", "no live match"), ("commentary.seizoenRonde", "no season round call"),
        ("commentary.bekerWedstrijd", "no cup matches"), ("commentary.europaWedstrijd", "no European matches"), ("commentary.sterGoal", "no star player goals"),
        ("commentary.sponsorRegel", "no sponsor breaks"),
    ];

    private readonly Dictionary<int, string> _shifts = [];
    private readonly HashSet<string> _worked = [];
    private int _stars;

    /// <summary>After a load: the next events tell what is going on.</summary>
    public void Reset()
    {
        _stars = 0;
        _shifts.Clear();
    }

    private static string JobPool(string job) => job is "nachtbezorger" or "krantenwijk" ? "bezorger" : job is "taxinacht" ? "taxi" : job is "lijn" or "museumbus" ? "bus" : job;

    private static string? TradeJob(string trade) => trade switch { "bezorg" => "bezorger", "taxi" => "taxi", "bus" => "bus", "water" => "rondvaart", "handhaving" => "fietsdepot", "klus" => "verhuizing", _ => null };

    private bool _secondHalf;

    private delegate void Asker(string pool, VoiceRole role = VoiceRole.Own, SpeechClass speech = SpeechClass.React,
        WorldPos? at = null, double chance = 1, double gap = 0);

    private void Match(string call, int team, Asker ask)
    {
        switch (call)
        {
            case "kickoff": ask(_secondHalf ? "commentary.tweedeHelft" : "commentary.start", gap: 20); break;
            case "goal": ask(team == 0 ? "commentary.goalThuis" : "commentary.goalUit"); break;
            case "save": ask("commentary.redding"); break;
            case "post": ask("commentary.paal"); break;
            case "foul": ask("commentary.overtreding", gap: 10); break;
            case "yellow": ask("commentary.geel"); break;
            case "red": ask("commentary.rood"); break;
            case "penalty": ask("commentary.strafschop"); break;
            case "corner": ask("commentary.hoek", gap: 10); break;
            case "throw": ask("commentary.ingooi", gap: 20); break;
            case "goalkick": ask("commentary.doelschop", gap: 20); break;
            case "halftime": ask("commentary.rust"); _secondHalf = true; break;
            case "fulltime": _secondHalf = false; break;
        }
    }

    public void For(IEvent happened, IAudioPlaces facts, List<VoiceRequest> into)
    {
        void Ask(string pool, VoiceRole role = VoiceRole.Own, SpeechClass speech = SpeechClass.React, WorldPos? at = null, double chance = 1, double gap = 0) =>
            into.Add(new VoiceRequest(pool, role, speech, at, chance, gap));
        void Walker(string pool, WorldPos? at, double chance = 1, double gap = 4)
        {
            if (at is not null) Ask(pool, VoiceRole.Bubble, SpeechClass.Ambient, at, chance, gap);
        }
        WorldPos? Here() => facts.Player(me);

        switch (happened)
        {
            // loopbaanbarks.js: not every time, at least 75 seconds apart
            case CareerWork e when e.Player == me: Ask($"career.{e.Trade}.{e.Level}", VoiceRole.Hero, chance: 0.4, gap: 75); break;
            case CareerLevelUp e when e.Player == me && TradeJob(e.Trade) is { } levelled: Ask($"job.{levelled}.level", speech: SpeechClass.Job); break;

            case JobStarted e when e.Starter == me:
            {
                var job = JobPool(e.Job);
                _shifts[e.Shift] = job;
                Ask(_worked.Add(job) ? $"job.{job}.intro" : $"job.{job}.greet", speech: SpeechClass.Job);
                Ask("jobduo.start", VoiceRole.Hero, chance: 0.5);
                Ask($"sms.job_{job}");
                break;
            }
            case SideJobRoundStarted e when _shifts.TryGetValue(e.Shift, out var job):
                Walker($"customer.{job}.hail", Here(), 0.8);
                Walker($"customer.{job}.cook", Here(), 0.8);
                Walker($"customer.{job}.hello", Here(), 0.8);
                Walker($"customer.{job}.protest", Here(), 0.8);
                Walker($"wagon.customer.greet", job == "snackwagen" ? Here() : null);
                if (job == "rondvaart") Ask("job.rondvaart.sight", VoiceRole.Hero, SpeechClass.Job);
                break;
            case SideJobVehicleRequested e when e.Driver == me && _shifts.GetValueOrDefault(e.Shift) == "verhuizing": Walker("customer.verhuizing.van", e.Where); break;
            case JobRoundCompleted e when _shifts.TryGetValue(e.Shift, out var job):
                Ask($"job.{job}.done", speech: SpeechClass.Job, chance: 0.6);
                Walker($"customer.{job}.done", Here());
                Walker($"customer.{job}.thanks", Here());
                Walker($"customer.{job}.{(e.Tip > 0 ? "warm" : "late")}", Here());
                Walker("wagon.customer.happy", job == "snackwagen" ? Here() : null);
                break;
            case JobFailed e when _shifts.TryGetValue(e.Shift, out var job):
                Ask($"job.{job}.fail", speech: SpeechClass.Job);
                Walker($"customer.{job}.broken", Here());
                Walker($"customer.{job}.win", Here());
                Walker("wagon.customer.wrong", job == "snackwagen" ? Here() : null);
                break;
            case JobEnded e when _shifts.Remove(e.Shift): Ask("jobduo.end", VoiceRole.Hero, chance: 0.5); break;

            case PedestrianDisturbance e:
                Walker(e.Kind switch
                {
                    DisturbanceKind.Gunshot or DisturbanceKind.Explosion => "walker.scream",
                    DisturbanceKind.Crash => "walker.film",
                    DisturbanceKind.Theft => "walker.theft",
                    _ => "walker.scream",
                }, e.Where, 0.6, 3);
                break;
            case PedestrianImpact e:
                Walker(e.Speed < 3 ? "walker.bump" : "walker.hurt", e.From);
                Walker("walker.carbump", e.Speed < 3 ? e.From : null);
                break;
            case WitnessReported e when e.Player == me: Walker("walker.call", e.Where); break;
            case CrimeCommitted e when e.Player == me && e.Kind == CrimeKind.Theft: Walker("walker.biketheft", e.Where, 0.5); break;
            case PlayerGreeted e when e.Player == me && e.Answered: Walker("walker.greet", Here()); break;
            case WantedChanged e when e.Player == me:
                if (e.Stars > 0 && _stars == 0) Walker("walker.police_coming", Here(), 0.5);
                if (e.Stars > _stars) Walker("cop", Here(), gap: 8);
                _stars = e.Stars;
                break;
            case VehicleEntered e when e.Player == me && facts.VehicleFamily(e.Vehicle) == "boat": Walker("water.greet", Here(), 0.5, 20); break;
            case VehicleImpact e when facts.VehicleFamily(e.Vehicle) == "boat": Walker("water.fast", e.Where); break;
            case VehicleImpact e when _shifts.ContainsValue("bus"): Walker("customer.bus.bump", e.Where, 0.6); break;

            case CraftNotice e when e.Player == me && e.Text.Id.StartsWith("craft.pigeon.", StringComparison.Ordinal):
                Walker(e.Text.Id[13..] switch { "hit" => "pigeon.ped", "score" => "pigeon.food", _ => "pigeon.coo" }, Here(), gap: 3);
                break;

            case AnimalDiscovered e when e.Player == me && e.Kind is AnimalKind.Cow or AnimalKind.RedCow: Ask("flavour.cow", speech: SpeechClass.Ambient, gap: 30); break;

            case AreaEntered { Area: { } area } e when e.Player == me && facts.AreaName(area) is { } name:
                switch (e.Level)
                {
                    case AreaLevel.Neighbourhood:
                        Ask($"wijk.{name}", speech: SpeechClass.Ambient, gap: 120);
                        Walker("flavour.park", name.Contains("plantsoen", StringComparison.OrdinalIgnoreCase) ? Here() : null, 0.5);
                        Walker("figure.vendor", name == "Binnenstad" ? Here() : null, 0.5, 60);
                        Walker("figure.bike", name == "Binnenstad" ? Here() : null, 0.1, 600);
                        break;
                    case AreaLevel.District: Walker("flavour.nickname", Here(), 0.3, 120); break;
                    case AreaLevel.Town: Ask($"village.{name}", VoiceRole.Own, SpeechClass.Ambient, gap: 120); break;
                    case AreaLevel.Municipality: Ask("landscape", speech: SpeechClass.Ambient, chance: 0.5, gap: 600); break;
                }
                break;

            case CityEventVisited e when e.Player == me:
                Walker(e.Id.Contains("kermis", StringComparison.Ordinal) ? "life.kermis" : e.Id.Contains("markt", StringComparison.Ordinal) ? "life.markt" : "life.artiest", Here());
                Walker("flavour.eventday", Here());
                break;

            case ActivityStarted e when e.Player == me:
                switch (e.Activity)
                {
                    case "carbid": Ask("carbid.start"); break;
                    case "kermis": Ask("kermis.start"); break;
                    case "padel": Ask("padel.start"); break;
                    case "penalty": Ask("commentary.start"); break;
                    case "voetbal": _secondHalf = false; break;
                    case "koe": Ask("koe.intro", speech: SpeechClass.Job); Ask("call.koe", speech: SpeechClass.Call); break;
                    case "fierljep-duel" or "skutsje": Ask("jelle.greet"); Ask("jelle.go"); break;
                }
                break;
            // the live match calls what happens (voetbalcommentaar.js); the value of a goal is the team that scored
            case ActivityCue e when e.Player == me && e.Cue.StartsWith("football.", StringComparison.Ordinal):
                Match(e.Cue[9..], (int)e.Value, Ask);
                break;
            case ActivityCue e when e.Player == me:
            {
                var cue = e.Cue.Split(':')[0];
                if (e.Activity == "carbid") Ask(cue switch { "early" => "carbid.early", "late" or "dud" => "carbid.late", "bang" => "carbid.good", "hit" => "carbid.hit", _ => "carbid.miss" }, gap: 2);
                else if (e.Activity == "kermis") Walker("kermis.bump", Here(), 0.5);
                else if (e.Activity == "padel" && cue is "point" or "game") Ask(e.Value == 0 ? "padel.score" : "padel.lost", chance: 0.6, gap: 8);
                else if (e.Activity is "voetbal" or "penalty")
                    Ask(cue switch { "goal" => "commentary.goalThuis", "save" => "commentary.redding", "bar" => "commentary.paal", "wide" or "over" => "commentary.schot", _ => "" });
                else if (e.Activity is "fierljep-duel" or "skutsje" && cue is "jump" or "splash" or "water") Ask(cue == "jump" ? "jelle.jump" : cue == "splash" ? "jelle.splash" : "jelle.wet", chance: 0.7);
                break;
            }
            case ActivityFinished e when e.Player == me:
            {
                var won = e.Place == 1 || e.Medal > 0;
                switch (e.Activity)
                {
                    case "carbid": Ask(won ? "carbid.endGood" : "carbid.endPoor"); break;
                    case "kermis": Ask("kermis.end"); break;
                    case "padel": Ask(won ? "padel.won" : "padel.lose"); break;
                    case "voetbal" or "penalty": Ask(won ? "commentary.eindWinst" : "commentary.eindVerlies"); break;
                    case "koe": Ask(won ? "koe.outro" : "koe.lost", speech: SpeechClass.Job); break;
                    case "fierljep-duel" or "skutsje": Ask(won ? "jelle.lose" : "jelle.win"); break;
                }
                Walker("flavour.kon_minder", e.Medal > 0 ? Here() : null, 0.5);
                break;
            }

            case FootballRoundPlayed e when e.Player == me:
                Ask("commentary.uitzending");
                Ask(e.For > e.Against ? "commentary.eindWinst" : e.For < e.Against ? "commentary.eindVerlies" : "commentary.eindGelijk");
                if (e.For > 0) Ask("commentary.goalThuis");
                if (e.Against > 0) Ask("commentary.goalUit");
                Walker("flavour.supporters", e.For > e.Against ? Here() : null);
                break;
            case FootballSeasonEnded e when e.Player == me:
                Ask("commentary.seizoenLaatste");
                Ask(e.Champion ? "commentary.seizoenTop" : "commentary.seizoenBodem");
                break;
            case FootballInjury e when e.Player == me: Ask("commentary.blessure"); break;
            case FootballCareerChanged e when e.Player == me && _worked.Add("football"): Ask("commentary.carriereDebuut"); break;
            case DailyTakings e when e.Player == me:
                Ask("sms.fjordPay");
                Ask(e.Report.OwnWagon > 0 ? "wagon.good" : "wagon.bad", gap: 300);
                break;
            case VehicleDeliveryPaid e when e.Player == me: Ask("call.henk", speech: SpeechClass.Call, chance: 0.5); break;
        }
    }
}
