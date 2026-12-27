using Gde.Linked.Characters;
using Gde.Pedestrians;

namespace Gde.Tests;

/// <summary>A passer-by is put together from trousers and shoes of the pack: they have to meet.</summary>
public static class WalkerLegTests
{
    [Test]
    public static void NobodyHasAGapAboveTheShoe()
    {
        var models = Path.Combine(RulesSource.Repo, "game", "models", "mensen");
        CharacterRig[] rigs = [CharacterRig.Load(models, "man"), CharacterRig.Load(models, "vrouw")];
        var gaps = new SortedSet<string>();
        for (var seed = 0; seed < 20000; seed++)
        {
            var look = CharacterLook.From(rigs, seed, AgeGroup.Adult);
            var legs = rigs[look.Rig].Slots[(int)PartSlot.Legs][look.Legs];
            var feet = rigs[look.Rig].Slots[(int)PartSlot.Feet][look.Feet];
            if (legs.Bottom > feet.Top) gaps.Add($"{look.Rig} {legs.Id} + {feet.Id}");
        }
        Check.That(gaps.Count == 0, string.Join(", ", gaps));
    }
}
