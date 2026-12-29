using Gde.Business;

namespace Gde.Tests;

public static class ContestTests
{
    [Test]
    public static void EqualKilosShareAPlaceAndNothingDeliveredIsNotTakingPart()
    {
        var rows = ContestSystem.Result(new Dictionary<int, (int, int)> { [1] = (5, 0), [2] = (9, 0), [3] = (9, 0), [4] = (0, 0) }, false);
        Check.Equal(3, rows.Count);
        Check.Equal(1, rows[1].Place);
        Check.Equal(3, rows[2].Place);
    }
}
