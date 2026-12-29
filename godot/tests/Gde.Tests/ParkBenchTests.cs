using Gde.Places;

namespace Gde.Tests;

public static class ParkBenchTests
{
    [Test]
    public static void BenchesStandInTheRingAndFaceTheHeart()
    {
        foreach (var park in ParkBenches.Parks)
        {
            var spots = ParkBenches.Of(park).ToList();
            Check.Equal(park.Benches, spots.Count);
            foreach (var s in spots)
            {
                var radius = Math.Sqrt((s.X - park.X) * (s.X - park.X) + (s.Y - park.Y) * (s.Y - park.Y));
                Check.That(radius >= park.MinRadius - 1e-9 && radius <= park.MaxRadius + 1e-9, "the bench is inside the ring");
                Check.That(Math.Cos(s.Facing) * (park.X - s.X) + Math.Sin(s.Facing) * (park.Y - s.Y) > 0, "the bench faces the heart");
            }
            Check.That(spots.Any(s => s.Bin), "a park has bins");
        }
    }
}
