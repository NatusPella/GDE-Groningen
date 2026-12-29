using Gde.Anim;
using Gde.Core;
using Gde.Economy;
using Gde.Linked.Characters;

namespace Gde.Tests;

/// <summary>Eating, drinking and sitting on the grass (#1756).</summary>
public static class MealPoseTests
{
    [Test]
    public static void WhatIsServedIsSeenInTheHand()
    {
        var one = new PlayerId(3);
        Check.Equal((one, UpperAction.Eat), Meals.Of(new FoodEaten(one, "kroket", 8))!.Value);
        Check.Equal((one, UpperAction.Drink), Meals.Of(new FoodEaten(one, "koffie", 6))!.Value);
        Check.Equal((one, UpperAction.Drink), Meals.Of(new DrinkServed(one, 3, 5))!.Value);
        Check.Equal((one, UpperAction.Eat), Meals.Of(new EierbalEaten(one, 12))!.Value);
        Check.That(Meals.Of(new FoodEaten(one, "ehbo", 45)) is null, "a first aid kit is no snack");
    }

    [Test]
    public static void SomePassersByHaveAnUmbrella()
    {
        var share = Enumerable.Range(1, 1000).Count(Habits.HasUmbrella) / 1000.0;
        Check.That(share is > 0.3 and < 0.5, $"share {share}");
        Check.That(AnimTable.Allows(UpperAction.Umbrella, AnimState.Locomotion), "carried while walking");
    }

    [Test]
    public static void GroundSittersHaveTheirFeetOnTheGround()
    {
        foreach (var name in (string[])["man", "vrouw"])
        {
            var rig = CharacterRig.Load(Path.Combine(RulesSource.Repo, "game", "models", "mensen"), name);
            foreach (var clip in (Clip[])[Clip.GroundLean, Clip.GroundHug])
            {
                var row = rig.Clips[(int)clip].First;
                float Height(string bone)
                {
                    var b = Array.IndexOf(rig.BoneNames, bone);
                    return (rig.Pose(row, b) * rig.BindPositions[b]).Y;
                }
                Check.That(Height("Hips") is > 0.05f and < 0.25f, $"{name} {clip}: hips at {Height("Hips"):0.00}");
                foreach (var side in (string[])["L", "R"])
                {
                    Check.That(Height("Foot" + side) is > -0.02f and < 0.2f, $"{name} {clip}: foot at {Height("Foot" + side):0.00}");
                    Check.That(Height("LowerLeg" + side) > Height("Foot" + side), $"{name} {clip}: knee at {Height("LowerLeg" + side):0.00}");
                    Check.That(Height("Wrist" + side) > -0.05f, $"{name} {clip}: hand at {Height("Wrist" + side):0.00}");
                }
            }
        }
    }
}
