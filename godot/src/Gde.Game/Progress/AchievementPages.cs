using Gde.Core;
using Gde.Game.Business;
using Gde.Progress;

namespace Gde.Game.Progress;

/// <summary>The achievement list: the categories with their score, or one category. Closing marks everything as seen.</summary>
public sealed class AchievementPages(ProgressSystem progress, ProgressCatalog catalog, Func<TextKey, string> texts) : Pages(texts)
{
    private string? _category;
    // all, only what is still open, or only what is done (menumodels.js)
    private int _filter;

    public override string Icon => "check";
    public override string Title => T("progressui.title");

    public override IReadOnlyList<string> Tabs => [];

    public override void Opened() => _category = null;

    public override ICommand Closing() => new MarkAchievementsSeenCommand(Me);

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var all = progress.Overview(Me).ToList();
        if (_category is not { } open)
        {
            sheet.Line(F("progressui.total", all.Count(a => a.Unlocked), all.Count));
            foreach (var category in catalog.Categories)
            {
                var mine = all.Where(a => a.Definition.Category == category.Id).ToList();
                if (mine.Count == 0) continue;
                var fresh = mine.Count(a => a.Fresh);
                var text = F("progressui.category", T(category.Name), mine.Count(a => a.Unlocked), mine.Count);
                sheet.Line(fresh > 0 ? F("progressui.category_new", text, fresh) : text,
                    new Choice(T("progressui.open"), Local: () => _category = category.Id));
            }
            return sheet;
        }

        sheet.Line(T(catalog.Categories.First(c => c.Id == open).Name), new Choice(T("progressui.back"), Local: () => _category = null));
        sheet.Line(T($"progressui.filter.{_filter}"), new Choice(T("progressui.filter.next"), Local: () => _filter = (_filter + 1) % 3));
        // new ones first, then what is closest to done
        foreach (var a in all.Where(a => a.Definition.Category == open && (_filter == 0 || a.Unlocked == (_filter == 2)))
                     .OrderByDescending(a => a.Fresh).ThenBy(a => a.Unlocked)
                     .ThenByDescending(a => a.Goal > 0 ? a.Current / a.Goal : 0))
        {
            var def = a.Definition;
            if (def.Hidden && !a.Unlocked)
            {
                sheet.Heading(T("progressui.secret"));
                continue;
            }
            sheet.Heading(a.Fresh ? F("progressui.new", T(def.Title)) : T(def.Title));
            sheet.Line(T(def.Description));
            if (a.Unlocked) sheet.Line(T("progressui.done"));
            else if (a.Goal > 1) sheet.Line(F("progressui.count", Math.Floor(a.Current), a.Goal, def.Unit ?? ""));
        }
        return sheet;
    }
}
