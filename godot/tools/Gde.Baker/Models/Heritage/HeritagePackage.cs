using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>The heritage hero buildings (heroerfgoed_index.js): every row of the table goes to the builder of its kind.</summary>
internal sealed class HeritagePackage : IModelPackage
{
    public void Register(ModelRegistry models)
    {
        using var data = JsonDocument.Parse(HeritageData.Json);
        foreach (var element in data.RootElement.Clone().EnumerateArray())
        {
            var row = HeritageRow.Read(element);
            var key = "hero:" + row.Id;
            switch (row.Kind)
            {
                case "kerk": HeritageChurches.Register(models, key, row); break;
                case "borg": HeritageManors.Register(models, key, row, HeritageManors.SpecOf(row)); break;
                case "molen": HeritageMills.Register(models, key, row); break;
                case "boerderij": HeritageFarms.Register(models, key, row); break;
                case "poort" or "toren": HeritageMisc.Register(models, key, row); break;
            }
        }
    }
}
