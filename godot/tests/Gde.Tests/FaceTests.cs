using Gde.Cutscenes;
using Gde.Linked.Characters;
using Godot;
using Expression = Gde.Cutscenes.Expression;

namespace Gde.Tests;

/// <summary>Faces and the levels of detail of the person pack.</summary>
public static class FaceTests
{
    private static CharacterRig Rig(string name) => CharacterRig.Load(Path.Combine(RulesSource.Repo, "game", "models", "mensen"), name);

    [Test]
    public static void EveryNearHeadHasAMouthAndBrowsThatCanMove()
    {
        foreach (var name in (string[])["man", "vrouw"])
            foreach (var head in Rig(name).Slots[(int)PartSlot.Head])
            {
                var mesh = head.Levels[0];
                var vertices = Enumerable.Range(0, mesh.Positions.Length).ToList();
                Check.That(vertices.Count(v => mesh.Bones[v * 4 + 1] == -1) >= 14, $"{name} {head.Id}: mouth");
                Check.That(vertices.Count(v => mesh.Bones[v * 4 + 1] == -2) == 16, $"{name} {head.Id}: brows");
                Check.That(vertices.Where(v => mesh.Bones[v * 4 + 1] < 0).All(v => mesh.Weights[v * 4 + 1] == 0), "the mark moves no bone");
                // only the eyes and brows of the pack turn into skin, never a lock of hair beside them
                var turned = vertices.Count(v => mesh.Colors[v * 4] == 1 && mesh.Colors[v * 4 + 1] == 0 && mesh.Colors[v * 4 + 2] == 0 && mesh.Colors[v * 4 + 3] == 1);
                Check.That(turned is > 0 and <= 48, $"{name} {head.Id}: {turned} vertices turned into skin");
            }
    }

    // edges that only one triangle has, by where they are: a hole or a loose edge of the model
    private static int Open(PartMesh mesh)
    {
        var edges = new Dictionary<(Vector3I, Vector3I), int>();
        Vector3I At(int i) => (Vector3I)(mesh.Positions[mesh.Indices[i]] * 4096).Round();
        for (var t = 0; t + 2 < mesh.Indices.Length; t += 3)
            for (var k = 0; k < 3; k++)
            {
                Vector3I a = At(t + k), b = At(t + (k + 1) % 3);
                var key = a < b ? (a, b) : (b, a);
                edges[key] = edges.GetValueOrDefault(key) + 1;
            }
        return edges.Values.Count(n => n % 2 == 1);
    }

    [Test]
    public static void ClothesOfPassersByHaveNoHolesAtADistance()
    {
        foreach (var name in (string[])["man", "vrouw"])
        {
            var rig = Rig(name);
            foreach (var slot in (PartSlot[])[PartSlot.Body, PartSlot.Legs, PartSlot.Feet])
                foreach (var part in rig.Slots[(int)slot])
                    for (var level = 1; level < CharacterRig.Levels; level++)
                    {
                        var (near, far) = (part.Levels[0], part.Levels[level]);
                        Check.That(Open(far) <= Open(near), $"{part.Id} level {level}: {Open(far)} open edges, near {Open(near)}");
                        Check.That(far.Indices.Length > 0 && far.Indices.Length < near.Indices.Length, $"{part.Id} level {level}: {far.Indices.Length / 3} of {near.Indices.Length / 3} triangles");
                        Console.WriteLine($"{part.Id} level {level}: {far.Indices.Length / 3} of {near.Indices.Length / 3} triangles");
                    }
        }
    }

    [Test]
    public static void ALineGivesItsFace()
    {
        Check.That(LineMood.Of("Sorry, helaas!") == Expression.Sad, "sorry");
        Check.That(LineMood.Of("Dat is belachelijk.") == Expression.Sulky, "cross");
        Check.That(LineMood.Of("Meen je dat?!") == Expression.Surprised, "surprised");
        Check.That(LineMood.Of("Mooi! Gelukt.") == Expression.Happy, "happy");
        Check.That(LineMood.Of("We rijden naar Zoutkamp.") is null, "neutral");
    }
}
