using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Living;

/// <summary>The workshop for the looks of an own vehicle (tuningworkshopui.js): a tab per category, three presets.</summary>
public sealed class LookPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    private string? _vehicle;

    /// <summary>The level of the workshop the player stands in, and the way to the nearest one with everything.</summary>
    public Func<(int Level, double X, double Y, double Metres)?>? Workshop { get; set; }
    public Action<double, double>? Route { get; set; }

    private LookCatalog Catalog => session.Looks.Catalog;

    public override string Title => T("living.look.title");
    public override IReadOnlyList<string> Tabs =>
        [T("living.look.vehicle"), .. Catalog.Categories.Select(c => T($"look.category.{c.Id}")), T("living.look.presets")];

    private IEnumerable<VehicleDef> Mine() => session.Economy.Catalog.Vehicles.Values
        .Where(v => LookCatalog.KindOf(v) is not null && session.Economy.Garage.Find(Me, v.Id) is { Lost: false });

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (_vehicle is null || session.Economy.Garage.Find(Me, _vehicle) is not { Lost: false }) _vehicle = Mine().FirstOrDefault()?.Id;
        if (_vehicle is null)
        {
            sheet.Line(T("living.look.none"));
            return sheet;
        }
        var def = session.Economy.Catalog.Vehicles[_vehicle];
        var kind = LookCatalog.KindOf(def)!;
        sheet.Heading(T(def.Name));
        if (tab == 0)
        {
            foreach (var other in Mine())
                sheet.Line(T(other.Name), new Choice(T("living.look.pick"), Enabled: other.Id != _vehicle, Local: () => _vehicle = other.Id));
            return sheet;
        }
        if (tab > Catalog.Categories.Length)
        {
            for (var slot = 0; slot < LookSystem.Presets; slot++)
                sheet.Line(F("living.look.preset", slot + 1),
                    new Choice(T("living.look.save"), new SaveLookPresetCommand(Me, def.Id, slot)),
                    new Choice(T("living.look.apply"), new ApplyLookPresetCommand(Me, def.Id, slot), session.Looks.Preset(Me, def.Id, slot) is not null));
            return sheet;
        }
        var look = session.Looks.Of(Me, def.Id);
        var money = session.Economy.Wallet.Balance(Me);
        var stars = LookStars.Of(look);
        sheet.Line(F("living.look.stars", LookStars.Picture(stars), stars));
        var day = session.Clock.Day;
        var deals = Catalog.Deals(day);
        var workshop = Workshop?.Invoke();
        var level = workshop?.Level ?? GarageLevels.Most;
        if (level < GarageLevels.Most && workshop is { Metres: > 0 } big)
            sheet.Line(F("living.look.big", level, Math.Round(big.Metres / 10) * 10), new Choice(T("living.look.route"), Local: () => Route?.Invoke(big.X, big.Y)));
        if (Catalog.Categories[tab - 1].Fields.Contains("plate") && Catalog.Fits(kind, "plate"))
        {
            var plate = look.GetValueOrDefault("plate", "");
            sheet.Entry(F("living.look.now", T("look.field.plate"), plate.Length > 0 ? plate : T("living.look.plate.standard")),
                typed => new Choice("", new SetLookCommand(Me, def.Id, "plate", Gde.Economy.PlateRules.Clean(typed))));
            if (plate.Length > 0)
                sheet.Line("", new Choice(T("living.look.plate.back"), new SetLookCommand(Me, def.Id, "plate", "")));
        }
        foreach (var field in Catalog.Categories[tab - 1].Fields.Where(f => f != "plate" && Catalog.Fits(kind, f)))
        {
            var now = look.GetValueOrDefault(field, "");
            var choices = new List<Choice>();
            foreach (var value in Catalog.Values(field))
            {
                if (value == now || Catalog.IsStock(field, value) && now.Length == 0) continue;
                var next = new Dictionary<string, string>(look) { [field] = value };
                if (Catalog.IsStock(field, value)) next.Remove(field);
                var price = Catalog.Price(look, next, day);
                var name = Name(field, value);
                var option = deals.Contains((field, value)) && price > 0 ? "nudges.deal" : "living.look.option";
                var locked = !GarageLevels.Offers(level, Catalog, field, value);
                var label = price > 0 ? F(option, name, price) : name;
                choices.Add(new Choice(locked ? F("living.look.locked", label) : label, new SetLookCommand(Me, def.Id, field, value), !locked && money >= price));
            }
            sheet.Line(F("living.look.now", T($"look.field.{field}"), Name(field, now)), [.. choices]);
        }
        return sheet;
    }

    private string Name(string field, string value) =>
        value.Length == 0 ? T(Catalog.Colors.ContainsKey(field) ? "living.look.noColour" : $"look.option.{field}.{Catalog.Options[field][0].Id}")
        : value[0] == '#' ? T($"look.color.{value[1..]}") : T($"look.option.{field}.{value}");
}
