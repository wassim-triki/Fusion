using EY.HRPlatform.Identity.Domain.Entities;
using EY.HRPlatform.Identity.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.Identity.Tests.Features.SingleSignOn;

/// <summary>
/// B-581: a new company signs in with a password only; Microsoft and Google wait until its administrator turns them on
/// in Settings › Sign-in. Read back from PostgreSQL, because a column default of true would win over an unset false.
/// </summary>
public sealed class FusionSignInDefaultTests
{
    [SkippableFact]
    public async Task A_new_company_stores_Microsoft_and_Google_off_and_keeps_them_on_once_turned_on()
    {
        await using var databases = new RelationalTestDatabase();
        Skip.IfNot(databases.Available, "No PostgreSQL connection configured.");
        await using var db = await databases.CreateAsync("fusion_sign_in_default");
        var fresh = Tenant.Create("Fresh Co");
        var chosen = Tenant.Create("Chosen Co");
        chosen.SetFusionSignIn(allowMicrosoft: true, allowGoogle: false);
        db.Tenants.AddRange(fresh, chosen);
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var stored = await db.Tenants.IgnoreQueryFilters()
            .Where(item => item.Id == fresh.Id || item.Id == chosen.Id)
            .ToDictionaryAsync(item => item.Id, item => (item.AllowMicrosoftSignIn, item.AllowGoogleSignIn));

        Assert.Equal((false, false), stored[fresh.Id]);
        Assert.Equal((true, false), stored[chosen.Id]);
    }
}
