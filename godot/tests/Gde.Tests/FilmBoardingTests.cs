using Gde.Cutscenes;
using Gde.Vehicles;

namespace Gde.Tests;

public static class FilmBoardingTests
{
    [Test]
    public static void NobodyInAFilmVanishesBesideACarWithoutItsDoor()
    {
        var folder = Path.Combine(InteriorSupport.Root(), "data-src", "cutscenes");
        var library = CutsceneLibrary.Load(folder);
        var catalog = VehicleCatalog.Parse(File.ReadAllText(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "vehicles.json")));
        int rides = 0, films = 0;
        foreach (var def in library.All)
        {
            var boarding = new FilmBoarding(def, new Choreography(def), catalog);
            if (boarding.Rides.Count == 0) continue;
            films++;
            foreach (var ride in boarding.Rides)
            {
                rides++;
                Console.WriteLine($"  {def.Id} {def.Actors[ride.Actor].Id} {(ride.Chain.Exit ? "uit" : "in")} {def.Props[ride.Prop].Kind} t={ride.From:0.0}");
                Check.That(boarding.TryPose(ride.Actor, ride.From, out var first) && first.Phase is BoardPhase.Approach or BoardPhase.DoorOpen, def.Id + " starts outside or at the door");
                Check.That(boarding.TryPose(ride.Actor, ride.From + ride.Chain.Duration - 0.05, out _), def.Id + " lasts as long as its chain");
                Check.That(ride.From >= 0 && ride.From <= def.Duration, def.Id + " is inside the film");
            }
        }
        Console.WriteLine($"  {rides} in {films} films");
    }
}
