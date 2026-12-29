using EY.HRPlatform.CoreHR.Tests.TestSupport;
using System.Security.Claims;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.CoreHR.Features.Workforce.Services;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Results;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace EY.HRPlatform.CoreHR.Tests.Features.People;

/// <summary>workforce-contracts: Core serves the signed-in person's own card (name, job, unit), self-only and tenant-scoped.</summary>
public sealed class MyCardTests
{
    private static readonly Guid TenantA = Guid.NewGuid();
    private static readonly Guid TenantB = Guid.NewGuid();
    private static readonly DateTime Today = DateTime.UtcNow;

    private sealed record World(string Db, Guid Mariam, Guid MariamInB, Guid Unassigned);

    /// <summary>
    /// Mariam works in tenant A as "VP, Product" in Product A; the same person also has a record in tenant B
    /// with another job. A third person in A has no current assignment.
    /// </summary>
    private static async Task<World> SeedAsync()
    {
        var db = Guid.NewGuid().ToString();
        await using var seed = TestDbContextFactory.CreateWithoutTenant(db);
        Guid Person(Guid tenant, string first, string last, string? title, string unitName)
        {
            var employee = Employee.Create(tenant, first, last, $"{first}.{tenant:N}@example.com", employeeNumber: $"E-{Guid.NewGuid():N}");
            seed.Employees.Add(employee);
            if (title is null) return employee.Id;
            var unit = OrgUnit.Create(tenant, $"U-{Guid.NewGuid():N}"[..10], unitName, "Department", null);
            var employment = Employment.Start(tenant, employee.Id, Today.AddYears(-2), null, WorkforceSourceType.Manual);
            seed.OrgUnits.Add(unit);
            seed.Employments.Add(employment);
            seed.WorkAssignments.Add(WorkAssignment.Create(tenant, employment.Id, employee.Id, unit.Id, seed.Job(tenant, title), seed.Place(tenant, null), true,
                Today.AddYears(-2), null, WorkforceSourceType.Manual));
            return employee.Id;
        }
        var mariam = Person(TenantA, "Mariam", "Gharbi", "VP, Product", "Product A");
        var mariamInB = Person(TenantB, "Mariam", "Gharbi", "Advisor", "Board");
        var unassigned = Person(TenantA, "Nadia", "Trabelsi", null, "");
        await seed.SaveChangesAsync();
        return new World(db, mariam, mariamInB, unassigned);
    }

    private static Task<Result<MyCardDto>> ReadAsync(World world, Guid tenant, Guid employeeId)
    {
        var context = TestDbContextFactory.Create(TestTenantContext.WithTenant(tenant), world.Db);
        return new MyCardQueryHandler(context, new WorkforceCanonicalResolver(context))
            .Handle(new MyCardQuery(employeeId, Today), default);
    }

    [Fact]
    public async Task Someone_with_records_in_two_tenants_sees_only_the_current_tenants_job()
    {
        var world = await SeedAsync();
        Assert.Equal("VP, Product", (await ReadAsync(world, TenantA, world.Mariam)).Value.JobTitle);
        Assert.Equal("Advisor", (await ReadAsync(world, TenantB, world.MariamInB)).Value.JobTitle);
        // Tenant B's employee id presented in tenant A resolves to nothing.
        Assert.True((await ReadAsync(world, TenantA, world.MariamInB)).IsFailure);
    }


    // ── Controller: self only ───────────────────────────────────────────────

    private static MeController Controller(ClaimsPrincipal caller, Mock<ISender> sender) => new(sender.Object, Mock.Of<EY.HRPlatform.CoreHR.Features.Security.ICoreAccessPolicyService>())
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = caller } },
    };


    [Fact]
    public void The_card_requires_a_signed_in_session_and_takes_no_person_id()
    {
        Assert.NotNull(typeof(MeController).GetCustomAttributes(typeof(AuthorizeAttribute), true).SingleOrDefault());
        Assert.Empty(typeof(MeController).GetMethod(nameof(MeController.GetCard))!.GetParameters()
            .Where(p => p.ParameterType != typeof(CancellationToken)));
    }
}
