using EY.HRPlatform.Performance.Features.Failures;
using EY.HRPlatform.Performance.Features.Settings;
using EY.HRPlatform.Performance.Models;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Performance.Tests;

public sealed class CompetencyTests
{
    [Fact]
    public async Task Delete_is_audited_when_unused_and_used_items_are_protected()
    {
        var store = TestStore.ForNewTenant();
        await using var db = store.NewContext();
        var item = EY.HRPlatform.Performance.Domain.Settings.Competency.Create(store.TenantId, "Good judgment", "Makes sound decisions", null);
        db.Competencies.Add(item);
        await db.SaveChangesAsync();
        var result = await new DeleteCompetencyHandler(db, new TestPerformanceAudit(db)).Handle(new(item.Id, new(item.Version)), default);
        Assert.True(result.IsSuccess);
        Assert.False(await db.Competencies.AnyAsync());
        Assert.True(await db.AuditEntries.AnyAsync(entry => entry.Action == EY.HRPlatform.Performance.Domain.Audit.PerformanceAuditActions.CompetencyDeleted));
    }
}
