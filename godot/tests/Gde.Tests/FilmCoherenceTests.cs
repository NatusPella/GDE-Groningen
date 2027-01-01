using Gde.Core;
using Gde.Cutscenes;
using Gde.Linked.Characters;
using Gde.Wardrobe;

namespace Gde.Tests;

/// <summary>Who is on screen in a film, what they wear and what they carry.</summary>
public static class FilmCoherenceTests
{
    private static readonly Lazy<CutsceneDef[]> Films = new(() => [.. CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All]);
    private static readonly Lazy<FigurePack> Pack = new(() => FigurePack.Load(Path.Combine(RulesSource.Godot, "data-src", "wardrobe", "figures.bin.gz")));

    private static CutsceneDef Film(string id) => Films.Value.First(f => f.Id == id);

    private static void None(List<string> wrong, string what) =>
        Check.That(wrong.Count == 0, $"{wrong.Count} {what}: {string.Join("; ", wrong.Take(8))}");

    private static string Source(params string[] parts) => File.ReadAllText(Path.Combine([RulesSource.Godot, "src", "Gde.Game", .. parts]));

    // the director walks the list once: an effect out of order comes late and holds back those after it
    [Test]
    public static void TheEffectsOfAFilmAreInOrderOfTime()
    {
        var late = new List<string>();
        foreach (var file in Directory.GetFiles(Path.Combine(RulesSource.Godot, "data-src", "cutscenes"), "cutscenes.act*.json"))
        {
            using var json = System.Text.Json.JsonDocument.Parse(File.ReadAllText(file));
            foreach (var film in json.RootElement.GetProperty("cutscenes").EnumerateArray())
            {
                if (!film.TryGetProperty("fx", out var effects)) continue;
                var last = 0.0;
                foreach (var effect in effects.EnumerateArray())
                {
                    var at = effect.GetProperty("t").GetDouble();
                    if (at < last) late.Add(string.Create(System.Globalization.CultureInfo.InvariantCulture, $"{film.GetProperty("id").GetString()} at {at}"));
                    last = at;
                }
            }
        }
        Check.That(late.Count == 0, "effects out of order: " + string.Join(", ", late.Take(8)));
    }

    [Test]
    public static void AFilmDressesNobodyOverTheirOwnClothes()
    {
        // only an actor that the film marks as playing a sport gets a kit; the leads never are
        Check.That(Source("Cutscenes", "CutsceneView.cs").Split('\n').Where(l => l.Contains(".Dress(")).All(l => l.Contains(".Sport)")), "a film puts a fixed kit over its actors");
        Check.That(Source("Characters", "CharacterRenderer.cs").Contains("person.Style.Length > 0 && (!kit.Sport"), "fixed colours overwrite a wardrobe style");
    }

    [Test]
    public static void ASportKitKeepsTheOwnFigure()
    {
        var own = new PersonStyle(true, "bob", 3, 4, HairCover.Full, 1.04f, 0.94f, ["zonnehoed.geel", "snor.natuur", "rok.felrood"], 0x336699);
        var kit = new PersonStyle(true, "ponytail", 0, 0, HairCover.Full, 1, 1, ["voetbalshirt_effen.rood", "gympen.wit"]);
        var worn = StreetOutfits.SportOn(own, kit);
        Check.That((worn.HairStyle, worn.Skin, worn.Hair, worn.Height, worn.Width, worn.Eyes) == ("bob", 3, 4, 1.04f, 0.94f, 0x336699), "head, hair and body");
        Check.Equal("voetbalshirt_effen.rood;gympen.wit;snor.natuur", string.Join(';', worn.Pieces));
    }

    [Test]
    public static void ThePeopleOfTheStoryLookLikeThemselves()
    {
        foreach (var id in (string[])["jelle", "berend", "trijntje", "mem", "klaas", "veldkamp", "sander", "hayo", "aaltje", "hindrik", "bert", "eppo"])
            Check.That(Pack.Value.FigureFor(id) is not null, id + " has no figure");
        var wrong = new List<string>();
        foreach (var film in Films.Value)
            foreach (var actor in film.Actors)
                if (Pack.Value.FigureFor(actor.Id) is { } figure && Pack.Value.Cast(figure).Female != actor.Female)
                    wrong.Add($"{film.Id}: {actor.Id} as {figure}");
        None(wrong, "actors in the figure of another sex");
    }

    [Test]
    public static void WhatIsCarriedGoesWithItsCarrier()
    {
        var wrong = new List<string>();
        var carried = 0;
        foreach (var film in Films.Value)
        {
            var staged = new Choreography(film);
            for (var t = 0.0; t < film.Duration; t += 0.25)
                for (var p = 0; p < film.Props.Length; p++)
                {
                    if (staged.CarrierOf(p, t) is not { } who) continue;
                    var prop = staged.Prop(p, t);
                    if (!staged.Visible(who, t))
                    {
                        if (prop.Visible) wrong.Add($"{film.Id} {t:0.0}: {film.Props[p].Id} hangs in the air without {film.Actors[who].Id}");
                        continue;
                    }
                    carried++;
                    var (_, height, _) = PropShapes.Size(film.Props[p].Kind, film.Props[p].Foot);
                    var feet = staged.Actor(who, t).At;
                    var apart = Math.Sqrt(Math.Pow(prop.At.F - feet.F, 2) + Math.Pow(prop.At.S - feet.S, 2));
                    // nothing in front of the face, nothing through the body
                    if (prop.At.H - feet.H + height > 1.45 && height < 1) wrong.Add($"{film.Id} {t:0.0}: {film.Props[p].Id} up to {prop.At.H + height:0.00}");
                    if (apart < 0.2) wrong.Add($"{film.Id} {t:0.0}: {film.Props[p].Id} inside {film.Actors[who].Id}");
                }
        }
        Check.That(carried > 500, $"only {carried} carried things seen");
        None(wrong, "carried things out of place");
    }

    [Test]
    public static void ASecondThingPutsTheFirstOneDown()
    {
        var film = Film("h7-wijziging");
        var staged = new Choreography(film);
        var wrong = new List<string>();
        for (var a = 0; a < film.Actors.Length; a++)
        {
            var picked = film.Cues.Where(c => c.Actor == film.Actors[a].Id && c.Carry is not null).OrderBy(c => c.T).ToArray();
            for (var i = 1; i < picked.Length; i++)
            {
                if (picked[i].Carry == picked[i - 1].Carry) continue;
                var first = Array.FindIndex(film.Props, p => p.Id == picked[i - 1].Carry);
                var at = staged.Prop(first, picked[i].T + 0.1).At;
                if (at.H > 0.01) wrong.Add($"{film.Props[first].Id} stays at {at.H:0.00} m");
            }
        }
        None(wrong, "things left in the air");
    }

    [Test]
    public static void EveryCarriedThingHasAShapeOfItsOwnKind()
    {
        var wrong = new List<string>();
        foreach (var film in Films.Value)
            foreach (var cue in film.Cues.Where(c => c.Carry is not null))
                if (film.Props.FirstOrDefault(p => p.Id == cue.Carry) is not { } prop || PropShapes.Of(prop.Kind, prop.Foot) is null)
                    wrong.Add($"{film.Id}: {cue.Carry}");
        None(wrong, "carried things nobody drew");
        Check.Equal("touw", Film("h8-rubberboot").Props.First(p => p.Id == "touw").Kind);
        Check.Equal("sokken", Film("N12").Props.First(p => p.Id == "sokken").Kind);
    }

    [Test]
    public static void TheSpeakerWhoStandsThereIsTheSpeaker()
    {
        foreach (var (id, actor) in new[] { ("h3-concierge", "boelens"), ("h3x-balie", "boelens"), ("h3-plantsoen", "wiersma"), ("h3x-label", "wiersma"),
                     ("h12d-joost", "joost"), ("h5d-joost", "joost"), ("d16x-route", "joost"), ("J6", "beppe") })
            Check.That(Film(id).Lines.Any(l => l.Actor == actor), $"{id}: no line for {actor}");
        Check.That(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "cutscenes.nl.json")).Contains("Mevrouw Venema, conciërge") &&
            !File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "cutscenes.nl.json")).Contains("Mevrouw Boelens"), "the name card says another name than the lines");
    }

    [Test]
    public static void TheChurchyardStaysAClosedSet()
    {
        foreach (var id in (string[])["h16-oudwoude", "h16-oudwoude.2"]) Check.Equal("oudwoude", Film(id).Set);
        Check.That(!FilmRules.InRealBuilding("oudwoude") && !FilmRules.InRealBuilding(null) && FilmRules.InRealBuilding("flat"), "which sets go in a building");
    }

    [Test]
    public static void TheOtherHeroIsDressedByWhoPlaysThem()
    {
        PlayerId me = new(1), mate = new(2);
        var played = new Dictionary<PlayerId, Hero> { [me] = Hero.Tammo, [mate] = Hero.Anita };
        Check.Equal(mate, Heroes.PlayedBy(Hero.Anita, me, p => played[p], [me, mate]));
        Check.Equal(me, Heroes.PlayedBy(Hero.Tammo, me, p => played[p], [me, mate]));
        Check.Equal(me, Heroes.PlayedBy(Hero.Anita, me, p => played[p], [me]));
        Check.Equal(me, Heroes.PlayedBy(Hero.Tammo, mate, p => played[p], [me, mate]));
    }
}
