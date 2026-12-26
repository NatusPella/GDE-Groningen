using Gde.Core;
using Gde.Economy;
using Gde.Linked;

namespace Gde.Tests;

/// <summary>What only the composed game can get wrong: the systems hearing each other.</summary>
public static class SessionWiringTests
{
    private static readonly PlayerId One = new(1);

    private static GameSession Open()
    {
        var data = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));
        var session = new GameSession(Check.World(), data, Path.GetTempPath());
        session.Simulation.Join(One, "een").Position = new WorldPos(100, 100);
        return session;
    }

    [Test]
    public static void SideJobGetsItsVehicle()
    {
        var session = Open();
        var job = session.SideJobs.Data.Jobs.Values.First(j => j.Vehicle is not null && session.SideJobs.Closed(One, j.Id) is null);
        session.Simulation.Enqueue(new MoveCommand(One, job.Start, 0));
        session.Simulation.Enqueue(new StartJobCommand(One, job.Id));
        for (var i = 0; i < 5; i++) session.Step();
        Check.That(session.Vehicles.Vehicles.Any(v => v.Spec.Id == job.Vehicle), $"no {job.Vehicle} for job {job.Id}");
    }
}
