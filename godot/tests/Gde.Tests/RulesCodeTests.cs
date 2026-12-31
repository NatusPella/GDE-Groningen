using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>Code gates: no Dutch player text or Dutch names in code (ADR 0027), no Godot below the game layer.</summary>
public static class RulesCodeTests
{
    /// <summary>Words that mark a literal as Dutch prose and do not occur in English code.</summary>
    private static readonly Regex DutchProse = new(
        @"\b(?:de|het|een|je|jij|niet|geen|naar|voor|wordt|deze|dit|maar|ook|nog|wel|kun|kunt|kan|moet|met|zijn|bij|uit|aan)\b", RegexOptions.IgnoreCase);

    /// <summary>A literal put straight into a visible property: any word in it is player text.</summary>
    private static readonly Regex VisibleProperty = new(@"\b(?:Text|TooltipText|PlaceholderText|Title|DialogText|OkButtonText)\s*=\s*$");

    /// <summary>Dutch words that are no English words; a part of a camel-case name may not be one of these.</summary>
    private static readonly HashSet<string> DutchWords = new((
        "speler spelers voertuig voertuigen fiets fietser straat huis winkel geld missie verhaal opslaan bewaar tegel wereld brug sluis trein boer " +
        "tijd uur dag nacht weer regen zon voetganger politie boete gezocht winst prijs bedrag koop verkoop tekst naam lijst aantal lengte " +
        "breedte hoogte snelheid richting afstand bereken zoek maak haal geef krijg nieuwe oude eerste laatste volgende vorige klaar bezig " +
        "wacht voorstel sessie verbinding bericht bestand knop venster scherm geluid kaart gebouw weg rijden lopen stuur toets instelling " +
        "instellingen beloning voortgang gesprek telefoon zender verkeer stoplicht kruispunt voorrang dienst vliegen coop").Split(' '),
        StringComparer.OrdinalIgnoreCase);

    private static readonly string[] EngineFree = ["Gde.Core", "Gde.World", "Gde.Simulation", "Gde.Net", "Gde.Launcher"];

    private static IEnumerable<string> Code() => RulesSource.Files("src", "*.cs").Concat(RulesSource.Files("tools", "*.cs"));

    // names and signs of the world that the baker took over from the JavaScript game, painted into the tiles.
    // At most this many per file, so nothing new slips in; moving them to data-src is still to be done.
    private static readonly Dictionary<string, int> WorldNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["tools/Gde.Baker/DetailData.cs"] = 44,
        ["tools/Gde.Baker/DetailFlavour.cs"] = 12,
        ["tools/Gde.Baker/Halls/HallDetail.cs"] = 1,
        ["tools/Gde.Baker/Halls/HallPlans.cs"] = 10,
        ["tools/Gde.Baker/Halls/Home.cs"] = 1,
        ["tools/Gde.Baker/Interiors/Flats.cs"] = 1,
        ["tools/Gde.Baker/Interiors/OwnModel.cs"] = 1,
        ["tools/Gde.Baker/Interiors/Places.cs"] = 25,
        ["tools/Gde.Baker/models/Kits/LandmarkParams.Church.cs"] = 2,
        ["tools/Gde.Baker/models/Markets/MarketModels.cs"] = 1,
        // names on signs in the world and of places
        ["src/Gde.Game/Cutscenes/CutsceneView.cs"] = 1,
        ["src/Gde.Game/Decor/MarktSigns.cs"] = 1,
        // real neighbourhoods by name, to choose what stands in front of the houses
        ["tools/Gde.Baker/StreetClutter.cs"] = 1,
        ["src/Gde.Game/Decor/PancakeBoat.cs"] = 1,
        ["src/Gde.Game/Living/OpenAirPool.cs"] = 1,
        ["src/Gde.Game/Living/TaxiRanks.cs"] = 1,
        ["src/Gde.Simulation/Pedestrians/DistrictVoices.cs"] = 2,
        // bynames of made-up farm hands
        ["src/Gde.Simulation/Economy/FarmStaffSystem.cs"] = 6,
        // a pattern over goal texts, not a text itself
        ["src/Gde.Game/Ui/Logic/GoalPlace.cs"] = 1,
        // told when the game itself is broken, the text tables maybe with it
        ["src/Gde.Core/FrameGuard.cs"] = 16,
    };

    private static IEnumerable<string> DutchParts(string name) =>
        Regex.Matches(name, @"\p{Lu}?\p{Ll}+|\p{Lu}+(?!\p{Ll})").Select(m => m.Value).Where(DutchWords.Contains);

    private static bool IsPlayerText(string codeBefore, string literal)
    {
        var words = Regex.Replace(literal, @"\{[^{}]*\}", " ");
        if (VisibleProperty.IsMatch(codeBefore)) return Regex.IsMatch(words, @"\p{L}{2,}");
        return Regex.IsMatch(words, @"\p{L}+\s+\p{L}+") && DutchProse.IsMatch(words);
    }

    [Test]
    public static void DetectorsWork()
    {
        var (code, literals) = RulesSource.Lex("// \"comment\"\nvar a = '\"'; label.Text = \"Opslaan\"; Log($\"Je hebt geen geld {a}\"); var voertuigLijst = @\"x\";");
        Check.Equal(3, literals.Count, "literals");
        Check.That(IsPlayerText(code[..literals[0].Index], literals[0].Text), "visible property");
        Check.That(IsPlayerText(code[..literals[1].Index], literals[1].Text), "Dutch sentence");
        Check.That(!IsPlayerText("", "tile is not on the road"), "English sentence");
        Check.Equal(2, DutchParts("voertuigLijst").Count(), "Dutch name parts");
    }

    // the engine gets bare pointers: see MeshSurfaces, a direct call crashed the game in the tile upload
    [Test]
    public static void MeshSurfacesGoThroughTheSafeHelper() => RulesSource.NoFindings(
        Code().Where(f => !f.EndsWith("MeshSurfaces.cs", StringComparison.Ordinal) && RulesSource.Lex(File.ReadAllText(f)).Code.Contains(".AddSurfaceFromArrays("))
            .Select(RulesSource.Relative),
        "AddSurfaceFromArrays; gebruik mesh.AddSurface (MeshSurfaces)");

    // a small 3D picture has pipelines of its own: without the warm-up the first one opened stands still for seconds
    [Test]
    public static void EveryPreviewViewIsWarmedBehindTheLoadingScreen()
    {
        var warm = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Warmup.cs"));
        RulesSource.NoFindings(
            Code().SelectMany(f => Regex.Matches(RulesSource.Lex(File.ReadAllText(f)).Code, @"class (\w+)[^{;]*:\s*SubViewportContainer\b")
                .Select(m => m.Groups[1].Value)).Where(name => !warm.Contains($"{name}(", StringComparison.Ordinal)),
            "preview niet opgewarmd in Warmup.cs (Views)");
    }

    // a file that makes a viewport of its own is warmed, or listed here with the reason why not
    [Test]
    public static void EveryViewportOfItsOwnIsWarmedOrKnown()
    {
        string[] known =
        [
            // warmed: the classes of these files are in Warmup.Views
            "FarmPreview.cs", "PortraitPreview.cs", "ItemPreviewView.cs", "VehiclePreviewView.cs", "FigurePreview.cs", "HomeRoomView.cs",
            // a flat picture of the plates, and pictures made while the world is drawn
            "PlateDraw.cs", "Portraits.cs",
            // tools of the tests and the audit
            "Catalogue.cs", "VehicleSheet.cs", "Main.Audit.cs", "Main.Figures.cs", "Main.Riders.cs",
        ];
        var warm = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Warmup.cs"));
        if (!warm.Contains("HomeRoomView.Rooms(", StringComparison.Ordinal)) throw new Exception("Warmup.cs warmt de woningen niet op");
        RulesSource.NoFindings(
            Code().Where(f => Regex.IsMatch(RulesSource.Lex(File.ReadAllText(f)).Code, @"new SubViewport\b(?!Container)") && !known.Contains(Path.GetFileName(f)))
                .Select(RulesSource.Relative),
            "eigen viewport zonder opwarmen: zet de view in Warmup.cs");
    }

    // any setting (a lesson that was shown, the day last played) sends all settings to the game again
    [Test]
    public static void TheQualityIsOnlySetUpWhenItChanges()
    {
        var atmosphere = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Atmosphere", "AtmosphereDirector.cs"));
        if (!atmosphere.Contains("_applied == (quality, _picture)) return;", StringComparison.Ordinal))
            throw new Exception("SetQuality bouwt bij elke instelling alles opnieuw op; dat hapert tientallen pipelines lang");
    }

    // with the default of 8 MB a tile that comes in meant some ten collections in one frame, 50 ms together
    [Test]
    public static void TheGarbageCollectorHasRoomForATile()
    {
        var runtime = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "runtimeconfig.template.json"));
        if (!runtime.Contains("\"System.GC.Gen0MaxBudget\"", StringComparison.Ordinal)) throw new Exception("runtimeconfig.template.json zet het gen0-budget niet meer");
    }

    // a record read on the game thread stood the picture still for 20 to 200 ms
    [Test]
    public static void MusicAndVoiceAreReadBesideTheGame()
    {
        var audio = Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Audio");
        RulesSource.NoFindings(
            new[] { "Voice", "Radio", "Score", "Story", "Venue", "Bikes" }
                .Where(part => File.ReadAllText(Path.Combine(audio, $"AudioDirector.{part}.cs")).Contains("_clips.Load(", StringComparison.Ordinal)),
            "muziek of spraak wordt op de speldraad van schijf gelezen; gebruik Later");
    }

    // the runtime collects by itself; asked for after every journey it was some 40 whole collections in ten minutes
    [Test]
    public static void ALaterLoadCollectsBesideTheGame()
    {
        var warm = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Main.Warm.cs"));
        if (!warm.Contains("GCCollectionMode.Forced, false)", StringComparison.Ordinal) || warm.Split("GCCollectionMode.Aggressive").Length != 2)
            throw new Exception("Main.Warm.cs ruimt na later laden niet meer naast het spel op");
    }

    // the first implement, field or herd somebody bought compiled its pipelines in the middle of play
    [Test]
    public static void WhatIsBoughtIsWarmed()
    {
        var warm = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Main.Warm.cs"));
        if (!warm.Contains("Warmup.Bought(", StringComparison.Ordinal)) throw new Exception("Main.Warm.cs warmt niet op wat na een aankoop in de wereld komt");
    }

    // the first goal somebody set compiled the pipelines of the marks that show the way
    [Test]
    public static void TheWayToAGoalIsWarmed()
    {
        var warm = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Main.Warm.cs"));
        if (!warm.Contains("Concat(GoalMarks())", StringComparison.Ordinal)) throw new Exception("Main.Warm.cs warmt de wegwijzers niet op");
    }

    // a fixed spot in the city asked every frame from far away read its tiles from disk again after each time they were
    // dropped, with the game waiting: frames of half a second in the jobs on the coast
    [Test]
    public static void TheHeightOfAFixedSpotIsAskedOnce()
    {
        foreach (var (file, once) in new[]
        {
            ("Markt/MarktView.cs", "built.Height ??= ground("), ("Landmarks/LandmarkView.cs", "_heights[i] ??= ground("),
            ("Forum/ForumView.cs", "_foot ??= ground("), ("Folk/FolkView.cs", "if (near) node.Position = Scene(ground(spot)"), ("Main.Forum.cs", "_forumFoot ??= "), ("Effects/WorldEffects.cs", "_towerFoot ??= "),
        })
        {
            var text = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", file));
            if (!text.Contains(once, StringComparison.Ordinal)) throw new Exception($"{file} vraagt de hoogte van een vaste plek weer elk beeld");
        }
    }

    // after a jump the views asked for ground that was still on disk, and the traffic and the lights far from the
    // player read tiles that had just been dropped: each question stood the game still until its tile was in
    [Test]
    public static void NothingWaitsForATileAfterAJumpOrFarAway()
    {
        foreach (var (file, kept) in new[]
        {
            ("Main.cs", "!_ready && _land && !_session.TerrainReady("), ("GameWorld.cs", "Terrain.ForumFoot"),
            ("Street/SignalLamps.cs", "_built != network && Loaded(network)"), ("Main.Hud.cs", "terrain.IsLoaded(i, j) ? at : Focus"),
            ("Interiors/WindowRoomMap.cs", "terrain.Ready("), ("Main.Warm.cs", "Concat(OnTheRoad())"),
        })
        {
            var text = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", file));
            if (!text.Contains(kept, StringComparison.Ordinal)) throw new Exception($"{file} wacht weer op een tegel of warmt niet meer op");
        }
    }

    // a picture node made for its texture alone is never freed: the combat hud made one every frame, 120.000 of them
    // after half an hour of play
    [Test]
    public static void NoNodeIsMadeForItsTextureAlone()
    {
        var alone = new System.Text.RegularExpressions.Regex(@"\b(Picture|Rect|IconRect)\([^;]*\)\.Texture\b");
        foreach (var file in Directory.EnumerateFiles(Path.Combine(RulesSource.Godot, "src", "Gde.Game"), "*.cs", SearchOption.AllDirectories))
        {
            if (file.Contains(".godot", StringComparison.Ordinal)) continue;
            if (alone.IsMatch(File.ReadAllText(file))) throw new Exception($"{Path.GetFileName(file)} maakt een knoop voor alleen zijn plaatje: gebruik UiKit.Art");
        }
    }

    // a sound read from disk at its first use held up a frame
    [Test]
    public static void TheSoundEffectsAreReadAhead()
    {
        var director = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Audio", "AudioDirector.cs"));
        if (!director.Contains("_clips.ReadAhead(\"sfx\")", StringComparison.Ordinal)) throw new Exception("De geluidjes worden weer pas bij het eerste gebruik van schijf gelezen");
    }

    [Test]
    public static void EveryJobVehicleIsWarmed()
    {
        var data = Path.Combine(RulesSource.Godot, "data-src");
        var jobs = Gde.SideJobs.SideJobData.Load(Path.Combine(data, "sidejobs"));
        var catalog = Gde.Vehicles.VehicleCatalog.Parse(File.ReadAllText(Path.Combine(data, "vehicles", "vehicles.json")));
        var warm = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Main.Warm.cs"));
        if (!warm.Contains("SideJobs.Data.Vehicles", StringComparison.Ordinal)) throw new Exception("Main.Warm.cs warmt de voertuigen uit de data niet op");
        RulesSource.NoFindings(
            jobs.Jobs.Values.Where(j => j.Vehicle is not null && (!jobs.Vehicles.Contains(j.Vehicle) || catalog.All.All(s => s.Id != j.Vehicle)))
                .Select(j => j.Id + ": " + j.Vehicle),
            "voertuig van een bijbaan niet opgewarmd of niet in de catalogus");
    }

    [Test]
    public static void NoDutchPlayerTextInCode()
    {
        var findings = new List<string>();
        foreach (var file in Code())
        {
            var (code, literals) = RulesSource.Lex(File.ReadAllText(file));
            var found = literals.Where(l => IsPlayerText(code[..l.Index], l.Text))
                .Select(l => $"{RulesSource.Relative(file)}:{l.Line}: \"{l.Text}\"").ToList();
            if (found.Count > WorldNames.GetValueOrDefault(RulesSource.Relative(file))) findings.AddRange(found);
        }
        RulesSource.NoFindings(findings, "spelertekst als stringliteral; gebruik een TextKey");
    }

    [Test]
    public static void NoDutchIdentifiers()
    {
        var findings = new List<string>();
        foreach (var file in Code())
        {
            var (code, _) = RulesSource.Lex(File.ReadAllText(file));
            findings.AddRange(from Match m in Regex.Matches(code, @"\b[\p{L}_]\w*")
                              where DutchParts(m.Value).Any()
                              select $"{RulesSource.Relative(file)}: {m.Value}");
        }
        RulesSource.NoFindings(findings, "Nederlandse of coop-identifier (ADR 0027)");
    }

    [Test]
    public static void NoDutchFileNames() => RulesSource.NoFindings(
        new[] { "src", "tools", "tests", "data-src", "text" }.SelectMany(d => RulesSource.Files(d, "*"))
            .Select(RulesSource.Relative)
            // the data moved over from game/ keeps its names (ADR 0027): it was never part of this check
            .Where(path => !path.StartsWith("data-src/shared/", StringComparison.Ordinal))
            .Where(path => path.Split('/').Any(part => DutchParts(part.Split('.')[0].Replace('_', ' ')).Any())),
        "Nederlandse of coop-bestandsnaam (ADR 0027)");

    [Test]
    public static void NoGodotBelowTheGame()
    {
        var findings = new List<string>();
        foreach (var project in EngineFree)
        {
            foreach (var file in RulesSource.Files($"src/{project}", "*.cs"))
                if (Regex.IsMatch(RulesSource.Lex(File.ReadAllText(file)).Code, @"\bGodot\b")) findings.Add(RulesSource.Relative(file));
            foreach (var file in RulesSource.Files($"src/{project}", "*.csproj"))
                if (Regex.IsMatch(File.ReadAllText(file), "Godot|Gde\\.Game")) findings.Add(RulesSource.Relative(file));
        }
        RulesSource.NoFindings(findings, "Godot-verwijzing in Core/World/Simulation/Net");
    }
}
