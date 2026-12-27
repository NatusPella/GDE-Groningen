using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>The pet corner of the night shop: adopt a dog or a cat and care for them (dierenhoek.js).</summary>
public sealed class PetPages(CountrysideSystem countryside, CountrysideData data, IWallet wallet, Func<TextKey, string> texts) : Pages(texts)
{
    public override string Icon => "horse";
    public override string Title => T("actions.pets.title");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line(F("menu.bag.money", wallet.Balance(Me)));
        Animal(sheet, AnimalKind.Dog, data.Dog);
        Animal(sheet, AnimalKind.Cat, data.Cat);
        return sheet;
    }

    private void Animal(Sheet sheet, AnimalKind kind, PetSpec spec)
    {
        var name = T(CountrysideSystem.NameOf(kind).Id);
        var care = countryside.CareOf(Me, kind);
        if (care < 0)
            sheet.Line(name, new Choice(F("actions.pets.adopt", spec.Price), new AdoptPetCommand(Me, kind), wallet.Balance(Me) >= spec.Price));
        else
            sheet.Meter(care / 100.0, F("actions.pets.care_level", name), new Choice(F("actions.pets.care", spec.Care), new CarePetCommand(Me, kind), care < 100 && wallet.Balance(Me) >= spec.Care));
    }
}
