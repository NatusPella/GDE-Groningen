using Gde.Activities;
using Gde.Combat;
using Gde.Core;
using Gde.Linked.Audio;
using Gde.Police;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Tests;

public static class AudioTests
{
    private static readonly PlayerId Me = new(1), Other = new(2);
    private static readonly string Data = Path.Combine(RulesSource.Godot, "data-src", "audio");

    private static string Read(string file) => File.ReadAllText(Path.Combine(Data, file));

    private sealed class Places : IAudioPlaces
    {
        public WorldPos? Station(int station) => station == 1 ? new WorldPos(10, 0) : null;
        public string? VehicleFamily(EntityId vehicle) => "tractor";
    }

    private static List<Cue> Cues(IEvent happened)
    {
        var cues = new List<Cue>();
        AudioCues.For(happened, Me, new Places(), cues);
        return cues;
    }

    private static bool Known(string key) => Array.IndexOf(Synth.Keys, key) >= 0 || Synth.Keys.Any(k => k.StartsWith(key + "_", StringComparison.Ordinal)) || Read("sfx.json").Contains($"\"{key}\"", StringComparison.Ordinal) || Read("sfx.json").Contains($"\"{key}_0\"", StringComparison.Ordinal);

    [Test]
    public static void WorldSoundsAreHeardByAllAndPersonalOnesByTheirPlayer()
    {
        Check.Equal("synth_gun_pistol,synth_gun_echo", string.Join(",", Cues(new WeaponFired(Other, "pistol", new WorldPos(1, 2), 0)).Select(c => c.Key)));
        Check.Equal(1, Cues(new MoneyChanged(Me, 50, new TextKey("x"))).Count);
        Check.Equal(0, Cues(new MoneyChanged(Other, 50, new TextKey("x"))).Count);
        Check.Equal(0, Cues(new StepCompleted(Other, "M01", 10)).Count);
        // no sound on success
        Check.Equal(0, Cues(new StepCompleted(Me, "M01", 10)).Count);
        Check.Equal(3, Cues(new TrainDeparted(default, 1)).Count);
        Check.Equal(0, Cues(new TrainDeparted(default, 2)).Count, "unknown place");
    }

    [Test]
    public static void EveryCueKeyHasASound()
    {
        var events = new List<IEvent>
        {
            new VehicleImpact(default, default, 1), new VehicleExploded(default, default), new Explosion(Me, default, true),
            new TrainArrived(default, 1), new TrainDeparted(default, 1), new BusBoarded(Me, default), 
            new MissionFailed(Me, "M01"), new WantedChanged(Me, 2, 0),
        };
        foreach (var weapon in new[] { "pistol", "uzi", "shotgun", "vuurwerk", "waterpistool" }) events.Add(new WeaponFired(Me, weapon, default, 0));
        foreach (var surface in Enum.GetValues<HitSurface>()) events.Add(new WeaponHit(Me, "pistol", surface, default));
        foreach (var cue in new[] { "bang", "splash", "bite", "cast", "catch:snoek", "shot", "goal", "save", "bar", "checkpoint", "hole", "crash", "pour", "miss" })
            events.Add(new ActivityCue(Me, "x", cue, 0));
        events.Add(new ActivityCue(Me, "carillon", "perfect", 0));
        foreach (var happened in events)
        {
            var cues = Cues(happened);
            Check.That(cues.Count > 0, $"{happened} is silent");
            foreach (var cue in cues) Check.That(Known(cue.Key), $"unknown sound {cue.Key}");
        }
        foreach (var kind in Enum.GetValues<Gde.Countryside.AnimalKind>())
            if (AudioCues.Animal(kind) is { } key) Check.That(Known(key), key);
    }

    [Test]
    public static void NoSynthSoundIsCutOffAtFullScale()
    {
        foreach (var key in Synth.Keys)
        {
            var (_, samples) = Synth.Render(key);
            Check.That(samples.Max(Math.Abs) <= 0.9f, key + " clips");
        }
    }

    // the share of the energy above about 4 kHz; a high hiss is what makes water and steps sound nasty
    private static double Top(string key)
    {
        var (seconds, samples) = Synth.Render(key);
        var k = 1 - Math.Exp(-Math.Tau * 4000 * seconds / samples.Length);
        double low = 0, above = 0, all = 0;
        foreach (var s in samples)
        {
            low += k * (s - low);
            above += (s - low) * (s - low);
            all += s * s;
        }
        return above / all;
    }

    [Test]
    public static void WaterSoundsAreSoftAtTheTopAndTheHarbourIsNoPulsingHiss()
    {
        foreach (var key in Synth.Keys.Where(k => k.StartsWith("synth_wade", StringComparison.Ordinal) || k.StartsWith("synth_swim", StringComparison.Ordinal) || k == "synth_harbour"))
            Check.That(Top(key) < 0.2, $"{key} hisses: {Top(key):0.00}");
        var (seconds, _) = Synth.Render("synth_harbour");
        Check.That(seconds >= 4 && Synth.Loops("synth_harbour"), "a bed is long and loops");
    }

    [Test]
    public static void EveryGunHasItsOwnRealShot()
    {
        var seen = new HashSet<string>();
        foreach (var weapon in new[] { "pistol", "revolver", "uzi", "karabijn", "mitrailleur", "shotgun", "jachtgeweer", "dubbelloops" })
        {
            var shot = Cues(new WeaponFired(Me, weapon, default, 0))[0];
            Check.That(Known(shot.Key) && seen.Add($"{shot.Key} {shot.Pitch} {shot.Gain}"), weapon + " sounds like another gun");
        }
        foreach (var key in Synth.Keys.Where(k => k.StartsWith("synth_gun_", StringComparison.Ordinal) && k != "synth_gun_echo"))
        {
            var (_, samples) = Synth.Render(key);
            // the bang is at once and then dies away
            var rate = Synth.Rate(key);
            Check.That(samples.Take(rate / 50).Max(Math.Abs) > 0.5f && samples.Skip(samples.Length * 3 / 4).Max(Math.Abs) < 0.15f, key);
        }
    }

    [Test]
    public static void FeetInTheAirOrInTheWaterMakeNoSteps()
    {
        var feet = new FootstepClock();
        var events = new List<FootEvent>();
        var x = 0.0;
        void Run(FootMode mode, double seconds, double speed, bool rising = false)
        {
            for (var t = 0.0; t < seconds; t += 1.0 / 60)
                if (feet.Move(mode, new WorldPos(x += speed / 60, 0), 1.0 / 60, false, rising) is { } e) events.Add(e);
        }
        Run(FootMode.Ground, 2, 3);
        Check.That(events.Count > 2 && events.All(e => e.Kind == FootKind.Step), "walking steps");
        events.Clear();
        Run(FootMode.Air, 0.7, 3, rising: true);
        Check.Equal(FootKind.Jump, events.Single().Kind, "no step while in the air");
        events.Clear();
        Run(FootMode.Ground, 1.0 / 60, 3);
        Check.Equal(FootKind.Land, events.Single().Kind);
        events.Clear();
        Run(FootMode.Air, 0.1, 3);
        Run(FootMode.Ground, 0.02, 3);
        Check.That(events.All(e => e.Kind == FootKind.Step), "a kerb is no landing");
        events.Clear();
        Run(FootMode.Swim, 3, 1.8);
        Check.That(events.Count is >= 2 and <= 4 && events.All(e => e.Kind == FootKind.Stroke), $"strokes, not steps: {events.Count}");
        events.Clear();
        Run(FootMode.Climb, 0.6, 1);
        Run(FootMode.Ground, 1.0 / 60, 0);
        Check.Equal(FootKind.ClimbOut, events.Single().Kind);
    }

    [Test]
    public static void SynthSoundsStayInRangeAndAreAudible()
    {
        foreach (var key in Synth.Keys)
        {
            var (seconds, samples) = Synth.Render(key);
            Check.That(seconds > 0 && samples.All(s => s is >= -1 and <= 1), key);
            Check.That(samples.Max(Math.Abs) > 0.1, key + " is silent");
        }
    }

    [Test]
    public static void SynthBedsLoopWithoutATickAndDoNotHiss()
    {
        foreach (var key in Synth.Keys.Where(Synth.Loops))
        {
            var (_, samples) = Synth.Render(key);
            // the step over the seam is like any other step
            var largest = samples.Zip(samples.Skip(1), (a, b) => Math.Abs(b - a)).Max();
            Check.That(Math.Abs(samples[0] - samples[^1]) <= largest, key + " ticks at the seam");
        }
        foreach (var key in new[] { "synth_surf", "synth_reed" })
        {
            var (_, samples) = Synth.Render(key);
            // white noise changes more from sample to sample than its own level
            var steps = samples.Zip(samples.Skip(1), (a, b) => (double)(b - a) * (b - a)).Sum();
            Check.That(steps < 0.8 * samples.Sum(s => (double)s * s), key + " is hiss");
        }
    }

    [Test]
    public static void FootstepsFollowTheWalk()
    {
        var feet = new FootstepClock();
        var steps = 0;
        // 2.4 m/s for ten seconds, positions updating at half the frame rate
        for (var i = 0; i < 1200; i++)
            if (feet.Tick(new WorldPos(i / 2 * 0.04, 0), 1.0 / 120) is { Running: false }) steps++;
        var expected = 24 / FootstepClock.Stride(2.4, false);
        Check.That(Math.Abs(steps - expected) < 3, $"{steps} steps, expected {expected:0}");
        Check.That(feet.Tick(new WorldPos(900, 0), 1.0 / 60) is null, "a jump is not a step");
        var last = "";
        for (var i = 0; i < 20; i++)
        {
            var key = feet.Key("steiger", false, 0.1);
            Check.That(key != last && Known(key), key);
            last = key;
        }
        Check.Equal("ren", FootstepClock.Surface("stoep", true));
        Check.Equal("gras", FootstepClock.Surface("gras", true));
    }

    [Test]
    public static void PassersbySayEveryLineOnceAndNotInTheWrongWeather()
    {
        var lines = StreetVoices.Parse(Read("barks.json"));
        var random = new Random(4);
        var street = new StreetVoices(lines, random.NextDouble);
        Passerby[] people = [new(7, new WorldPos(5, 0)), new(8, new WorldPos(60, 0))];
        var heard = new List<string>();
        for (var now = 0.0; now < 4000; now += 1)
            if (street.Update(now, people, default, wet: true, night: true) is { } bark)
            {
                Check.Equal(7L, bark.Speaker);
                var line = lines.Single(l => l.Text == bark.Line);
                Check.That(line.When is null, "a dry or day line at a wet night");
                heard.Add(bark.Line.Id);
            }
        var allowed = lines.Count(l => l.When is null);
        Check.Equal(allowed, heard.Take(allowed).Distinct().Count());
        for (var i = 0; i < 34; i++) Check.That(lines.Any(l => l.Id == i), $"line {i}");
    }

    [Test]
    public static void MusicFollowsTheEvents()
    {
        var tracker = new ScoreTracker(ScoreData.Parse(Read("score.json")), Me);
        var places = new Places();
        tracker.Note(new StageStarted(Me, "M01", 0, null), places);
        Check.Equal("missie_komisch", tracker.Want(false));
        Check.Equal("menu", tracker.Want(true));
        tracker.Note(new ActivityStarted(Me, "padel"), places);
        Check.Equal("padel", tracker.Want(false));
        tracker.Note(new ActivityFinished(Me, "padel", 1, 0, 1, 0, false), places);
        tracker.Note(new StepCompleted(Me, "M01", 0), places);
        Check.Equal(null, tracker.Want(false));
        tracker.Note(new VehicleEntered(Other, default, 0), places);
        Check.Equal(null, tracker.Want(false));
        tracker.Note(new VehicleEntered(Me, default, 0), places);
        Check.Equal("boerderij", tracker.Want(false));
        tracker.Note(new WantedChanged(Me, 3, 0), places);
        Check.Equal(3, tracker.Stars);
        tracker.Reset();
        Check.Equal(null, tracker.Want(false));
    }

    [Test]
    public static void ChaseAndMenuAreDebounced()
    {
        var director = new ScoreDirector();
        string? Run(double seconds, string? want, int stars)
        {
            string? key = null;
            for (var t = 0.0; t < seconds; t += 0.1) key = director.Update(0.1, want, stars);
            return key;
        }
        Check.Equal(null, Run(1, null, 1));
        Check.Equal("chase", Run(1.5, null, 1));
        Check.Equal("chase_vlucht", Run(0.1, null, 3));
        Check.Equal("chase_vlucht", Run(3, "menu", 3));
        Check.Equal("menu", Run(6, "menu", 3));
        Check.Equal("menu", Run(1, null, 3));
        Check.Equal("chase_vlucht", Run(2, null, 3));
        Check.Equal(null, Run(7, null, 0));
    }

    [Test]
    public static void EveryMusicFileExists()
    {
        var audio = Path.Combine(RulesSource.Repo, "game", "audio");
        var score = ScoreData.Parse(Read("score.json"));
        var keys = score.Files.Keys.Concat(score.Moods.Select(m => m.Key)).Concat(score.Jobs.Values)
            .Concat(["chase", "chase_vlucht", "race", "kart", "padel", "golf", "klimtoren", "trein", "bus", "boerderij", "vlucht", "fiets", "menu", "pvp", "thema"]);
        foreach (var key in keys)
            Check.That(score.Path(key) is { } path && File.Exists(Path.Combine(audio, path)), "no file for " + key);
    }

    [Test]
    public static void RadioTalkIsVoicedAndDoesNotRepeatItself()
    {
        var random = new Random(2);
        var talk = RadioTalk.Parse(Read("talk.json"), random.NextDouble);
        var radio = RadioData.Parse(Read("radio.json"));
        var texts = RulesSource.Texts().ToDictionary(t => t.Key, t => t.Value);
        var audio = Path.Combine(RulesSource.Repo, "game", "audio");
        foreach (var programme in radio.Programmes)
            for (var i = 0; i < programme.Talk.Length; i++)
                foreach (var line in talk.Segment(talk.NextKind(programme), 0.5, false))
                {
                    Check.That(texts.ContainsKey(line.Speaker) && texts.ContainsKey(line.Line), line.Line);
                    if (line.Clip is { } clip) Check.That(File.Exists(Path.Combine(audio, clip)), clip);
                }
        var first = talk.Segment("ident", 0, false)[0].Line;
        for (var i = 0; i < 3; i++) Check.That(talk.Segment("ident", 0, false)[0].Line != first, "repeated too soon");
        var copy = RadioTalk.Parse(Read("talk.json"), random.NextDouble);
        copy.Load(talk.Recent, talk.Turns);
        Check.Equal(talk.NextKind(radio.Programmes[0]), copy.NextKind(radio.Programmes[0]));
    }
}
