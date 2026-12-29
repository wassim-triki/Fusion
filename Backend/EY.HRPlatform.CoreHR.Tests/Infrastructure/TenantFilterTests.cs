using EY.HRPlatform.CoreHR.Tests.TestHelpers;

namespace EY.HRPlatform.CoreHR.Tests.Infrastructure;

/// <summary>Every table owned by one company is filtered to the caller's company; a new one without a filter fails here. Unit types are left out: the built-in ones are shared.</summary>
public sealed class TenantFilterTests
{
    [Fact]
    public void Every_tenant_entity_has_a_query_filter()
    {
        using var db = TestDbContextFactory.Create(TestTenantContext.WithTenant(Guid.NewGuid()));
        var tenantOwned = db.Model.GetEntityTypes()
            .Where(type => type.FindProperty("TenantId")?.ClrType == typeof(Guid) && type.BaseType is null && !type.IsOwned())
            .ToList();
        Assert.NotEmpty(tenantOwned);
        Assert.Empty(tenantOwned
            .Where(type => !type.GetDeclaredQueryFilters().Any())
            .Select(type => type.ClrType.Name));
    }
}
