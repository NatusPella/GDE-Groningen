using Gde.CityLife;
using Gde.Core;
using Gde.Game.Business;

namespace Gde.Game.CityLife;

/// <summary>The counter of the farm shop, the beach kiosk, the village café and the bike hire.</summary>
public sealed class VillageShopPages(GameSession session, VillageDef village, Func<TextKey, string> texts, Action<ICommand> send) : Pages(texts)
{
    public override string Title => T(village.Amenity.Name);
    public override IReadOnlyList<string> Tabs => [T("citylife.shop.tab")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var money = session.Economy.Wallet.Balance(Me);
        var kind = village.Amenity.Kind;
        foreach (var item in session.CityLifeData.Stock[kind.ToString().ToLowerInvariant()])
        {
            var label = F(kind == OutingKind.Bikes ? "citylife.shop.rent" : "citylife.shop.buy", item.Price);
            sheet.Line($"{T(item.Name)}: {T(item.Desc)}", new Choice(label, null, money >= item.Price, () =>
            {
                send(new BuyVillageCommand(Me, village.Name, item.Id));
            }));
        }
        return sheet;
    }
}

/// <summary>One question of the village quiz; choosing sends the answer and the next question opens by itself.</summary>
public sealed class QuizPages(CityLifeData data, QuizAsked asked, Func<TextKey, string> texts, Action close) : Pages(texts)
{
    public override string Title => T(data.Village(asked.Village)!.Special.Name);
    public override IReadOnlyList<string> Tabs => [T("citylife.quiz.tab")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var question = data.Quiz[asked.Question];
        sheet.Line(F(asked.Pays ? "citylife.quiz.pays" : "citylife.quiz.honour", asked.Number + 1));
        sheet.Heading(T(question.Question));
        for (var i = 0; i < asked.Order.Length; i++)
        {
            var answer = i;
            sheet.Line(T(question.Answers[asked.Order[i]]), new Choice(T("citylife.quiz.choose"), new QuizAnswerCommand(Me, answer), Local: close));
        }
        return sheet;
    }
}

/// <summary>The Ommeland passport: every village with its outing, egg, find and summer event.</summary>
public sealed class PassportPages(CityLifeData data, Func<PassportSets> sets, Func<int> day, Func<TextKey, string> texts) : Pages(texts)
{
    public override string Title => T("citylife.title");
    public override IReadOnlyList<string> Tabs => [T("citylife.tab")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var mine = sets();
        var stands = Passport.All(data, mine, day());
        sheet.Line(F("citylife.passport.total", stands.Count(s => s.Done == s.Total), stands.Length));
        foreach (var hint in Passport.Hints(data, mine, day()))
            sheet.Line(F("citylife.passport.near." + hint.Kind.ToString().ToLowerInvariant(), hint.Done, hint.Total));
        sheet.Line(T("citylife.passport.hint"));
        foreach (var s in stands)
        {
            var v = s.Village;
            var name = v.Gro is { } gro ? $"{v.Name} · {T(gro)}" : v.Name;
            sheet.Heading(F("citylife.passport.row", name, s.Done, s.Total));
            string Part(string part, bool done, string what) => $"{T("citylife.passport.part." + part)}: {what} ({T(done ? "citylife.passport.done" : "citylife.passport.open")})";
            sheet.Line(Part("uitje", s.Outing, T(v.Special.Name)));
            sheet.Line(Part("eierbal", s.Egg, T("citylife.passport.egg.where")));
            sheet.Line(Part("vondst", s.Find, F("citylife.passport.finds", s.Found, s.Finds)));
            if (v.Event is { } e) sheet.Line(Part("evenement", s.Event, s.Missed ? F("citylife.passport.missed", T(e.Name)) : T(e.Name)));
        }
        return sheet;
    }
}
