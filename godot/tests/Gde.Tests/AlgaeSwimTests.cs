using Gde.Services;

namespace Gde.Tests;

public static class AlgaeSwimTests
{
    [Test]
    public static void AlgaeSlowAndHurtDownToTheFloorOnly()
    {
        Check.That(AlgaeEffect.InAlgae.Speed < 1, "slower");
        Check.Equal(40.0, AlgaeEffect.InAlgae.Hurt(40, 10));
    }
}
