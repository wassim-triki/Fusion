using EY.HRPlatform.Performance.Infrastructure.Notifications;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using EY.HRPlatform.Performance.Domain.Audit;
using EY.HRPlatform.Performance.Domain.Cycles;
using EY.HRPlatform.Performance.Domain.Objectives;
using EY.HRPlatform.Performance.Domain.Settings;
using EY.HRPlatform.Performance.Features.Progress;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Features.StrategicDirection;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

public sealed class AuditTests
{
    private static readonly DateOnly Start = new(2026, 1, 1);
    private static readonly DateOnly End = new(2026, 12, 31);

    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Audit_entries_cannot_be_modified_or_deleted_with_either_save_path(bool delete, bool synchronous)
    {
        var store = TestStore.ForNewTenant();
        var resource = Guid.NewGuid();
        await using (var db = store.NewContext())
        {
            new TestPerformanceAudit(db).Record(store.TenantId, "Objective", resource, null,
                PerformanceAuditActions.ObjectivePublished, new { before = "Draft", after = "Published" });
            await db.SaveChangesAsync();
        }
        await using (var db = store.NewContext())
        {
            var entry = await db.AuditEntries.SingleAsync();
            if (delete) db.AuditEntries.Remove(entry);
            else db.Entry(entry).Property(e => e.Action).CurrentValue = "Altered";
            if (synchronous) Assert.Throws<InvalidOperationException>(() => db.SaveChanges());
            else await Assert.ThrowsAsync<InvalidOperationException>(() => db.SaveChangesAsync());
        }
        await using var verify = store.NewContext();
        Assert.Equal(PerformanceAuditActions.ObjectivePublished, (await verify.AuditEntries.SingleAsync()).Action);
    }

    [Fact]
    public async Task Audit_query_and_write_boundaries_are_tenant_scoped_and_fail_closed()
    {
        var store = TestStore.ForNewTenant();
        await using (var db = store.NewContext())
        {
            new TestPerformanceAudit(db).Record(store.TenantId, "Cycle", Guid.NewGuid(), null,
                PerformanceAuditActions.CycleDraftDeleted, new { before = "Draft", after = (string?)null });
            await db.SaveChangesAsync();
        }
        await using (var other = store.NewContext(TestTenantContext.WithTenant(Guid.NewGuid())))
            Assert.Empty(await other.AuditEntries.ToListAsync());
        await using (var unresolved = store.NewContext(TestTenantContext.Unresolved()))
            Assert.Empty(await unresolved.AuditEntries.ToListAsync());
        await using var writer = store.NewContext();
        new TestPerformanceAudit(writer).Record(Guid.NewGuid(), "Cycle", Guid.NewGuid(), null,
            PerformanceAuditActions.CycleDraftDeleted, new { before = "Draft", after = (string?)null });
        await Assert.ThrowsAsync<EY.HRPlatform.Performance.Infrastructure.Persistence.Interceptors.TenantAccessDeniedException>(() => writer.SaveChangesAsync());
    }

    [Fact]
    public async Task Http_archive_records_authenticated_actor_and_request_correlation()
    {
        await using var factory = new PerformanceApiFactory();
        var subject = Guid.NewGuid(); var employee = Guid.NewGuid();
        var cycle = PerformanceCycle.CreateDraft(factory.Store.TenantId, "Audit", Start, End, Start.AddDays(30));
        var objective = Objective.CreateStrategic(factory.Store.TenantId, cycle.Id, "Direction", null, employee,
            Start, End, ObjectiveMeasurement.ManualPercentage(), Start, End);
        objective.Publish();
        await using (var db = factory.Store.NewContext()) { db.Cycles.Add(cycle); db.Objectives.Add(objective); await db.SaveChangesAsync(); }
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", PerformanceTestJwt.Issue(factory.Store.TenantId,
            employee, [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.StrategyPublish, PermissionScopes.Tenant)],
            [ModuleEntitlements.Performance], subject));
        client.DefaultRequestHeaders.Add("X-Correlation-Id", "audit-http-request");
        using var response = await client.PostAsJsonAsync($"/api/performance/cycles/{cycle.Id}/strategy/{objective.Id}/archive", new { expectedVersion = objective.Version });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await using var verify = factory.Store.NewContext();
        var entry = Assert.Single(await verify.AuditEntries.ToListAsync());
        Assert.Equal(subject.ToString(), entry.ActorSubject);
        Assert.Equal(employee, entry.ActorEmployeeId);
        Assert.Equal("audit-http-request", entry.CorrelationId);
        Assert.Equal(objective.Id, entry.ResourceId);
        Assert.Equal(cycle.Id, entry.CycleId);
        Assert.Equal(PerformanceAuditActions.ObjectiveArchived, entry.Action);
    }
}
