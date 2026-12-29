using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Business;
using Gde.Core;
using Gde.Economy;

namespace Gde.Game.Business;

/// <summary>
/// The farm: fields and their tasks, machines, herds and land. The host sets Parcel (the parcel the player stands on,
/// registered with PropertySystem.AddParcel). Starting a task only pays for it; the work itself is done in the world,
/// which publishes FarmWorkDone and CropDelivered.
/// </summary>
public sealed class FarmPages(EconomyModule economy, EconomyCatalog catalog, BusinessModule business, Func<long> tick,
    Func<TextKey, string> texts) : Pages(texts), IPictured
{
    public bool Still => true;

    /// <summary>A row of stills above the fields, machines and herds (farmpics.js).</summary>
    public Godot.Control? Picture(int tab)
    {
        IEnumerable<string>? keys = tab switch
        {
            0 => catalog.Farm.Crops.Select(c => c.Id),
            1 => catalog.Farm.Machines.Select(m => m.Id),
            2 => business.Catalog.Herds.Species.Select(s => s.Id),
            _ => null,
        };
        if (keys is null) return null;
        var row = new Godot.HBoxContainer { Alignment = Godot.BoxContainer.AlignmentMode.Center };
        foreach (var key in keys) row.AddChild(new FarmPreview(key));
        return row;
    }

    public string? Parcel { get; set; }

    /// <summary>Who plays along, to farm together with.</summary>
    public Func<IReadOnlyList<Player>>? Players { get; set; }

    public override string Icon => "tractor";
    public override string Title => T("businessui.farm.title");

    public override IReadOnlyList<string> Tabs =>
        [T("businessui.farm.tab.fields"), T("businessui.farm.tab.machines"), T("businessui.farm.tab.herds"), T("businessui.farm.tab.land"), T("businessui.care.tab")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        switch (tab)
        {
            case 0: Fields(sheet); break;
            case 1: Machines(sheet); break;
            case 2: Herds(sheet); break;
            case 4: Care(sheet); Shop(sheet); Together(sheet); break;
            default: Land(sheet); break;
        }
        return sheet;
    }

    private bool _attentionOnly, _worstFirst;

    private void Care(Sheet sheet)
    {
        var care = economy.Care;
        sheet.Heading(T("businessui.care.parcels"));
        var parcels = Parcels();
        if (parcels.Count == 0) sheet.Line(T("businessui.care.none"));
        // a long list can be narrowed to what asks for attention (holdingsmodel.js)
        if (parcels.Count > 1)
            sheet.Line("", new Choice(T(_attentionOnly ? "businessui.care.all" : "businessui.care.damaged"), Local: () => _attentionOnly = !_attentionOnly),
                new Choice(T(_worstFirst ? "businessui.care.usual_order" : "businessui.care.worst_first"), Local: () => _worstFirst = !_worstFirst));
        var order = Enumerable.Range(0, parcels.Count).Where(i => !_attentionOnly || care.Yield(Me, parcels[i].Id) < 0.995);
        if (_worstFirst) order = order.OrderBy(i => care.Yield(Me, parcels[i].Id));
        foreach (var i in order.ToList())
        {
            var p = parcels[i];
            var insured = care.Insured(Me, p.Id);
            var choices = new List<Choice>
            {
                new(insured ? T("businessui.care.uninsure") : F("businessui.care.insure", care.Premium(p.Id)),
                    new CareForLandCommand(Me, insured ? CareKind.Uninsure : CareKind.Insure, p.Id)),
            };
            foreach (var (kind, wasps, key) in new[] { (CareKind.Ants, false, "businessui.care.ants"), (CareKind.Wasps, true, "businessui.care.wasps") })
                if (care.Cost(p.Id, kind) is > 0 and var price && !care.Treated(Me, p.Id, wasps))
                    choices.Add(new Choice(F(key, price), new CareForLandCommand(Me, kind, p.Id), Can(price)));
            var lost = (int)Math.Round((1 - care.Yield(Me, p.Id)) * 100);
            sheet.Line(F(lost > 0 ? "businessui.care.hit" : "businessui.care.fine", ParcelName(i + 1, p), lost), [.. choices]);
        }
        if (care.Lines(Me).Count == 0) return;
        sheet.Heading(T("businessui.care.news"));
        foreach (var news in care.Lines(Me))
            sheet.Line(F($"eco.news.{news.Kind.ToString().ToLowerInvariant()}", T($"eco.district.{news.District}")));
    }

    private void Shop(Sheet sheet)
    {
        var farm = economy.Farm;
        sheet.Heading(T("businessui.shop.title"));
        if (farm.ShedKg(Me) > 0 && farm.ShedCrop(Me) is { } stored)
            sheet.Line(F("businessui.shop.market", farm.Price(stored, tick()).ToString("0.00", Dutch)));
        // the own harvest can also go into the own snack wagon
        if (farm.ShedCrop(Me) is { } own && business.Wagons.FarmRoom(Me, own) is > 0 and var space)
        {
            var load = (int)Math.Min(farm.ShedKg(Me), space);
            sheet.Line(T("businessui.shop.own_harvest"), new Choice(F("businessui.shop.bring", load), new SupplyWagonCommand(Me), load > 0));
        }
        if (!farm.ShopOpen(Me) || !farm.ShopSells(farm.ShedCrop(Me)))
        {
            sheet.Line(T("economy.no.shop"));
            return;
        }
        var crop = farm.ShedCrop(Me)!;
        var room = farm.ShopRoom(Me, tick());
        var kg = (int)Math.Min(farm.ShedKg(Me), room);
        sheet.Line(F("businessui.shop.offer", farm.ShedKg(Me), farm.ShopPrice(crop).ToString("0.00", Dutch), room),
            new Choice(F("businessui.shop.sell", kg), new SellAtFarmShopCommand(Me, kg), kg > 0));
    }

    private void Together(Sheet sheet)
    {
        var group = economy.Partnership;
        var players = Players?.Invoke() ?? [];
        string Name(PlayerId id) => players.FirstOrDefault(p => p.Id == id)?.Name ?? F("businessui.together.away", id.Value);
        sheet.Heading(T("businessui.together.title"));
        if (group.InvitedBy(Me) is { } by)
            sheet.Line(F("businessui.together.invited", Name(by)), new Choice(T("businessui.together.join"), new AnswerPartnershipCommand(Me, true)),
                new Choice(T("businessui.together.decline"), new AnswerPartnershipCommand(Me, false)));
        var members = group.Members(Me);
        if (members.Count == 0)
        {
            // a share brought along from another game, or left from a partnership of then
            if (group.Share(Me) > 0)
                sheet.Line(F("businessui.together.own", group.Share(Me)), new Choice(T("businessui.together.take"), new PartnershipFundCommand(Me, long.MinValue)));
            sheet.Line(T("businessui.together.explain"), new Choice(T("businessui.together.found"), new FoundPartnershipCommand(Me)));
            return;
        }
        sheet.Line(F("businessui.together.members", string.Join(", ", members.Select(Name))), new Choice(T("businessui.together.leave"), new LeavePartnershipCommand(Me)));
        sheet.Line(F("businessui.together.fund", group.Fund(Me), group.Share(Me)),
            new Choice(F("businessui.together.put", 100), new PartnershipFundCommand(Me, 100), Can(100)),
            new Choice(T("businessui.together.take"), new PartnershipFundCommand(Me, long.MinValue), group.Share(Me) > 0));
        foreach (var player in players)
            if (player.Connected && player.Id != Me && group.Members(player.Id).Count == 0)
                sheet.Line(player.Name, new Choice(T("businessui.together.invite"), new InvitePartnerCommand(Me, player.Id)));
    }

    private bool Can(long price) => economy.Wallet.Balance(Me) >= price;

    // The economy has no public list of parcels, machines or pending tasks yet, so they are read from the save sections.
    private JsonNode? Section(ISystem system) =>
        JsonNode.Parse(system.Save()!.ToJsonString())![Me.Value.ToString(CultureInfo.InvariantCulture)];

    private static readonly CultureInfo Dutch = Gde.Core.DutchCulture.Culture;

    private sealed record Holding(string Id, string Kind, double Ha, long Paid, bool Leased);

    private List<Holding> Parcels() => (Section(economy.Property)?["parcels"] as JsonObject ?? [])
        .Select(p => new Holding(p.Key, p.Value!["kind"]!.GetValue<string>(), p.Value["ha"]!.GetValue<double>(),
            p.Value["paid"]!.GetValue<long>(), p.Value["leased"]!.GetValue<bool>()))
        .ToList();

    private static string KindKey(string kind) => kind switch { "w" => "weiland", "b" => "boomgaard", _ => "akker" };

    private string ParcelName(int number, Holding p) => F("businessui.farm.parcel", number, T($"businessui.farm.kind.{KindKey(p.Kind)}"), p.Ha.ToString("0.#", Dutch));

    private void Fields(Sheet sheet)
    {
        var farm = Section(economy.Farm);
        var shed = economy.Farm.ShedKg(Me);
        if (shed > 0 && farm?["shedCrop"]?.GetValue<string>() is { } stored)
            sheet.Line(F("businessui.farm.shed", shed, T(catalog.Farm.Crops.First(c => c.Id == stored).Name)));

        var start = catalog.Farm.StartField;
        Field(sheet, farm, F("businessui.farm.start", start.Ha.ToString("0.#", Dutch)), start.Id, start.Kind);
        var parcels = Parcels();
        for (var i = 0; i < parcels.Count; i++)
            if (!parcels[i].Leased) Field(sheet, farm, ParcelName(i + 1, parcels[i]), parcels[i].Id, KindKey(parcels[i].Kind));
        Contracts(sheet);
    }

    private void Contracts(Sheet sheet)
    {
        sheet.Heading(T("businessui.farm.contracts"));
        string Name(FarmContract c) => T(catalog.Farm.Crops.First(x => x.Id == c.Crop).Name);
        foreach (var c in economy.Farm.Contracts(Me, tick()))
            sheet.Line(F("businessui.farm.contract.running", Name(c), c.Kg, c.Delivered, c.Bonus, (c.Deadline - tick()) / EconomyMath.HourTicks + 1));
        foreach (var c in economy.Farm.Offers(Me, tick()))
            sheet.Line(F("businessui.farm.contract.offer", Name(c), c.Kg, c.Bonus, c.Deadline / EconomyMath.HourTicks),
                new Choice(T("businessui.farm.contract.take"), new AcceptContractCommand(Me, c.Id)));
    }

    private void Field(Sheet sheet, JsonNode? farm, string name, string field, string kind)
    {
        var saved = farm?["fields"]?[field];
        var phase = economy.Farm.Phase(Me, field, tick());
        sheet.Heading(name);
        var crop = catalog.Farm.Crops.FirstOrDefault(c => c.Id == saved?["crop"]?.GetValue<string>());
        var state = T($"businessui.farm.phase.{phase.ToString().ToLowerInvariant()}");
        double? growth = null;
        if (crop is not null)
        {
            var grown = Math.Clamp((tick() - saved!["sown"]!.GetValue<long>()) / (double)(crop.GrowHours * EconomyMath.HourTicks), 0, 1);
            state = F("businessui.farm.growth", state, T(crop.Name));
            growth = grown;
        }
        if (saved?["pending"]?.GetValue<int>() is { } pending and >= 0)
        {
            var waiting = F("businessui.farm.pending", state, TaskName((FarmTask)pending));
            if (growth is { } share) sheet.Meter(share, waiting);
            else sheet.Line(waiting);
            return;
        }
        var choices = new List<Choice>();
        void Offer(FarmTask task, string label, string? sow = null)
        {
            var cost = economy.Farm.TaskCost(Me, field, task, sow);
            choices.Add(new Choice(F("businessui.farm.task", label, cost), new StartFarmTaskCommand(Me, field, task, sow), Can(cost)));
        }
        switch (phase)
        {
            case FieldPhase.Fallow: Offer(FarmTask.Plough, TaskName(FarmTask.Plough)); break;
            case FieldPhase.Ploughed:
                if (Own("ploeg") && (saved?["cultivated"]?.GetValue<double>() ?? 0) <= 0) Offer(FarmTask.Cultivate, TaskName(FarmTask.Cultivate));
                foreach (var c in catalog.Farm.Crops)
                    if (c.Field == kind) Offer(FarmTask.Sow, F("businessui.farm.sow", T(c.Name)), c.Id);
                break;
            case FieldPhase.Growing:
                if ((saved?["manure"]?.GetValue<double>() ?? 0) <= 0) Offer(FarmTask.Fertilise, TaskName(FarmTask.Fertilise));
                if (Own("zaaimachine") && (saved?["sprayed"]?.GetValue<double>() ?? 0) <= 0) Offer(FarmTask.Spray, TaskName(FarmTask.Spray));
                break;
            default: Offer(FarmTask.Harvest, TaskName(FarmTask.Harvest)); break;
        }
        foreach (var care in new[] { FarmTask.Cultivate, FarmTask.Spray })
            if (economy.Farm.CanCare(Me, field, care, tick())) Offer(care, TaskName(care));
        if (growth is { } grownSoFar) sheet.Meter(grownSoFar, state, [.. choices]);
        else sheet.Line(state, [.. choices]);
    }

    private bool Own(string machine) =>
        Section(economy.Farm)?["machines"] is JsonArray owned && owned.Any(m => m!.GetValue<string>() == machine);

    private string TaskName(FarmTask task) => T($"businessui.farm.do.{task.ToString().ToLowerInvariant()}");

    private void Machines(Sheet sheet)
    {
        var owned = (Section(economy.Farm)?["machines"] as JsonArray ?? []).Select(m => m!.GetValue<string>()).ToHashSet();
        foreach (var m in catalog.Farm.Machines)
            sheet.Line(F("businessui.farm.machine", T(m.Name), m.Hire), owned.Contains(m.Id)
                ? new Choice(T("businessui.owned"), Enabled: false)
                : new Choice(F("businessui.buy", m.Buy), new BuyMachineCommand(Me, m.Id), Can(m.Buy)));
    }

    private void Herds(Sheet sheet)
    {
        var parcels = Parcels();
        var any = false;
        for (var i = 0; i < parcels.Count; i++)
        {
            var p = parcels[i];
            var herd = business.Herds.Find(Me, p.Id);
            if (p.Kind != "w" && herd is null) continue;
            any = true;
            sheet.Heading(ParcelName(i + 1, p));
            if (herd is not null)
            {
                var species = business.Catalog.Herds.Species.First(s => s.Id == herd.Species);
                var sick = herd.SickDays > 0;
                var vet = business.Herds.VetCost(herd);
                sheet.Line(F(sick ? "businessui.herd.sick" : "businessui.herd.healthy", herd.Count, T(species.Name)),
                    new Choice(F("businessui.herd.vet", vet), new CureHerdCommand(Me, p.Id), sick && Can(vet)),
                    new Choice(F("businessui.sell", business.Herds.SellValue(herd)), new SellHerdCommand(Me, p.Id)));
                var tend = new List<Choice> { new(T("businessui.herd.feed"), new TendHerdCommand(Me, p.Id, false)) };
                if (herd.Species == business.Catalog.Herds.Milker) tend.Add(new Choice(T("businessui.herd.milk"), new TendHerdCommand(Me, p.Id, true)));
                sheet.Line("", [.. tend]);
            }
            else if (p.Leased) sheet.Line(T("businessui.herd.leased"));
            else
                sheet.Line(T("businessui.herd.empty"), [.. business.Catalog.Herds.Species.Select(s =>
                {
                    var count = business.Herds.Capacity(s.Id, p.Ha);
                    var price = business.Herds.Price(s.Id, count);
                    return new Choice(F("businessui.herd.buy", count, T(s.Name), price), new BuyHerdCommand(Me, p.Id, s.Id), count > 0 && Can(price));
                })]);
        }
        if (!any) sheet.Line(T("businessui.herd.none"));
    }

    // hired hands work the land in own use each game day
    private void Staff(Sheet sheet)
    {
        var workers = economy.Staff.Of(Me);
        sheet.Line(F("businessui.staff.total", workers.Count, workers.Sum(w => FarmStaffSystem.Wage(w.Skill))));
        foreach (var w in workers)
            sheet.Line(F("businessui.staff.worker", w.Name, T("businessui.staff.skill." + w.Skill), FarmStaffSystem.Wage(w.Skill)),
                new Choice(T("businessui.farmstaff.fire"), new FireWorkerCommand(Me, w.Id)));
        var store = economy.Staff.Stores(Me);
        sheet.Line(T(store ? "businessui.staff.stored" : "businessui.staff.sold"),
            new Choice(T(store ? "businessui.staff.sell" : "businessui.staff.store"), new StaffStoreCommand(Me, !store)));
        sheet.Line(T("businessui.farmstaff.hire"), [.. Enumerable.Range(1, 3).Select(skill => new Choice(
            F("businessui.staff.offer", T("businessui.staff.skill." + skill), FarmStaffSystem.Wage(skill)), new HireWorkerCommand(Me, skill), Can(FarmStaffSystem.Wage(skill))))]);
    }

    private void Land(Sheet sheet)
    {
        if (Parcel is { } here && !economy.Property.OwnsParcel(Me, here) && economy.Property.ParcelPrice(Me, here) is var price and > 0)
            sheet.Line(T("businessui.land.here"), new Choice(F("businessui.buy", price), new BuyParcelCommand(Me, here), Can(price)));
        if (Parcel is { } open && !economy.Property.OwnsParcel(Me, open) && economy.Property.RentPrice(open) is var rent and > 0)
            sheet.Line(T("businessui.land.for_rent"), new Choice(F("businessui.land.rent", rent), new RentParcelCommand(Me, open, true), Can(rent)));
        sheet.Line(F("businessui.land.lease_total", economy.Property.LeasePerDay(Me)));
        Staff(sheet);
        var parcels = Parcels();
        if (parcels.Count == 0) sheet.Line(T("businessui.land.none"));
        for (var i = 0; i < parcels.Count; i++)
        {
            var p = parcels[i];
            if (economy.Property.RentOf(Me, p.Id) is var paying and > 0)
            {
                sheet.Line(F("businessui.land.rented", ParcelName(i + 1, p), paying), new Choice(T("businessui.land.stop_rent"), new RentParcelCommand(Me, p.Id, false)));
                continue;
            }
            sheet.Line(F(p.Leased ? "businessui.land.leased" : "businessui.land.own_use", ParcelName(i + 1, p)),
                new Choice(T(p.Leased ? "businessui.land.take_back" : "businessui.land.lease"), new LeaseParcelCommand(Me, p.Id, !p.Leased)),
                new Choice(T(economy.Staff.Assigned(Me, p.Id) ? "businessui.staff.own" : "businessui.staff.give"),
                    new AssignParcelCommand(Me, p.Id, !economy.Staff.Assigned(Me, p.Id)), !p.Leased),
                new Choice(F("businessui.sell", EconomyMath.Round5(p.Paid * catalog.Rules.Parcels.SellShare)), new SellParcelCommand(Me, p.Id)));
        }
    }
}
