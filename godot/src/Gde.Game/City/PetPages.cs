using Gde.Core;
using Gde.Countryside;
using Gde.Game.Business;

namespace Gde.Game.City;

/// <summary>The pet corner of the Avondwinkel (dierenhoek.js): taking a dog or cat along and looking after it.</summary>
public sealed class PetPages(CountrysideSystem system, CountrysideData data, Func<bool> atShop, Func<TextKey, string> texts) : Pages(texts)
{
    public override string Title => T("city.pet.title");
    public override IReadOnlyList<string> Tabs => [T("city.pet.title")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var here = atShop();
        sheet.Heading(T("city.pet.shop"));
        if (!here) sheet.Line(T("city.pet.away"));
        foreach (var (kind, name, spec) in new[] { (AnimalKind.Dog, T("city.pet.dog"), data.Dog), (AnimalKind.Cat, T("city.pet.cat"), data.Cat) })
        {
            var care = system.CareOf(Me, kind);
            if (care < 0) sheet.Line(F("city.pet.none", name, spec.Price), new Choice(F("city.pet.adopt", spec.Price), new AdoptPetCommand(Me, kind), here));
            else
                sheet.Line(F(care < CountrysideSystem.Neglected ? "city.pet.home" : "city.pet.state", name, care),
                    new Choice(F("city.pet.care", spec.Care), new CarePetCommand(Me, kind), here && care < 100));
        }
        sheet.Line(T("city.pet.follow"));
        return sheet;
    }
}
