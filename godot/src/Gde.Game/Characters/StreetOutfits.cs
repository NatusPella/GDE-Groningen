using Gde.Pedestrians;
using Gde.Wardrobe;

namespace Gde.Game.Characters;

/// <summary>
/// The summer clothes of everybody in the street, out of the wardrobe: a fixed pool of outfits, one of which follows from
/// the seed, the age and the <see cref="StreetDress"/> the simulation put in the seed. The same seed gives the same
/// person on every screen, and the pool bounds how many meshes there are. No engine calls.
/// </summary>
public static class StreetOutfits
{
    public enum Kind { Student, Casual, Smart, Work, Outdoor, Sport, Evening, Elderly }

    // one outfit per line: the pieces, "item.colour"; warm weather only and nothing that is a costume in daily life
    private static readonly string[][] Men =
    [
        [ // students
            "tshirt.wit baggy_jeans.lichtjeans canvas_sneakers.wit",
            "print_shirt.zwart cargo_kort.olijf retro_sneakers.creme rugzak_student.zwart",
            "oversized_hoodie.olijf korte_broek.zand dad_sneakers.wit",
            "tshirt.groen jeans.jeans gympen.wit rugzak.zwart",
            "linnen_overhemd.wit bermuda.kaki slides.zwart zonnebril.zwart",
            "slogan_shirt.creme cargo_wijd.zwart canvas_sneakers.zwart",
            "lange_mouw.grijs wijde_broek.olijf loafers.schoenzwart",
            "singlet.marine sweatshort.grijs slipons.zwart sportpet.zwart",
            "bandshirt.zwart korte_broek.marine gympen.wit polsbandje.groen",
            "hoodie_merk.grijs baggy_jeans_gescheurd.lichtjeans retro_sneakers.wit bucket_hat.zwart",
            "hoodie.bos trainingsbroek_dun.grijs slides.zwart blikje.wit",
            "tshirt.wit olijf_jasje.olijf wijde_broek.zand canvas_sneakers.wit koffiebeker.wit",
            "tshirt.zwart bermuda.kaki teenslippers.zwart bandana.rood kralen.turquoise",
            "lange_mouw.bos jeans.jeans klompjes.geel",
        ],
        [ // ordinary
            "polo.marine chino.zand gympen.donkerbruin",
            "tshirt.grijs jeans.nachtblauw gympen.wit horloge.zwart",
            "polo.bos korte_broek.marine retro_sneakers.wit",
            "zomerhemd.lichtblauw jeans.antraciet canvas_sneakers.wit",
            "tshirt.zwart jeans.diepzwart gympen.schoenzwart",
            "henley.wit chino.olijf bootschoenen.cognac",
            "breton_shirt.marine bermuda.creme sportsandaal.zwart zonnebril.zwart",
            "polo.wit jeans.jeans gympen.ecru pet.marine",
            "tshirt.rood korte_broek.kaki sportsandaal.olijf",
            "zomerhemd.mosterd chino.marine instappers.cognac",
            "print_shirt.wit cargo_kort.kaki gympen.donkerbruin",
            "tshirt.blauw jeans.zand gympen.ecru rugzak.marine",
            "tshirt.wit jack.blauw jeans.nachtblauw gympen.ecru stadjerspet.roest",
            "lange_mouw.grijs zomerjas.zand chino.marine loafers.cognac",
            "tshirt.grijs trackjacket.marine jeans.antraciet retro_sneakers.creme",
            "polo.marine chino.zand instappers.cognac koffiebeker.wit",
            "tshirt.blauw korte_broek.marine teenslippers.turquoise zonnebril.zwart",
        ],
        [ // smart
            "overhemd.wit chino.marine instappers.cognac horloge.cognac",
            "overhemd.lichtblauw colbert.marine chino.zand loafers.donkerbruin",
            "polo.marine pantalon.grijs nette_schoenen.schoenzwart horloge.lichtgrijs",
            "linnen_overhemd.lichtblauw linnen_broek.zand instappers.donkerbruin",
            "overhemd.roze chino.marine loafers.cognac schoudertas.cognac",
            "tshirt.wit trench.camel pantalon.grijs nette_schoenen.schoenzwart",
            "overhemd.wit trench.marine pantalon.zwart chelsea_h4.zwart horloge.lichtgrijs",
        ],
        [ // work
            "tshirt.grijs werkbroek.grijs veiligheidsschoen.schoenzwart",
            "polo.marine werkbroek.marine veiligheidsschoen.donkerbruin horloge.zwart",
            "tshirt.zwart werkbroek.olijf veiligheidsschoen.donkerbruin pet.zwart",
            "polo.wit cargo_wijd.grijs wandelschoen.grijs",
            "tshirt.grijs hivisvest.oranje werkbroek.marine veiligheidsschoen.schoenzwart bouwhelm.geel",
            "tshirt.zwart hivisvest.geel werkbroek.grijs veiligheidsschoen.donkerbruin",
            "tshirt.wit overall.blauw werkbroek.marine laarzen.donkerbruin platpet.kaki",
            "tshirt.grijs werkjack.kaki cargo_wijd.zwart wandelschoen.donkerbruin",
            "overhemd.lichtblauw uniformjas.marine pantalon.zwart nette_schoenen.schoenzwart operatorpet.marine",
            "tshirt.wit schipperjas.geel werkbroek.marine laarzen.donkerbruin zuidwester.geel",
            "overhemd.wit horecaschort.zwart pantalon.zwart nette_schoenen.schoenzwart",
            "schort.creme chino.olijf gympen.donkerbruin pet.wit",
        ],
        [ // village and outdoors
            "zomerhemd.olijf bermuda.kaki wandelschoen.donkerbruin platte_pet_zomer.kaki",
            "tshirt.grijs jeans.bruin laarzen.donkerbruin",
            "polo.bos cargo_kort.olijf wandelschoen.kaki zonnebril.zwart",
            "zomerhemd.zand jeans.nachtblauw gympen.donkerbruin pet.groen",
            "tshirt.wit cargo_wijd.kaki wandelschoen.olijf rugzak.bos",
            "zomerhemd.zand korte_broek.kaki sportsandaal.olijf zonnehoed.creme cameratas.zwart",
            "tshirt.groen regenjas.antraciet jeans.jeans laarzen.donkerbruin",
            "polo.marine jeans.jeans wandelschoen.donkerbruin nekdoek.rood",
            "polo.wit cargo_kort.olijf wandelschoen.kaki baret.marine herbruikfles.wit",
            "lange_mouw.grijs jeans.nachtblauw klompjes.cognac platpet.bruin",
        ],
        [ // sport
            "singlet.felrood hardloopshort.marine hardloopschoen.oranje sportsokken.wit",
            "technisch_shirt.blauw hardloopshort.zwart hardloopschoen.blauw sportsokken.zwart hoofdband.wit",
            "compressieshirt.zwart sportlegging.zwart mesh_veterschoenen.grijs",
            "clubshirt.wit voetbalshort_vrij.blauw hardloopschoen.mint sporttas.zwart",
            "wielershirt.geel wielerbroek.zwart hardloopschoen.blauw fietshelm.wit fietshandschoen.zwart bidon.wit",
            "wielershirt.rood wielershort.zwart hardloopschoen.oranje fietshelm.rood sportbril.zwart",
            "technisch_shirt.zwart bikeshort.antraciet hardloopschoen.oranje sportsokken.wit heupgordel.zwart polsbandje.geel",
            "voetbalshirt_streep.groen voetbalbroekje.zwart voetbalsokken.groen noppen_semi.zwart scheenbeschermers.wit",
            "technisch_shirt.blauw trainingsbroek.marine retro_sneakers.wit sporttas.zwart",
        ],
        [ // evening
            "overhemd.wit jeans.diepzwart loafers.schoenzwart",
            "tshirt.wit leren_jack.zwart jeans.nachtblauw canvas_sneakers.zwart",
            "linnen_overhemd.olijf chino.kaki instappers.cognac",
            "tshirt.zwart denim_jasje.jeans jeans.antraciet hightops.wit",
            "polo.rood pantalon.zwart chelsea_h0.donkerbruin",
            "tshirt.grijs trackjacket_dun.marine jeans.jeans retro_sneakers.marine",
            "bandshirt.bordeaux jeans.diepzwart hightops.zwart polsbandje.rood",
            "tshirt.wit denim_jasje.nachtblauw jeans.nachtblauw chelsea_h4.donkerbruin ketting.lichtgrijs",
            "hoodie.zwart jeans.antraciet retro_sneakers.creme hanger.lichtgrijs",
            "tshirt.wit korte_broek.marine gympen.wit feestoren.roze polsbandje.geel",
        ],
        [ // older
            "overhemd.lichtblauw vest_gebreid.marine lichte_broek.zand comfortschoenen.wit platte_pet_zomer.grijs leesbril.zwart",
            "pullover_v.grijs pantalon.grijs nette_schoenen.schoenzwart",
            "polo.lichtblauw lichte_ritsjas.zand lichte_broek.creme nette_schoenen.donkerbruin",
            "zomerhemd.creme chino.olijf comfortschoenen.grijs zonnehoed.zand",
            "polo.lichtblauw pantalon.marine instappers.cognac leesbril.zwart",
            "overhemd.wit chino.grijs comfortschoenen.schoenzwart horloge.cognac",
            "overhemd.wit vest_gebreid.marine lichte_broek.zand comfortschoenen.grijs baret.marine wandelstok.donkerbruin",
            "polo.lichtblauw pantalon.grijs nette_schoenen.donkerbruin platpet.lichtgrijs wandelstok.donkerbruin",
            "zomerhemd.creme lichte_broek.creme pantoffels.marine leesbril.zwart",
            "overhemd.lichtblauw zomerjas.zand pantalon.grijs comfortschoenen.schoenzwart rollator.grijs",
        ],
    ];

    private static readonly string[][] Women =
    [
        [ // students
            "crop_cami.zwart baggy_jeans.lichtjeans slides.zwart tote.creme",
            "oversized_sweater.creme rokje_plooi.zwart canvas_sneakers.wit",
            "tshirt.wit legging_78.zwart dad_sneakers.wit rugzak_student.marine",
            "crop_longsleeve.lavendel cargo_wijd.olijf retro_sneakers.creme",
            "zomerjurkje_bloem.lichtblauw canvas_sneakers.wit",
            "print_shirt.mint korte_broek.blauw slipons.wit rugzak_student.zwart",
            "blouse.geel linnen_broek.wit sportsandaal.grijs",
            "tshirt.zwart rokje_ruches.lavendel plateau_sneakers.wit haarclip.goud",
            "bandshirt.zwart rokje_plooi.zwart hightops.zwart polsbandje.rood",
            "halter_bloem.lavendel baggy_jeans_gescheurd.lichtjeans jelly_sandalen.roze armband.turquoise",
            "hoodie_merk.grijs legging_hoog.zwart retro_sneakers.creme herbruikfles.wit",
            "tshirt.wit gebreid_vest_kort.lavendel baggy_jeans.lichtjeans mary_janes.zwart koffiebeker.wit",
            "sportbh_racerback.marine bikeshort.zwart slides.zwart yogamat.lavendel",
            "halter_minijurk.koraal canvas_sneakers.wit krans.roze kralen.knalroze",
        ],
        [ // ordinary
            "blouse.turquoise jeans.nachtblauw ballerinas.zwart",
            "tshirt.grijs jeans.antraciet gympen.wit schoudertas.cognac",
            "breton_shirt.rood korte_broek.marine canvas_sneakers.wit",
            "zomerjurkje_bloem.geel ribbelsandaal.wit",
            "blouse_bloem.roze lichte_broek.creme espadrilles.creme",
            "tshirt.wit wijde_broek.olijf sportsandaal.olijf",
            "jurk.zeeblauw slides.wit tote.olijf",
            "polo.wit rok.jeans canvas_sneakers.marine",
            "tshirt.oranje jeans.jeans slipons.creme",
            "zomerhemd.creme linnen_broek.olijf gladiatorsandaal.cognac",
            "tshirt.rood jeans.zand retro_sneakers.wit rugzak.bordeaux",
            "blouse.geel rokje_plooi_lang.marine ballerinas.creme",
            "tshirt.wit korte_jas.rood jeans.antraciet laarzen.donkerbruin",
            "blouse.turquoise zomerjas.lichtblauw jeans.wit instappers.cognac",
            "tshirt.grijs trackjacket.bordeaux legging_hoog.zwart retro_sneakers.wit",
            "tshirt.wit olijf_jasje.zand jeans.jeans enkellaars_blok_h4.cognac",
            "blouse.geel rok.jeans klompjes.wit hanger.mosterd",
            "zomerjurkje_bloem.lichtblauw teenslippers.turquoise bucket_hat.lavendel koffiebeker.wit",
        ],
        [ // smart
            "blouse.geel pantalon.marine pumps_h2.cognac schoudertas.cognac",
            "overhemd.wit colbert.zand pantalon.zwart loafer_hak_h2.zwart",
            "blouse_dier.creme rokje_plooi_lang.olijf slingback_h2.cognac",
            "jurk.wit sleehak_h4.cognac schoudertas.creme horloge.cognac",
            "linnen_overhemd.lichtblauw wijde_broek.creme mules.cognac",
            "blouse.turquoise trench.camel pantalon.marine pumps_h6.cognac parels.wit",
            "jurk.zeeblauw pumps_h9.creme schoudertas.creme parels.wit",
            "tshirt.wit trench.olijf wijde_broek.zwart enkellaars_blok_h6.zwart ketting.mosterd",
        ],
        [ // work
            "tshirt.grijs werkbroek.grijs veiligheidsschoen.schoenzwart",
            "polo.marine chino.marine wandelschoen.donkerbruin",
            "tshirt.wit cargo_wijd.zwart wandelschoen.grijs",
            "polo.wit pantalon.zwart comfortschoenen.schoenzwart",
            "tshirt.grijs hivisvest.oranje werkbroek.marine veiligheidsschoen.schoenzwart bouwhelm.wit",
            "tshirt.wit overall.olijf werkbroek.marine laarzen.donkerbruin",
            "tshirt.zwart hivisvest.geel cargo_wijd.zwart veiligheidsschoen.donkerbruin",
            "overhemd.wit uniformjas.marine pantalon.zwart comfortschoenen.schoenzwart operatorpet.marine",
            "overhemd.wit horecaschort.marine pantalon.zwart comfortschoenen.schoenzwart",
            "schort.wit chino.olijf gympen.wit",
        ],
        [ // village and outdoors
            "tshirt.grijs jeans.jeans wandelschoen.kaki",
            "zomerhemd.lichtblauw bermuda.kaki sportsandaal.marine zonnehoed.creme",
            "blouse.oranje jeans.wit espadrilles.zand",
            "polo.bos cargo_kort.olijf wandelschoen.donkerbruin rugzak.bos",
            "jurk.felrood gympen.wit boodschappentas.olijf",
            "tshirt.wit korte_broek.kaki sportsandaal.olijf zonnehoed.geel cameratas.zwart",
            "tshirt.grijs regenjas.mosterd jeans.jeans laarzen.donkerbruin",
            "blouse.oranje cargo_kort.olijf klompjes.geel tuinhandschoen.groen",
            "polo.wit jeans.wit wandelschoen.kaki baret.bordeaux herbruikfles.wit",
        ],
        [ // sport
            "singlet.turquoise legging_78.zwart hardloopschoen.mint haarband.zwart",
            "crop_top_sport.roze hardloopshort.zwart hardloopschoen.oranje sportsokken.wit",
            "technisch_shirt.mint sportlegging.marine mesh_veterschoenen.lavendel",
            "polo.wit tennisrokje.marine tennisschoenen.wit sportpet.wit",
            "wielershirt.blauw wielerbroek.zwart hardloopschoen.mint fietshelm.geel fietshandschoen.blauw bidon.wit",
            "sportbh_racerback.zwart sportlegging.zwart hardloopschoen.blauw heupgordel.oranje polsbandje.groen",
            "voetbalshirt_hoepels.blauw voetbalbroekje.zwart voetbalsokken.blauw noppen_pro.wit scheenbeschermers.zwart",
            "technisch_shirt.mint legging_hoog.zwart retro_sneakers.wit yogamat.mint",
        ],
        [ // evening
            "crop_cami.zwart rok.zwart pumps_h4.schoenzwart schoudertas.zwart",
            "jurk.felrood blokhaksandaal_h4.zwart",
            "crop_cami.creme wijde_broek.zwart mules.zwart",
            "tshirt.wit leren_jack.cognac jeans.diepzwart chelsea_h2.zwart",
            "blouse.knalroze jeans.nachtblauw slingback_h4.roze",
            "crop_cami.roze denim_jasje.lichtjeans rok.zwart canvas_sneakers.wit",
            "halter_minijurk.zwart naaldhaksandaal_h9.zwart armband.mosterd",
            "crop_cami.zwart wijde_broek.zwart plateau_h9.zwart parels.wit",
            "blouse.knalroze rok.zwart sleehak_h6.creme hanger.lichtgrijs",
            "halter_bloem.koraal jeans.diepzwart slingback_h6.felrood",
            "tshirt.wit olijf_jasje.kaki jeans.nachtblauw western_h4.cognac",
            "zomerjurkje_bloem.roze ballerinas.wit sluier.wit",
            "tshirt.wit rokje_ruches.roze ballerinas.roze kroontje.mosterd",
        ],
        [ // older
            "blouse_bloem.lichtblauw lichte_broek.creme witte_instappers.wit sjaaltje.creme",
            "blouse_dier.creme vest_marine.marine rokje_plooi_lang.creme comfortschoenen.wit",
            "tshirt.wit cardigan.bordeaux pantalon.grijs comfortschoenen.creme leesbril.zwart",
            "blouse.turquoise lichte_broek.lichtblauw witte_instappers.creme zonnehoed.creme",
            "jurk.zeeblauw comfortschoenen.wit schoudertas.marine",
            "polo.wit linnen_broek.zand espadrilles.marine",
            "blouse_bloem.roze lichte_broek.creme comfortschoenen.creme parels.wit rollator.grijs",
            "tshirt.wit cardigan.bordeaux pantalon.grijs mary_janes.zwart wandelstok.donkerbruin",
            "blouse.turquoise rokje_plooi_lang.creme pantoffels.bordeaux sjaaltje.creme",
        ],
    ];

    private static readonly string[] ManHair = ["short", "quiff", "wavy", "buzz", "undercut", "curly", "short", "afro"],
        WomanHair = ["long", "ponytail", "bob", "wavy", "bun", "braid", "curly", "fringe", "pixie", "afro"],
        OldManHair = ["short", "bald", "short", "buzz", "wavy", "bald"],
        OldWomanHair = ["bob", "bun", "curly", "pixie", "wavy", "bob"];

    // hair that would come through a hat
    private static readonly string[] Big = ["afro", "bun", "mohawk", "pigtails"];

    private static readonly string[] Hats =
    [
        "pet", "sportpet", "platte_pet_zomer", "zonnehoed", "bucket_hat", "stadjerspet", "platpet", "baret", "bandana", "krans",
        "fietshelm", "bouwhelm", "zuidwester", "operatorpet", "sluier", "kroontje", "feestoren",
    ];

    /// <summary>How likely each <see cref="Kind"/> is for an adult, per dress code of the place and hour.</summary>
    private static readonly (Kind Kind, int Share)[][] Adults =
    [
        /* Town */ [(Kind.Casual, 72), (Kind.Smart, 10), (Kind.Work, 6), (Kind.Outdoor, 4), (Kind.Sport, 8)],
        /* Village */ [(Kind.Casual, 45), (Kind.Outdoor, 30), (Kind.Work, 18), (Kind.Sport, 7)],
        /* Chic */ [(Kind.Casual, 48), (Kind.Smart, 42), (Kind.Sport, 10)],
        /* Industry */ [(Kind.Casual, 55), (Kind.Work, 35), (Kind.Smart, 10)],
        /* Sporty */ [(Kind.Casual, 55), (Kind.Sport, 35), (Kind.Outdoor, 10)],
        /* Office */ [(Kind.Casual, 52), (Kind.Smart, 24), (Kind.Work, 16), (Kind.Sport, 8)],
        /* Evening */ [(Kind.Casual, 40), (Kind.Evening, 45), (Kind.Smart, 15)],
    ];

    /// <summary>Which outfit of which pool: the whole choice for one person.</summary>
    public readonly record struct Pick(bool Female, Kind Kind, int Variant);

    public static int Count(bool female, Kind kind) => (female ? Women : Men)[(int)kind].Length;

    public static Pick Choose(int seed, AgeGroup age)
    {
        // the same bit as CharacterLook.From picks the rig by
        var female = Hash(seed, 1) < 0.5;
        var dress = StreetDresses.Of(seed);
        var roll = Hash(seed, 71);
        var kind = age switch
        {
            AgeGroup.Elderly => Kind.Elderly,
            AgeGroup.Student => dress == StreetDress.Evening ? roll < 0.5 ? Kind.Evening : Kind.Student
                : roll < (dress == StreetDress.Sporty ? 0.35 : 0.1) ? Kind.Sport : Kind.Student,
            _ => Share(Adults[(int)dress], roll),
        };
        return new Pick(female, kind, (int)(Hash(seed, 72) * Count(female, kind)));
    }

    /// <summary>The figure of a pool entry; skin and hair colour, height and build stay those of the person.</summary>
    public static PersonStyle Style(Pick pick)
    {
        var (female, kind, variant) = pick;
        var line = (female ? Women : Men)[(int)kind][variant];
        var styles = kind == Kind.Elderly ? female ? OldWomanHair : OldManHair : female ? WomanHair : ManHair;
        // another step per pool, so that the same hair does not go with the same place in every list
        var hair = styles[(variant + (int)kind * 3) % styles.Length];
        var pieces = line.Split(' ').Select(Summer).OfType<string>().Where(p => !(Big.Contains(hair) && Hats.Contains(p[..p.IndexOf('.')]))).ToArray();
        // as the wardrobe has it: a few men have a beard or stubble
        if (!female && variant % 3 == 1)
            pieces = [.. pieces, (variant % 4) switch { 0 => "volbaard.natuur", 1 => "stoppels.natuur", 2 => "snor.natuur", _ => "sik.natuur" }];
        return new PersonStyle(female, hair, 0, 0, hair == "buzz" && !female ? HairCover.Buzz : HairCover.Full, 1, 1, pieces);
    }

    // it is always summer: no coats, scarves or boots in the street, whatever a line of the pool says
    private static readonly string[] Warm =
    [
        "jack", "korte_jas", "lange_jas", "zomerjas", "trench", "regenjas", "leren_jack", "denim_jasje", "olijf_jasje", "werkjack",
        "schipperjas", "colbert", "trackjacket", "trackjacket_dun", "trainingsjack", "cardigan", "vest_gebreid",
        "gebreid_vest_kort", "vest_marine", "sjaal", "sjaaltje", "nekdoek", "mutsje", "zuidwester",
    ];

    private static readonly string[] Boots = ["laarzen", "enkellaars_blok_h4", "enkellaars_blok_h6", "chelsea_h0", "chelsea_h2", "chelsea_h4", "western_h4"];

    private static string? Summer(string piece)
    {
        var item = piece[..piece.IndexOf('.')];
        return Warm.Contains(item) ? null : Boots.Contains(item) ? "gympen.donkerbruin" : piece;
    }

    public static IEnumerable<Pick> All()
    {
        foreach (var female in (bool[])[false, true])
            foreach (var kind in Enum.GetValues<Kind>())
                for (var variant = 0; variant < Count(female, kind); variant++)
                    yield return new Pick(female, kind, variant);
    }

    /// <summary>A plain outfit in given colours (a team, a shop, a warden), with the nearest colour the wardrobe has.</summary>
    public static PersonStyle Colours(WardrobeCatalog catalog, bool female, string hairStyle, int top, int bottom, bool sport)
    {
        string Piece(string item, int wanted)
        {
            var def = catalog.Data.Items.First(i => i.Id == item);
            var best = def.Colors.MinBy(c => Off(catalog.Data.Palette.FirstOrDefault(p => p.Id == c)?.Hex ?? 0x808080, wanted))!;
            return $"{item}.{best}";
        }
        string[] pieces = sport
            ? [Piece("voetbalshirt_effen", top), Piece("voetbalbroekje", bottom), Piece("voetbalsokken", top), "gympen.wit"]
            : [Piece("lange_mouw", top), Piece("trainingsbroek", bottom), "gympen.schoenzwart"];
        return new PersonStyle(female, hairStyle, 0, 0, HairCover.Full, 1, 1, pieces);
    }

    /// <summary>
    /// The sport kit on somebody's own figure: their head, hair, skin and size stay, only the clothes change (what
    /// is on the face stays on).
    /// </summary>
    public static PersonStyle SportOn(PersonStyle own, PersonStyle kit) =>
        new(own.Female, own.HairStyle, own.Skin, own.Hair, own.Cover, own.Height, own.Width,
            [.. kit.Pieces, .. own.Pieces.Where(p => p.StartsWith("volbaard.", StringComparison.Ordinal) || p.StartsWith("snor.", StringComparison.Ordinal)
                || p.StartsWith("sik.", StringComparison.Ordinal) || p.StartsWith("stoppels.", StringComparison.Ordinal) || p.StartsWith("leesbril.", StringComparison.Ordinal))],
            own.Eyes);

    private static int Off(int a, int b)
    {
        int Part(int shift) => (a >> shift & 255) - (b >> shift & 255);
        return Part(16) * Part(16) + Part(8) * Part(8) + Part(0) * Part(0);
    }

    private static Kind Share((Kind Kind, int Share)[] shares, double roll)
    {
        var x = roll * shares.Sum(s => s.Share);
        foreach (var (kind, share) in shares)
            if ((x -= share) < 0) return kind;
        return shares[^1].Kind;
    }

    private static double Hash(int seed, int k)
    {
        var x = Math.Sin(seed * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.Floor(x);
    }
}
